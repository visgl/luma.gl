// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {BoundGraphOperation} from '../gpu-operation-definition';
import {GPUExpressionStep} from '../expressions/gpu-expression-step';
import type {GPUGraph} from '../gpu-graph';
import {GPUGraphOperationContracts, resolveGPUGraphDeclarations} from './gpu-graph-declarations';
import {getGPUOperationValueName, validateGPUOperationContract} from '../gpu-operation-contract';
import {GPUCompositeOperation, isGPUGraphStep, type GPUGraphEntry} from '../gpu-operation';
import {GPUConditionalOperation, GPULoopOperation} from '../operations/gpu-control-flow-operation';
import type {GPUGraphBindings} from './gpu-graph-compiler';
/** One diagnostic attributed to the graph, a semantic operation, or a logical value. */
export type GPUGraphValidationIssue = {
  /** Issue severity. Errors invalidate the program; warnings remain diagnostic. */
  level: 'error' | 'warning';
  /** Machine-readable identifier for this validation rule. */
  code: string;
  /** Human-readable explanation of what failed validation. */
  message: string;
  /** Relevant operation ID, when the issue can be attributed to an operation. */
  operationId?: string;
  /** Relevant logical value ID, when the issue concerns a particular declaration. */
  valueId?: string;
};
/** Result of checking a semantic program against its declarations and supplied bindings. */
export type GPUGraphValidationReport = {
  /** Whether validation found no errors. */
  valid: boolean;
  /** Validation errors and warnings in the order they were collected. */
  issues: readonly GPUGraphValidationIssue[];
};
/** Validate declarations and bindings. Supply a device to check backend requirements without allocating GPU resources. */
export function validateGPUGraph(
  source: Pick<GPUGraph, 'clone'>,
  bindings: GPUGraphBindings = {},
  device?: Device
): GPUGraphValidationReport {
  if (device?.isLost)
    return {
      valid: false,
      issues: [
        {
          level: 'error',
          code: 'device-lost',
          message: 'Recompile on a new device after device loss'
        }
      ]
    };
  if (device && device.type !== 'webgl' && device.type !== 'webgpu')
    return {
      valid: false,
      issues: [
        {
          level: 'error',
          code: 'unsupported-backend',
          message: 'Graph execution requires WebGL 2 or WebGPU'
        }
      ]
    };
  const contracts = new GPUGraphOperationContracts();
  let program: GPUGraph;
  try {
    program = resolveGPUGraphDeclarations(source, contracts);
  } catch (error) {
    return {
      valid: false,
      issues: [
        {
          level: 'error',
          code: 'invalid-operation-contract',
          message: error instanceof Error ? error.message : String(error)
        }
      ]
    };
  }
  return validateResolvedGraph(program, bindings, contracts, device);
}

/**
 * WebGL can bind full, single-sample 2D views used exclusively by portable draws.
 * Keep storage operations, indirect draws and other texture workloads WebGPU-only.
 * @internal
 */
export function supportsWebGLDrawTexture(
  texture: GPUGraph['textures'][number],
  operations: readonly GPUGraphEntry[],
  contracts: GPUGraphOperationContracts
): boolean {
  if (
    (texture.dimension ?? '2d') !== '2d' ||
    (texture.samples ?? 1) !== 1 ||
    (texture.mipLevels ?? 1) !== 1
  )
    return false;
  return checkDrawTextureUses(texture.id, operations, contracts) === true;
}

/** Return undefined for unused textures, false for unsupported consumers, or true for portable draws. */
function checkDrawTextureUses(
  texture: string,
  operations: readonly GPUGraphEntry[],
  contracts: GPUGraphOperationContracts
): boolean | undefined {
  let used = false;
  for (const operation of operations) {
    if (operation instanceof GPUCompositeOperation) {
      const result = checkDrawTextureUses(texture, operation.operations, contracts);
      if (result === false) return false;
      used ||= result === true;
      continue;
    }
    for (const use of contracts.get(operation)?.values ?? []) {
      if (getGPUOperationValueName(use.value) !== texture) continue;
      if (
        !isGPUGraphStep(operation) ||
        !['draw', 'scene', 'effects'].includes(operation.type) ||
        !operation.backendLowerings?.lowerWebGL
      )
        return false;
      used = true;
    }
  }
  return used || undefined;
}

