// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer} from '@luma.gl/core/api';
import {getWebGLTestDevice} from '@luma.gl/core/test-utils';
import {GPUGraph, GPUData, GPUVector, gpuExpression} from '@luma.gl/graph/api';
import {captureGraphWork} from './graph-performance';

const ROW_COUNT = 4096;

/** Keep raw state separate from the shared test device. Only host submission is timed. */
function createNativeCalculator(context: WebGL2RenderingContext, data: Float32Array) {
  const program = context.createProgram()!;
  const source = context.createBuffer()!;
  const destination = context.createBuffer()!;
  const vertexArray = context.createVertexArray()!;
  const feedback = context.createTransformFeedback()!;
  function destroy() {
    context.deleteTransformFeedback(feedback);
    context.deleteVertexArray(vertexArray);
    context.deleteBuffer(source);
    context.deleteBuffer(destination);
    context.deleteProgram(program);
  }
  try {
    for (const [type, code] of [
      [
        context.VERTEX_SHADER,
        `#version 300 es
layout(location=0) in float value;
out float result;
void main(){ result=value*3.0+2.0; gl_Position=vec4(0.0); }`
      ],
      [
        context.FRAGMENT_SHADER,
        `#version 300 es
precision highp float;
out vec4 color;
void main(){color=vec4(0.0);}`
      ]
    ] as const) {
      const shader = context.createShader(type)!;
      context.shaderSource(shader, code);
      context.compileShader(shader);
      context.attachShader(program, shader);
      context.deleteShader(shader);
    }
    context.transformFeedbackVaryings(program, ['result'], context.INTERLEAVED_ATTRIBS);
    context.linkProgram(program);
    if (!context.getProgramParameter(program, context.LINK_STATUS))
      throw new Error(context.getProgramInfoLog(program) ?? 'WebGL link failed');
    context.bindVertexArray(vertexArray);
    context.bindBuffer(context.ARRAY_BUFFER, source);
    context.bufferData(context.ARRAY_BUFFER, data, context.STATIC_DRAW);
    context.enableVertexAttribArray(0);
    context.vertexAttribPointer(0, 1, context.FLOAT, false, 0, 0);
    context.bindTransformFeedback(context.TRANSFORM_FEEDBACK, feedback);
    context.bindBuffer(context.TRANSFORM_FEEDBACK_BUFFER, destination);
    context.bufferData(context.TRANSFORM_FEEDBACK_BUFFER, data.byteLength, context.DYNAMIC_COPY);
    context.bindBufferBase(context.TRANSFORM_FEEDBACK_BUFFER, 0, destination);
    context.enable(context.RASTERIZER_DISCARD);
    context.useProgram(program);
    return {
      execute() {
        context.beginTransformFeedback(context.POINTS);
        context.drawArrays(context.POINTS, 0, data.length);
        context.endTransformFeedback();
      },
      read() {
        const result = new Float32Array(data.length);
        context.getBufferSubData(context.TRANSFORM_FEEDBACK_BUFFER, 0, result);
        expect(context.getError()).toBe(context.NO_ERROR);
        return result;
      },
      destroy
    };
  } catch (error) {
    destroy();
    throw error;
  }
}

test('WebGL 2 calculator compares repeated graph execution with a prebound raw transform feedback draw', async ({
  skip,
  annotate
}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const context = document.createElement('canvas').getContext('webgl2');
  if (!context) return skip();
  const data = Float32Array.from({length: ROW_COUNT}, (_, index) => index);
  const expected = data.map(value => value * 3 + 2);
  const native = createNativeCalculator(context, data);
  function column(data: Float32Array) {
    return new GPUVector({
      name: 'column',
      type: 'data',
      format: 'float32',
      ownsData: true,
      data: [
        new GPUData({
          format: 'float32',
          length: ROW_COUNT,
          buffer: device.createBuffer({
            data,
            usage: Buffer.STORAGE | Buffer.VERTEX | Buffer.COPY_SRC | Buffer.COPY_DST
          })
        })
      ]
    });
  }
  const values = column(data);
  const result = column(new Float32Array(ROW_COUNT));
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'result', expression: 'values * 3 + 2'});
  const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'float32'}}});
  try {
    const bindings = {inputs: {values}, outputTargets: {result}};
    const executable = compiled.instantiate(bindings);
    try {
      executable.execute();
      executable.resetStats();
      const {counts} = await captureGraphWork(device, () => executable.execute());
      expect(counts).toMatchObject({
        draws: 1,
        commandCompilations: 0,
        pipelineCreations: 0,
        copyCommands: 0,
        bufferAllocations: 0,
        textureAllocations: 0
      });
      expect(executable.getStats().commandGraphCompilationCount).toBe(0);
      for (const strategy of ['native', 'persistent', 'cached'] as const) {
        const samples = [];
        for (let batch = 0; batch < 12; batch++) {
          const start = performance.now();
          for (let iteration = 0; iteration < 16; iteration++) {
            if (strategy === 'native') native.execute();
            else if (strategy === 'persistent') executable.execute();
            else await compiled.run(bindings);
          }
          const elapsed = (performance.now() - start) / 16;
          if (batch >= 2) samples.push(elapsed);
          if (strategy === 'native') context.finish();
          else device.handle.finish();
        }
        const bytes =
          strategy === 'native' ? native.read() : await result.data[0].buffer.readAsync();
        expect(new Float32Array(bytes.buffer, bytes.byteOffset, ROW_COUNT)).toEqual(expected);
        await annotate(
          JSON.stringify({
            workload: 'calculator',
            strategy,
            backend: 'webgl',
            rows: ROW_COUNT,
            hostMilliseconds: samples
          })
        );
        result.data[0].buffer.write(new Float32Array(ROW_COUNT));
      }
    } finally {
      executable.destroy();
    }
  } finally {
    compiled.destroy();
    values.destroy();
    result.destroy();
    native.destroy();
    context.getExtension('WEBGL_lose_context')?.loseContext();
  }
});
