// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUGraph, gpuCopy, gpuUpload, gpuExpression, gpuReduce} from '@luma.gl/graph/api';

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(`${backend} preserves row chunks across repeated native graph copies`, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'source',
      format: 'float32',
      data: [new Float32Array([2, 5]), new Float32Array([7])]
    });
    graph.add(gpuCopy, {input: 'source', output: 'result'});
    const compiled = graph.compile(device, {
      outputs: {result: {type: 'vector', format: 'float32'}}
    });
    try {
      for (let iteration = 0; iteration < 2; iteration++) {
        const {outputs, report} = await compiled.runWithReport({});
        try {
          expect(outputs.result.data.map(chunk => chunk.length)).toEqual([2, 1]);
          const values = await Promise.all(
            outputs.result.data.map(async chunk => {
              const bytes = await chunk.buffer.readAsync(0, chunk.length * 4);
              return Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, chunk.length));
            })
          );
          expect(values).toEqual([[2, 5], [7]]);
          expect(report.cpuReadbackCount).toBe(0);
          expect(
            report.stages.some(
              stage =>
                stage.location === 'gpu' &&
                stage.lowering.decisions.some(
                  decision => decision.lowering === backend + '-buffer-copy'
                )
            )
          ).toBe(true);
        } finally {
          outputs.result.destroy();
        }
      }
    } finally {
      compiled.destroy();
    }
  });
}
test('WebGL rejects unsupported definitions before allocating GPU resources', async ({skip}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {source: {type: 'vector', format: 'float32'}}});
  graph.add(gpuReduce, {id: 'total', input: 'source', output: 'sum', operation: 'sum'});
  expect(() => graph.compile(device)).toThrow(/total.*WebGL/);
});

test('WebGL schedules copies around a native transform feedback expression', async ({skip}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'source', format: 'float32', data: new Float32Array([1, -2, 3])});
  graph.add(gpuExpression, {output: 'scaled', expression: 'source * 2 + 1'});
  graph.add(gpuCopy, {input: 'scaled', output: 'result'});
  const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'float32'}}});
  try {
    const {outputs, report} = await compiled.runWithReport({});
    try {
      const bytes = await outputs.result.data[0].buffer.readAsync(0, 12);
      expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 3))).toEqual([3, -3, 7]);
      expect(
        report.stages.some(
          stage =>
            stage.location === 'gpu' &&
            stage.lowering.decisions.some(
              decision => decision.lowering === 'webgl-transform-feedback'
            )
        )
      ).toBe(true);
    } finally {
      outputs.result.destroy();
    }
  } finally {
    compiled.destroy();
  }
});
