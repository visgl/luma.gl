// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {ShaderAssembler} from '../api/shader-assembler-base';
import type {ShaderModule} from '../api/shader-module/shader-module';
import type {
  AssembleShaderProps,
  GetUniformsFunc
} from '../api/shader-assembly/shader-assembly-types';
import {getShaderModuleDependencies} from '../api/shader-module/shader-module-dependencies';
import {assembleGetUniforms} from '../api/shader-assembly/shader-assembly-shared';
import {getAssemblyKey} from '../api/shader-assembly/assembly-key';
import {WGSLAssemblyCache} from './wgsl-assembly-cache';
import {assembleWGSLSource} from './assemble-wgsl-shaders';
import {getShaderBindingDebugRowsFromWGSL, type ShaderBindingDebugRow} from './wgsl-binding-debug';
import {preprocess} from '../api/preprocessor/preprocessor';
import {scanWGSLInterface} from './wgsl-interface-scan';
import type {ShaderLayout} from '../types/index';
import type {ShaderTranspilerEntryPoints} from '../api/shader-transpiler/shader-transpiler';

/** Stateful assembler for unified WGSL shaders. */
export class WGSLShaderAssembler extends ShaderAssembler {
  /** Completed render shaders for this assembler. */
  private readonly _cache = new WGSLAssemblyCache();
  readonly shaderLanguage: 'wgsl' = 'wgsl';

  /**
   * Assemble a WGSL unified shader.
   * @param props WGSL source, platform information, shader modules, defines, and injections.
   * @returns Assembled WGSL source, resolved modules, uniforms, and binding debug metadata.
   */
  assembleWGSLShader(
    props: AssembleShaderProps & {
      /** Set to false to skip cache reads and writes for this request. */
      cacheWGSL?: boolean;
    }
  ): {
    source: string;
    getUniforms: GetUniformsFunc;
    modules: ShaderModule[];
    bindingAssignments: {moduleName: string; name: string; group: number; location: number}[];
    bindingTable: ShaderBindingDebugRow[];
    shaderLayout: ShaderLayout | null;
    entryPoints: ShaderTranspilerEntryPoints;
  } {
    const modules = this._getModuleList(props.modules); // Combine with default modules
    const injectionTargets = [...this._injectionTargets, ...(props.injectionTargets || [])];
    const translated = this._transpileShader(
      props,
      modules,
      props.source,
      props.shaderStage ?? (props.computeEntryPoint ? 'compute' : undefined)
    );
    const entryPoints = {
      vertex: translated.entryPoints?.vertex ?? props.vertexEntryPoint,
      fragment: translated.entryPoints?.fragment ?? props.fragmentEntryPoint,
      compute: translated.entryPoints?.compute ?? props.computeEntryPoint
    };
    const defines = WGSLShaderAssembler.getShaderPreprocessorDefines(props, modules);
    // Use the translated inputs. Never retain module callbacks or model resources.
    const resolved =
      props.cacheWGSL !== false &&
      props.platformInfo.shaderLanguage === 'wgsl' &&
      !props.shaderStage &&
      !entryPoints.compute
        ? getShaderModuleDependencies(translated.modules || [])
        : undefined;
    const cacheable = resolved && !resolved.some(module => module.deprecations?.length);
    const key = cacheable
      ? getAssemblyKey([
          translated.code,
          resolved.map(module => [
            module.name,
            module.source,
            module.firstBindingSlot,
            module.uniformTypes
          ]),
          defines,
          injectionTargets,
          props.pluginInjectionTargets,
          props.inject,
          props.pluginInjections,
          props.pluginVertexInputs,
          props.pluginInterStageVariables,
          entryPoints,
          props.scanVertexAttributes
        ])
      : '';
    const cached = key && this._cache.get(key);
    if (cached && resolved) {
      return {...cached, modules, entryPoints, getUniforms: assembleGetUniforms(resolved)};
    }
    // assembleWGSLSource preprocesses the application before injecting module code.
    const {
      source: assembledSource,
      getUniforms,
      bindingAssignments
    } = assembleWGSLSource({
      ...props,
      source: translated.code,
      vertexEntryPoint: entryPoints.vertex,
      fragmentEntryPoint: entryPoints.fragment,
      defines,
      modules: translated.modules,
      injectionTargets
    });
    // WGSL does not have built-in preprocessing support (just compile time constants)
    const preprocessedSource =
      props.platformInfo.shaderLanguage === 'wgsl'
        ? preprocess(assembledSource, {defines})
        : assembledSource;
    const result = {
      source: preprocessedSource,
      bindingAssignments,
      bindingTable: getShaderBindingDebugRowsFromWGSL(preprocessedSource, bindingAssignments),
      shaderLayout: scanWGSLInterface(preprocessedSource, {
        vertexEntryPoint: entryPoints.vertex,
        scanVertexAttributes: props.scanVertexAttributes
      })
    };
    if (key) this._cache.put(key, result);
    return {...result, entryPoints, getUniforms, modules};
  }

  private static getShaderPreprocessorDefines(
    props: AssembleShaderProps,
    modules: ShaderModule[]
  ): Record<string, boolean | number> {
    return {
      ...WGSLShaderAssembler.getPlatformPreprocessorDefines(
        props.platformInfo,
        modules,
        Boolean(props.computeEntryPoint) || props.shaderStage === 'compute'
      ),
      ...modules.reduce<Record<string, boolean | number>>((accumulator, module) => {
        Object.assign(accumulator, module.defines);
        return accumulator;
      }, {}),
      ...props.defines
    };
  }

  private static getPlatformPreprocessorDefines(
    platformInfo: AssembleShaderProps['platformInfo'],
    modules: ShaderModule[],
    isCompute: boolean
  ): Record<string, boolean> {
    const limits = platformInfo.limits || {};
    const isAppleWebGPU =
      platformInfo.type === 'webgpu' && platformInfo.gpu.toLowerCase() === 'apple';
    // The barrier reads the fp64arithmetic uniforms. A Model binds them. A compute pass with an
    // explicit layout can omit them, so compute shaders keep the integer path.
    const canUseFP64Barrier =
      !isCompute &&
      getShaderModuleDependencies(modules).some(
        module => module.name === 'fp64arithmetic' && module.uniformTypes
      );
    return {
      LUMA_SUPPORTS_VERTEX_STORAGE_BUFFERS:
        platformInfo.type === 'webgpu' && (limits['maxStorageBuffersInVertexStage'] || 0) > 0,
      // Native tan() does not provide enough precision on all WebGPU implementations.
      LUMA_FP32_TAN_PRECISION_WORKAROUND:
        platformInfo.type === 'webgpu' &&
        platformInfo.gpu.toLowerCase() !== 'nvidia' &&
        platformInfo.gpu.toLowerCase() !== 'amd',
      // Metal can reassociate the floating-point transforms of classic double-single arithmetic.
      // Render shaders keep each rounding point with an integer barrier. Other shaders do the
      // complete transforms with integers, which is much slower.
      LUMA_FP64_CODE_ELIMINATION_WORKAROUND: isAppleWebGPU && canUseFP64Barrier,
      LUMA_FP64_INTEGER_ARITHMETIC: isAppleWebGPU && !canUseFP64Barrier
    };
  }
}
