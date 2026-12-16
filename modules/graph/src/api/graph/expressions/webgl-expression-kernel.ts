// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert, Buffer, type BufferLayout, type Device} from '@luma.gl/core/api';
import {RenderKernel} from '../../../kernels/render-kernel';
import {GPU_EXPRESSION_CAST_GLSL, getGLSLExpressionCast} from './gpu-expression-cast';
import {createTransientView} from '../utils/graph-data-view-utils';
import {
  getGPUExpressionFormat,
  getGPUExpressionRowInfo,
  type GPUExpressionRowFormat,
  type GPUExpression
} from './gpu-expression-step';
import type {GPUExpressionPlan, GPUExpressionProgram} from '../compiler/gpu-expression-plan';
import type {GPUGraphOperationLoweringContext} from '../compiler/gpu-graph-lowering';

/** Map a validated row format to its GLSL attribute or varying type. */
function getShaderType(format: GPUExpressionRowFormat): string {
  const {components, componentType} = getGPUExpressionRowInfo(format);
  if (components === 1) return {float32: 'float', sint32: 'int', uint32: 'uint'}[componentType];
  return {float32: 'vec', sint32: 'ivec', uint32: 'uvec'}[componentType] + components;
}

/** Emit one checked row per point with no application identifiers in shader source. */
function generateVertexSource(plan: GPUExpressionPlan): string {
  const info = (value: GPUExpression) =>
    getGPUExpressionRowInfo(getGPUExpressionFormat(value, plan.formats));
  const emit = (expression: GPUExpression, laneIndex: number): string => {
    // Single-component subexpressions broadcast even when they contain a selector.
    if (info(expression).components === 1) laneIndex = 0;
    switch (expression.kind) {
      case 'literal':
        return Object.is(expression.value, -0) ? '-0.0' : expression.value.toExponential();
      case 'swizzle':
        return emit(expression.argument, expression.components[laneIndex]);
      case 'construct': {
        const lanes = expression.arguments.flatMap(argument =>
          Array.from(
            {
              length: info(argument).components
            },
            (_, component) => ({argument, component})
          )
        );
        const lane = lanes[lanes.length === 1 ? 0 : laneIndex];
        return emit(lane.argument, lane.component);
      }
      case 'negate':
        return `(-${emit(expression.argument, laneIndex)})`;
      case 'cast':
        return getGLSLExpressionCast(
          emit(expression.argument, laneIndex),
          info(expression.argument).componentType,
          expression.format,
          plan.operation.integerRounding
        );

      case 'reference': {
        const input = 'inputValue' + plan.references.indexOf(expression.name);
        return info(expression).components === 1 ? input : `${input}[${laneIndex}]`;
      }
      case 'binary': {
        const operation = `(${emit(expression.left, laneIndex)} ${expression.operator} ${emit(expression.right, laneIndex)})`;
        return expression.operator === '>' ? `uint(${operation})` : operation;
      }
      case 'call': {
        const [first, second, third] = expression.arguments;
        if (expression.name === 'select') {
          const zero = {float32: '0.0', sint32: '0', uint32: '0u'}[info(first).componentType];
          return `(${emit(first, laneIndex)} != ${zero} ? ${emit(second, laneIndex)} : ${emit(third, laneIndex)})`;
        }
        if (['dot', 'length', 'equalAll'].includes(expression.name)) {
          const compare = expression.name === 'equalAll';
          const terms = Array.from({length: info(first).components}, (_, index) => {
            const right = expression.name === 'length' ? first : second;
            return `(${emit(first, index)} ${compare ? '==' : '*'} ${emit(right, index)})`;
          });
          if (compare) return `uint(${terms.join(' && ')})`;
          const sum = '(' + terms.join(' + ') + ')';
          return expression.name === 'length' ? `sqrt(${sum})` : sum;
        }
        return `${expression.name}(${expression.arguments.map(argument => emit(argument, laneIndex)).join(', ')})`;
      }
    }
  };
  const inputs = plan.references.map(
    (name, index) =>
      `layout(location=${index}) in ${getShaderType(plan.formats.get(name)!)} inputValue${index};`
  );
  const output = getShaderType(plan.format);
  const components = Array.from({length: info(plan.expression).components}, (_, index) =>
    emit(plan.expression, index)
  );
  return `#version 300 es
precision highp float;
precision highp int;
${inputs.join('\n')}
flat out ${output} resultValue;
${GPU_EXPRESSION_CAST_GLSL}
void main() {
  gl_Position = vec4(0.,0.,0.,1.);
  resultValue = ${output}(${components.join(', ')});
}`;
}

