// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {planExpressionStep, resolveExpressionShape} from '../compiler/gpu-expression-validation';
import {planExpressionFusion} from '../compiler/gpu-expression-fusion';
import {planStateUpdate} from '../compiler/gpu-state-update';
import {GPUExpressionKernel} from './gpu-expression-kernel';
import {WebGLExpressionKernel} from './webgl-expression-kernel';
import {
  expressionPlanner,
  pureExpression,
  supportsStateUpdate,
  GPUExpressionStep,
  type GPUExpression,
  type GPUExpressionProps,
  parsedExpression,
  parseGPUExpression,
  getGPUExpressionReferences,
  isGPUExpressionRowFormat,
  getGPUExpressionFormat,
  isGPUExpressionFormat
} from './gpu-expression-step';
import {valueDescriptors} from '../gpu-graph-value';
import type {GPUGraphOperationContract} from '../gpu-operation-contract';

export {
  GPUExpressionStep,
  parsedExpression,
  parseGPUExpression,
  getGPUExpressionReferences,
  getGPUExpressionFormat,
  isGPUExpressionFormat,
  getGPUExpressionRowInfo,
  isGPUExpressionRowFormat,
  makeGPUExpressionRowFormat,
  type GPUExpression,
  type GPUExpressionAST,
  type GPUExpressionFormat,
  type GPUExpressionProps,
  type GPUExpressionRowFormat
} from './gpu-expression-step';

/** Configured occurrence retaining its shared operation definition. */
export class GPUExpressionOperation extends GPUExpressionStep {
  /** @internal Eligible for elimination and sharing when the result is private. */
  readonly [pureExpression] = true;
  /** Keep kernel imports optional and exclude subclasses with custom implementations. @internal */
  get [supportsStateUpdate](): boolean {
    return Object.getPrototypeOf(this) === GPUExpressionOperation.prototype;
  }
  /** @internal The imported definition owns backend code. */
  get definition(): typeof gpuExpression {
    return gpuExpression;
  }
}

/** Describe a named numeric graph expression. */
export const gpuExpression = {
  /** @internal */
  [expressionPlanner]: {
    planExpressionStep,
    resolveExpressionShape,
    planExpressionFusion,
    planStateUpdate
  },
  /** Backend-specific compiled kernel implementations. */
  lowerWebGPU: GPUExpressionKernel,
  lowerWebGL: WebGLExpressionKernel,
  /** Semantic discriminator for this operation in planning and diagnostics. */
  type: 'expression',
  /**
   * Derives vector and scalar reads, result format, and output shape from the configured
   * expression.
   */
  getContract(
    props: GPUExpressionProps
  ): GPUGraphOperationContract & {[parsedExpression]: GPUExpression} {
    const expression = parseGPUExpression(props.expression);
    const references = getGPUExpressionReferences(expression);
    return {
      [parsedExpression]: expression,
      outputs: ({getValue}) => {
        const inputs = references.map(name => {
          const value = getValue(name);
          if (value.type === 'texture') throw new Error('Numeric expressions cannot read textures');
          if (!isGPUExpressionRowFormat(value.format))
            throw new Error(`Unsupported expression format for "${name}"`);
          return {
            name,
            type: value.type,
            format: value.format,
            shape: value.type === 'vector' ? value : undefined
          };
        });
        const format = getGPUExpressionFormat(
          expression,
          new Map(inputs.map(({name, format}) => [name, format]))
        );
        const shapes = inputs.flatMap(input => (input.shape ? [input.shape] : []));
        const length = shapes.find(shape => shape.length !== undefined)?.length;
        const chunkLengths = shapes.find(shape => shape.chunkLengths)?.chunkLengths;
        for (const shape of shapes) {
          if (length !== undefined && shape.length !== undefined && shape.length !== length)
            throw new Error('Expression requires matching vector lengths');
          if (
            chunkLengths &&
            shape.chunkLengths &&
            (shape.chunkLengths.length !== chunkLengths.length ||
              shape.chunkLengths.some((count, index) => count !== chunkLengths[index]))
          )
            throw new Error('Expression requires matching vector chunk boundaries');
        }
        const vector = shapes.length > 0;
        // A multi-component constant is a one-row vector, not a scalar.
        return {
          [props.output]:
            vector || !isGPUExpressionFormat(format)
              ? valueDescriptors.vector(format, vector ? {length, chunkLengths} : {length: 1})
              : valueDescriptors.scalar(format)
        };
      },
      values: [
        ...references.map(value => ({
          value,
          access: 'read' as const
        })),
        {value: props.output, access: 'write'}
      ]
    };
  },
  /**
   * Creates an expression step with the expression, output name, and optional configuration
   * captured for later lowering.
   */
  configure(props: GPUExpressionProps): GPUExpressionOperation {
    return new GPUExpressionOperation(props);
  }
} as const;
