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
import {warnIfGLSLUniformBlocksAreNotStd140} from '../api/shader-module/shader-module-uniform-layout';
import {GLSLAssemblyCache} from './glsl-assembly-cache';
import {assembleGLSLShaderPair} from './assemble-glsl-shaders';

/** Stateful assembler for GLSL vertex and fragment shaders. */
export class GLSLShaderAssembler extends ShaderAssembler {
  /** Completed source pairs for this assembler. */
  private readonly _cache = new GLSLAssemblyCache();
  readonly shaderLanguage: 'glsl' = 'glsl';

  /**
   * Assemble a pair of shaders into a single shader program.
   * @param props GLSL vertex and fragment source, platform information, shader modules, defines, and injections.
   * @returns Assembled GLSL source, resolved modules, and combined uniform getter.
   */
  assembleGLSLShaderPair(
    props: AssembleShaderProps & {
      /** Set to false to skip cache reads and writes for this request. */
      cacheGLSL?: boolean;
    }
  ): {
    vs: string;
    fs: string;
    getUniforms: GetUniformsFunc;
    modules: ShaderModule[];
  } {
    const modules = this._getModuleList(props.modules); // Combine with default modules
    const injectionTargets = [...this._injectionTargets, ...(props.injectionTargets || [])];
    const vertex = this._transpileShader(props, modules, props.vs, 'vertex');
    const fragment = this._transpileShader(props, modules, props.fs, 'fragment');
    const fs = props.fs == null ? undefined : fragment.code;
    const {platformInfo} = props;
    const resolved =
      props.cacheGLSL !== false && platformInfo.shaderLanguage === 'glsl'
        ? getShaderModuleDependencies(vertex.modules)
        : undefined;
    // Use translated sources: they already include anything the transpiler read from the device.
    // Do not key limits: GLSL assembly does not read them after translation, and reading a
    // caller's limits object can call getters that throw or query the driver.
    // Do not key features: GLSL assembly does not read them, and a WebGL feature check can
    // log browser warnings (see WebGLDeviceFeatures.initializeFeatures).
    const key =
      resolved && !resolved.some(module => module.deprecations?.length)
        ? getAssemblyKey([
            vertex.code,
            fs,
            props.sourceLanguage,
            resolved.map(module => [
              module.name,
              module.vs,
              module.fs,
              module.defines,
              module.uniformTypes
            ]),
            props.defines,
            injectionTargets,
            props.pluginInjectionTargets,
            props.inject,
            props.pluginInjections,
            props.pluginVertexInputs,
            props.pluginInterStageVariables,
            props.prologue ?? true,
            platformInfo.type,
            platformInfo.shaderLanguage,
            platformInfo.shaderLanguageVersion,
            platformInfo.gpu
          ])
        : '';
    const cached = key && this._cache.get(key);
    if (cached && resolved) {
      // A pair with only std140 blocks needs no scan on later logged hits. Other pairs warn
      // with the current logger on every logged hit.
      if (props.log?.warn && !this._cache.isMarked(key)) {
        const vertexBlocks = warnIfGLSLUniformBlocksAreNotStd140(cached.vs, 'vertex', props.log);
        const fragmentBlocks = warnIfGLSLUniformBlocksAreNotStd140(
          cached.fs,
          'fragment',
          props.log
        );
        if (!vertexBlocks.length && !fragmentBlocks.length) this._cache.mark(key);
      }
      return {...cached, modules, getUniforms: assembleGetUniforms(resolved)};
    }
    const assembled = assembleGLSLShaderPair({
      ...props,
      vs: vertex.code,
      fs,
      modules: vertex.modules,
      resolvedModules: resolved,
      injectionTargets
    });
    if (key) this._cache.put(key, assembled);

    return {...assembled, modules};
  }
}
