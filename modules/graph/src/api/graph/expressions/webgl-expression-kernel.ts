// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, type Device} from '@luma.gl/core/api';
import {RenderKernel} from '../../../kernels/render-kernel';
import type {GPUExpression} from './gpu-expression-step';
import type {GPUExpressionPlan, GPUExpressionProgram} from '../compiler/gpu-expression-plan';
import type {GPUGraphOperationLoweringContext} from '../compiler/gpu-graph-lowering';

/** Translate checked scalar arithmetic without embedding application identifiers or shader text. */
function emitArithmetic(expression: GPUExpression, id: string): string {
  switch (expression.kind) {
    case 'reference':
      return 'inputValue';
    case 'literal':
      return Math.fround(expression.value).toExponential(9);
    case 'negate':
      return '(-' + emitArithmetic(expression.argument, id) + ')';
    case 'call':
      if (['abs', 'sqrt', 'pow', 'sin', 'cos', 'tan', 'exp', 'log'].includes(expression.name)) {
        const argumentSources = expression.arguments.map(argument => emitArithmetic(argument, id));
        return `${expression.name}(${argumentSources.join(', ')})`;
      }
      break;
    case 'binary':
      if (expression.operator !== '>')
        return (
          '(' +
          emitArithmetic(expression.left, id) +
          expression.operator +
          emitArithmetic(expression.right, id) +
          ')'
        );
  }
  throw new Error(id + ' requires WebGL float32 arithmetic');
}

/** Native graph render nodes capture one float per point using WebGL 2 transform feedback. */
export class WebGLExpressionKernel {
  /** GLSL generated from the validated expression for all input chunks. */
  private readonly vertexSource: string;
  /** Check the semantic plan before allocating any pipeline resources. */
  constructor(
    _device: Device,
    _program: GPUExpressionProgram,
    /** Logical input and output names used to bind each invocation. */
    private readonly plan: GPUExpressionPlan
  ) {
    if (
      plan.references.length !== 1 ||
      plan.format !== 'float32' ||
      plan.formats.get(plan.references[0]) !== 'float32'
    )
      throw new Error(plan.operation.id + ' requires one WebGL float32 vector');
    this.vertexSource = `#version 300 es
 precision highp float;
 in float inputValue;
 out float resultValue;
 void main(){
   gl_Position=vec4(0.,0.,0.,1.);
   resultValue=${emitArithmetic(plan.expression, plan.operation.id)};
 }`;
  }
  /** Draw each input chunk independently and bind current resources at encoding time. */
  lower<Parameters>(context: GPUGraphOperationLoweringContext<Parameters>): void {
    const {operation, references} = this.plan;
    const input = context.resolveVector(references[0]);
    const output = context.resolveVector(operation.output);
    context.recordDecision({
      operationId: operation.id,
      operationType: operation.type,
      lowering: 'webgl-transform-feedback',
      reason: 'One point per row with rasterization disabled',
      shaderSource: this.vertexSource
    });
    for (const [index, source] of input.data.entries()) {
      if (!source.length) continue;
      const destination = output.data[index];
      if (destination.byteStride !== 4 || destination.length !== source.length)
        throw new Error(operation.id + ' requires packed WebGL output');
      const bufferLayout = [
        {name: 'inputValue', format: 'float32' as const, byteStride: source.byteStride}
      ];
      context.graph.addRenderPass({
        id: operation.id + '-' + index,
        resources: [
          {buffer: source, usage: 'vertex'},
          {buffer: destination, usage: 'storage-write'}
        ],
        compile: ({device}) => {
          const kernel = new RenderKernel(device, {
            vertexSource: this.vertexSource,
            fragmentSource:
              '#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}',
            topology: 'point-list',
            bufferLayout,
            varyings: ['resultValue'],
            bufferMode: 0x8c8c
          });
          return {
            getRenderPassProps: () => ({
              discard: true,
              clearColor: false,
              clearDepth: false,
              clearStencil: false
            }),
            encode: ({getBuffer, renderPass}) => {
              const sourceBuffer = getBuffer(source);
              const destinationBuffer = getBuffer(destination);
              if (sourceBuffer === destinationBuffer || !(sourceBuffer.usage & Buffer.VERTEX))
                throw new Error(operation.id + ' requires a distinct WebGL vertex buffer');
              const shaderLayout = kernel.pipeline.shaderLayout;
              const vertexArray = device.createVertexArray({shaderLayout, bufferLayout});
              try {
                for (const attribute of shaderLayout.attributes)
                  vertexArray.setBuffer(attribute.location, sourceBuffer, source.byteOffset);
                const feedback = device.createTransformFeedback({
                  layout: shaderLayout,
                  buffers: {
                    resultValue: {
                      buffer: destinationBuffer,
                      byteOffset: destination.byteOffset,
                      byteLength: destination.length * 4
                    }
                  }
                });
                try {
                  kernel.draw(renderPass, {
                    vertexArray,
                    transformFeedback: feedback,
                    vertexCount: source.length
                  });
                } finally {
                  feedback.destroy();
                }
              } finally {
                vertexArray.destroy();
              }
            },
            destroy: () => kernel.destroy()
          };
        }
      });
    }
  }
  /** Command graph nodes own the compiled pipelines. */
  destroy(): void {}
}