/** Native graph render nodes capture one numeric row per point using WebGL 2 transform feedback. */
export class WebGLExpressionKernel {
  /** GLSL generated from the validated expression for all input chunks. */
  private readonly vertexSource: string;
  /** Immutable pipeline reused across invocations and chunk topologies. */
  private readonly kernel: RenderKernel;
  /** Attributes are indexed by logical references, never application names. */
  private readonly bufferLayout: BufferLayout[];
  /** Check the semantic plan before allocating any pipeline resources. */
  constructor(
    device: Device,
    /** Declarations determine which bindings broadcast across rows. */
    private readonly program: GPUExpressionProgram,
    /** Logical input and output names used to bind each invocation. */
    private readonly plan: GPUExpressionPlan
  ) {
    if (plan.references.length > device.limits.maxVertexAttributes)
      throw new Error(plan.operation.id + ' exceeds WebGL vertex attribute limits');
    this.vertexSource = generateVertexSource(plan);
    const hasVectors = plan.references.some(name =>
      program.vectors.some(value => value.id === name)
    );
    this.bufferLayout = plan.references.map((name, slot) => ({
      name: 'inputValue' + slot,
      format: plan.formats.get(name)!,
      stepMode:
        hasVectors && program.scalars.some(value => value.id === name) ? 'instance' : 'vertex'
    }));
    this.kernel = new RenderKernel(device, {
      vertexSource: this.vertexSource,
      fragmentSource:
        '#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}',
      topology: 'point-list',
      bufferLayout: this.bufferLayout,
      varyings: ['resultValue'],
      bufferMode: 0x8c8c
    });
  }
  /** Draw each input chunk independently and bind current resources at encoding time. */
  lower<Parameters>(context: GPUGraphOperationLoweringContext<Parameters>): void {
    const {operation, references} = this.plan;
    const isScalar = (name: string) => this.program.scalars.some(value => value.id === name);
    const inputs = references.map(name =>
      isScalar(name)
        ? {scalar: context.resolveScalar(name).view}
        : {vector: context.resolveVector(name)}
    );
    const scalar = isScalar(operation.output)
      ? context.resolveScalar(operation.output).view
      : undefined;
    // Never bind the same scalar arena for vertex fetch and transform feedback.
    const outputs = scalar
      ? [
          createTransientView(
            context.graph,
            operation.id + '-scratch',
            scalar.format,
            1,
            Buffer.STORAGE | Buffer.COPY_SRC
          )
        ]
      : context.resolveVector(operation.output).data;

    context.recordDecision({
      operationId: operation.id,
      operationType: operation.type,
      lowering: 'webgl-transform-feedback',
      reason: 'One point per row with rasterization disabled',
      shaderSource: this.vertexSource
    });
    for (const [index, target] of outputs.entries()) {
      if (!target.length) continue;
      // WebGL element buffers cannot be bound as transform feedback destinations.
      assert(!(target.buffer.usage & Buffer.INDEX));
      // Transform feedback is tightly packed. Scatter rows only when the caller requests padding.
      const destination =
        target.byteStride === target.rowByteLength
          ? target
          : createTransientView(
              context.graph,
              operation.id + '-packed-' + index,
              target.format,
              target.length,
              Buffer.STORAGE | Buffer.COPY_SRC
            );
      const sources = inputs.map(input => input.scalar ?? input.vector!.data[index]);
      const bufferLayout = this.bufferLayout.map((layout, slot) => ({
        ...layout,
        byteStride: sources[slot].byteStride
      }));
      context.graph.addRenderPass({
        id: operation.id + '-' + index,
        resources: [
          ...sources.map(source => ({buffer: source, usage: 'vertex' as const})),
          {buffer: destination, usage: 'storage-write'}
        ],
        compile: ({device}) => {
          const kernel = this.kernel;
          return {
            getRenderPassProps: () => ({
              discard: true,
              clearColor: false,
              clearDepth: false,
              clearStencil: false
            }),
            encode: ({getBuffer, renderPass}) => {
              const destinationBuffer = getBuffer(destination);
              const shaderLayout = kernel.pipeline.shaderLayout;
              const vertexArray = device.createVertexArray({shaderLayout, bufferLayout});
              try {
                for (const attribute of shaderLayout.attributes) {
                  const source = sources[attribute.location];
                  const sourceBuffer = getBuffer(source);
                  if (sourceBuffer === destinationBuffer || !(sourceBuffer.usage & Buffer.VERTEX))
                    throw new Error(operation.id + ' requires a distinct WebGL vertex buffer');
                  vertexArray.setBuffer(attribute.location, sourceBuffer, source.byteOffset);
                }
                const feedback = device.createTransformFeedback({
                  layout: shaderLayout,
                  buffers: {
                    resultValue: {
                      buffer: destinationBuffer,
                      byteOffset: destination.byteOffset,
                      byteLength: destination.length * destination.rowByteLength
                    }
                  }
                });
                try {
                  kernel.draw(renderPass, {
                    vertexArray,
                    transformFeedback: feedback,
                    vertexCount: destination.length,
                    instanceCount: 1
                  });
                } finally {
                  feedback.destroy();
                }
              } finally {
                vertexArray.destroy();
              }
            },
            destroy() {}
          };
        }
      });
      if (target !== destination) {
        context.graph.add({
          command: 'copyRows',
          id: operation.id + '-scatter-' + index,
          source: destination,
          destination: target
        });
      }
    }
    if (scalar)
      context.graph.add({
        command: 'copyRows',
        id: operation.id + '-publish',
        source: outputs[0],
        destination: scalar
      });
  }
  /** Release the shared pipeline when the compiled program is destroyed. */
  destroy(): void {
    this.kernel.destroy();
  }
}