/** Check concrete bindings and control flow after declaration resolution. @internal */
export function validateResolvedGraph(
  program: GPUGraph,
  bindings: GPUGraphBindings,
  contracts: GPUGraphOperationContracts,
  device?: Device
): GPUGraphValidationReport {
  const issues: GPUGraphValidationIssue[] = [];
  if (device) {
    for (const texture of program.textures) {
      if (
        device.type === 'webgl' &&
        !supportsWebGLDrawTexture(texture, program.operations, contracts)
      ) {
        issues.push({
          level: 'error',
          code: 'unsupported-texture-graph',
          valueId: texture.id,
          message: 'GPUGraph texture execution requires WebGPU'
        });
      } else if (!device.isTextureFormatSupported(texture.format)) {
        issues.push({
          level: 'error',
          code: 'unsupported-texture-format',
          valueId: texture.id,
          message: `${texture.id} requires ${texture.format}`
        });
      }
      const binding = bindings.textures?.[texture.id];
      if (texture.role === 'input' && !binding)
        issues.push({
          level: 'error',
          code: 'missing-input',
          valueId: texture.id,
          message: 'Missing texture input ' + texture.id
        });
      const extent = texture.descriptor?.extent;
      const fixed = extent && 'width' in extent ? extent : texture;
      const dimension = texture.descriptor?.dimension ?? texture.dimension;
      const maximum =
        dimension === '3d'
          ? device.limits.maxTextureDimension3D
          : dimension === '1d'
            ? device.limits.maxTextureDimension1D
            : device.limits.maxTextureDimension2D;
      if (
        (fixed.width ?? 0) > maximum ||
        (fixed.height ?? 0) > maximum ||
        (dimension === '3d' && (fixed.depth ?? 0) > maximum) ||
        ((dimension === '2d-array' || dimension === 'cube-array') &&
          (fixed.depth ?? 0) > device.limits.maxTextureArrayLayers)
      )
        issues.push({
          level: 'error',
          code: 'texture-extent-limit',
          valueId: texture.id,
          message: 'Texture exceeds device extent limits: ' + texture.id
        });
      // A view can outlive its texture. A pending dynamic texture has no backing
      // resource yet, so avoid invoking its throwing getter during preflight.
      if (
        binding &&
        (binding.device !== device ||
          binding.destroyed ||
          ('texture' in binding &&
            (!('isReady' in binding) || binding.isReady) &&
            binding.texture.destroyed))
      )
        issues.push({
          level: 'error',
          code: 'invalid-device-resource',
          valueId: texture.id,
          message: `Recreate texture ${texture.id} on the active device`
        });
    }
    for (const vector of program.vectors) {
      const binding = bindings.vectors?.[vector.id];
      if (!binding) continue;
      const chunks = 'data' in binding ? binding.data : 'buffer' in binding ? [binding] : binding;
      // Borrowed storage can remain live after its vector or chunk is disposed.
      if (
        ('destroyed' in binding && binding.destroyed) ||
        chunks.some(
          chunk =>
            chunk.destroyed ||
            chunk.buffer.device !== device ||
            chunk.buffer.destroyed ||
            ('buffer' in chunk.buffer && chunk.buffer.buffer.destroyed)
        )
      )
        issues.push({
          level: 'error',
          code: 'invalid-device-resource',
          valueId: vector.id,
          message: `Recreate vector ${vector.id} on the active device`
        });
    }
  }

  for (const scalar of program.scalars) {
    if (scalar.role === 'input' && bindings.scalars?.[scalar.id] === undefined)
      issues.push({
        level: 'error',
        code: 'missing-input',
        valueId: scalar.id,
        message: `Missing input binding ${scalar.id}`
      });
    if (scalar.role === 'value' && bindings.scalars?.[scalar.id] !== undefined)
      issues.push({
        level: 'error',
        code: 'result-binding',
        valueId: scalar.id,
        message: `Cannot initialize graph result ${scalar.id}`
      });
  }

  const scalars = new Set(program.scalars.map(value => value.id));
  for (const vector of program.vectors)
    if (vector.external && !bindings.vectors?.[vector.id])
      issues.push({
        level: 'error',
        code: 'missing-external-vector',
        valueId: vector.id,
        message: `External vector "${vector.id}" has no WebGPU binding`
      });
  const visit = (operation: GPUGraphEntry): void => {
    const id = 'id' in operation && typeof operation.id === 'string' ? operation.id : undefined;
    if (device && isGPUGraphStep(operation)) {
      const definition =
        operation instanceof BoundGraphOperation
          ? operation.definition
          : operation.backendLowerings;
      const key = device.type === 'webgl' ? 'lowerWebGL' : 'lowerWebGPU';
      const implicitWebGL =
        !definition &&
        device.type === 'webgl' &&
        !(operation instanceof GPUExpressionStep) &&
        operation.type !== 'cpu' &&
        operation.type !== 'composite';
      if ((definition && !definition[key]) || implicitWebGL)
        issues.push({
          level: 'error',
          code: 'missing-backend',
          operationId: id,
          message: `Operation "${id}" has no ${device.type === 'webgl' ? 'WebGL' : 'WebGPU'} lowering`
        });
      for (const feature of contracts.get(operation)?.requiredFeatures ?? [])
        if (!device.features.has(feature))
          issues.push({
            level: 'error',
            code: 'missing-feature',
            operationId: id,
            message: `${id} requires ${feature}`
          });
    }
    if (operation instanceof GPUCompositeOperation && isGPUGraphStep(operation)) {
      try {
        const contract = contracts.get(operation);
        if (contract) validateGPUOperationContract(program, contract);
      } catch (error) {
        issues.push({
          level: 'error',
          code: 'invalid-operation-contract',
          operationId: id,
          message: `${id}: ${error instanceof Error ? error.message : String(error)}`
        });
      }
    }
    if (operation instanceof GPUConditionalOperation || operation instanceof GPULoopOperation) {
      const predicate = operation.predicate;
      if (predicate?.source === 'gpu') {
        if (predicate.value.format !== 'uint32')
          issues.push({
            level: 'error',
            code: 'invalid-predicate-format',
            operationId: id,
            valueId: predicate.value.id,
            message: `GPU predicate "${predicate.id}" must use uint32 state`
          });
        if (!scalars.has(predicate.value.id))
          issues.push({
            level: 'error',
            code: 'missing-predicate-scalar',
            operationId: id,
            valueId: predicate.value.id,
            message: `GPU predicate "${predicate.id}" references undeclared scalar "${predicate.value.id}"`
          });
      }
    }
    if (operation instanceof GPUCompositeOperation)
      for (const child of operation.operations) visit(child);
  };
  for (const operation of program.operations) visit(operation);
  return Object.freeze({
    valid: !issues.some(issue => issue.level === 'error'),
    issues: Object.freeze(issues.map(issue => Object.freeze({...issue})))
  });
}
