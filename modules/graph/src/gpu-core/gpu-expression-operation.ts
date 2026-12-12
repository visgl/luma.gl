// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {GPUExpressionKernel} from './gpu-expression-kernel';
import {WebGLExpressionKernel} from './webgl-expression-kernel';
import {gpuGraphOperationConfiguration} from './gpu-operation-definition';
import {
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
import {valueDescriptors} from './gpu-graph-value';
import type {GPUGraphOperationContract} from './gpu-operation-contract';
export * from './gpu-expression-step';

/** Configured occurrence retaining its shared operation definition. */
export class GPUExpressionOperation extends GPUExpressionStep {
  /** @internal The imported definition owns backend code. */
  get definition(): typeof gpuExpression {
    return gpuExpression;
  }
}

/** Describe a named numeric graph expression. */
export const gpuExpression = {
  /** Backend-specific compiled kernel implementations. */
  lower: {webgpu: GPUExpressionKernel, webgl: WebGLExpressionKernel},
  /** Semantic discriminator for this operation in planning and diagnostics. */
  type: 'expression',
  /**
   * Derives vector and scalar reads, result format, and output shape from the configured
   * expression.
   */
  getContract(
    props: GPUExpressionProps
  ): GPUGraphOperationContract & {[parsedExpression]?: GPUExpression} {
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
          return {name, type: value.type, format: value.format};
        });
        const format = getGPUExpressionFormat(
          expression,
          new Map(inputs.map(({name, format}) => [name, format]))
        );
        const vector = inputs.some(({type}) => type === 'vector');
        // A multi-component constant is a one-row vector, not a scalar.
        return {
          [props.output]:
            vector || !isGPUExpressionFormat(format)
              ? valueDescriptors.vector(format, vector ? {} : {length: 1})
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
  [gpuGraphOperationConfiguration](props: GPUExpressionProps): GPUExpressionOperation {
    return new GPUExpressionOperation(props);
  }
} as const;
