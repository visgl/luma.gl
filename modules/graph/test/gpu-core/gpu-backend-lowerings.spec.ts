// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Buffer} from '@luma.gl/core/api';
import {
  type GPUGraphBackendLowerings,
  GPUData,
  GPUVector,
  GPUGraph,
  gpuCopy,
  gpuUpload,
  gpuExpression,
  gpuReduce
} from '@luma.gl/graph/api';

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

test('WebGL rebinds both ends of cached vector expressions without retaining caller storage', async ({
  skip
}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {source: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'scaled', expression: 'source * 2'});
  const compiled = graph.compile(device, {outputs: {scaled: {type: 'vector', format: 'float32'}}});
  try {
    for (const value of [1, 9]) {
      const source = new GPUVector({
        type: 'data',
        name: 'source',
        format: 'float32',
        ownsData: true,
        data: [
          new GPUData({
            format: 'float32',
            length: 2,
            buffer: device.createBuffer({
              usage: Buffer.VERTEX | Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST,
              data: new Float32Array([value, value + 1])
            })
          })
        ]
      });
      try {
        const {outputs, report} = await compiled.runWithReport({inputs: {source}});
        try {
          const bytes = await outputs.scaled.data[0].buffer.readAsync(0, 8);
          expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 2))).toEqual([
            value * 2,
            (value + 1) * 2
          ]);
          expect(report.commandGraphCompilationCount).toBe(value === 1 ? 1 : 0);
        } finally {
          outputs.scaled.destroy();
        }
      } finally {
        source.destroy();
      }
    }
  } finally {
    compiled.destroy();
  }
});

test('fixed ports select the supplied backend without a global registry', async ({skip}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const vector = {type: 'vector', format: 'float32'} as const;
  const operation = {
    type: 'copy-port',
    inputs: {source: vector},
    outputs: {result: {...vector, capacityLike: 'source'}},
    lower: {
      webgpu() {
        throw new Error('Unexpected WebGPU dispatch');
      },
      webgl(context, bindings, id) {
        const source = context.resolveVector(bindings.source).data[0];
        const destination = context.resolveVector(bindings.result).data[0];
        context.graph.add({command: 'copyRows', id, source, destination});
      }
    } satisfies GPUGraphBackendLowerings
  } as const;
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'source', format: 'float32', data: new Float32Array([42])});
  graph.add(operation, {source: 'source', result: 'result'});
  const compiled = graph.compile(device, {outputs: {result: vector}});
  try {
    const outputs = await compiled.run({});
    try {
      const bytes = await outputs.result.data[0].buffer.readAsync(0, 4);
      expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(42);
    } finally {
      outputs.result.destroy();
    }
  } finally {
    compiled.destroy();
  }
});
