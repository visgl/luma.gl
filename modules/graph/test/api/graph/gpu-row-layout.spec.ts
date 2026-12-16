// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  runGPUGraphWithReport,
  GPUData,
  GPUVector,
  GPUGraph,
  gpuCopy,
  gpuUpload
} from '@luma.gl/graph/api';
import {gpuGather, gpuSequence, gpuInterleave} from '@luma.gl/graph/gpu-primitives';
import {captureGraphWork} from './graph-performance';

/** Build uint32 chunks with a 69-word prefix and sentinel padding between strided values. */
function column(
  device: Device,
  chunks: number[][],
  stride = 1,
  usage = Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST | Buffer.VERTEX
) {
  return new GPUVector({
    name: 'rows',
    format: 'uint32',
    type: 'data',
    ownsData: true,
    data: chunks.map(chunk => {
      const data = new Uint32Array(69 + chunk.length * stride).fill(99);
      chunk.forEach((value, index) => {
        data[69 + index * stride] = value;
      });
      return new GPUData({
        format: 'uint32',
        length: chunk.length,
        byteOffset: 276,
        byteStride: stride * 4,
        buffer: device.createBuffer({
          data,
          usage
        })
      });
    })
  });
}

/** Read a packed, single-chunk uint32 result starting at byte zero. */
async function readWords(vector: GPUVector) {
  const bytes = await vector.data[0].buffer.readAsync();
  return Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, vector.length));
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  for (const stride of [1, 3]) {
    test(backend + ' reads offset and stride ' + stride + ' without row copies', async ({skip}) => {
      const device = await getDevice();
      if (!device) return skip();
      const values = column(device, [[11, 22, 33, 44]], stride);
      const indices = column(device, [[2, 0, 3, 4, 1]], stride);
      const graph = new GPUGraph({
        inputs: {
          values: {type: 'vector', format: 'uint32'},
          indices: {type: 'vector', format: 'uint32'}
        }
      });
      graph.add(gpuGather, {input: 'values', indices: 'indices', output: 'result'});
      const compiled = graph.compile(device, {
        outputs: {result: {type: 'vector', format: 'uint32'}}
      });
      try {
        const {result: outputs, counts} = await captureGraphWork(device, () =>
          compiled.run({inputs: {values, indices}})
        );
        try {
          expect(counts.copyCommands).toBe(backend === 'webgl' ? 2 : 0);
          expect(await readWords(outputs.result)).toEqual([33, 11, 44, 0, 22]);
        } finally {
          outputs.result.destroy();
        }
      } finally {
        compiled.destroy();
        values.destroy();
        indices.destroy();
      }
    });
  }

  test(backend + ' shares a packed input until state changes', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const values = column(device, [
      [10, 20],
      [30, 40]
    ]);
    const graph = new GPUGraph({state: {values: {type: 'vector', format: 'uint32'}}});
    graph.add(gpuUpload, {output: 'indices', format: 'uint32', data: new Uint32Array([0, 2, 3])});
    graph.add(gpuUpload, {
      output: 'replacement',
      format: 'uint32',
      data: [new Uint32Array([50, 60]), new Uint32Array([70, 80])]
    });
    for (const output of ['first', 'second', 'third']) {
      if (output === 'third') graph.add(gpuCopy, {input: 'replacement', target: 'values'});
      graph.add(gpuGather, {id: output, input: 'values', indices: 'indices', output});
    }
    const compiled = graph.compile<Record<'first' | 'second' | 'third', GPUVector>>(device, {
      outputs: ['first', 'second', 'third']
    });
    try {
      const {outputs, report} = await runGPUGraphWithReport(compiled, {state: {values}});
      try {
        const stage = report.stages[0];
        if (stage.location !== 'gpu') throw new Error('Expected GPU execution');
        const packed = stage.encoding.nodes.filter(node => node.id.includes('-input-0-copy-'));
        expect(packed.map(node => node.id)).toEqual([
          'first-input-0-copy-0',
          'first-input-0-copy-1',
          'third-input-0-copy-0',
          'third-input-0-copy-1'
        ]);
        expect(await readWords(outputs.first)).toEqual([10, 30, 40]);
        expect(await readWords(outputs.second)).toEqual([10, 30, 40]);
        expect(await readWords(outputs.third)).toEqual([50, 70, 80]);
      } finally {
        for (const value of Object.values(outputs)) value.destroy();
      }
    } finally {
      compiled.destroy();
      values.destroy();
    }
  });

  test(backend + ' stages only the copy-only sequence partition', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const chunkLengths = [2, 0, 3];
    const result = new GPUVector({
      type: 'data',
      name: 'result',
      format: 'sint32',
      ownsData: true,
      data: chunkLengths.map(
        (length, index) =>
          new GPUData({
            length,
            format: 'sint32',
            buffer: device.createBuffer({
              byteLength: Math.max(1, length) * 4,
              usage: Buffer.COPY_SRC | Buffer.COPY_DST | (index === 2 ? 0 : Buffer.STORAGE)
            })
          })
      )
    });
    const graph = new GPUGraph();
    graph.add(gpuSequence, {output: 'result', length: 5, chunkLengths, start: 17, step: -3});
    const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'sint32'}}});
    try {
      const {counts} = await captureGraphWork(device, () =>
        compiled.run({outputTargets: {result}})
      );
      expect(counts).toMatchObject({copyCommands: 1, deviceCopyBytes: 12});
      const values = [];
      for (const chunk of result.data) {
        if (!chunk.length) continue;
        const bytes = await chunk.buffer.readAsync();
        values.push(...new Int32Array(bytes.buffer, bytes.byteOffset, chunk.length));
      }
      expect(values).toEqual([17, 14, 11, 8, 5]);
    } finally {
      compiled.destroy();
      result.destroy();
    }
  });

  test(backend + ' generates each sequence partition directly', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuSequence, {
      output: 'result',
      start: 10,
      step: 2,
      length: 5,
      chunkLengths: [1, 0, 4]
    });
    const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'sint32'}}});
    try {
      const {result: outputs, counts} = await captureGraphWork(device, () => compiled.run({}));
      try {
        expect(counts.copyCommands).toBe(0);
        const bytes = await outputs.result.data[2].buffer.readAsync();
        expect(Array.from(new Int32Array(bytes.buffer, bytes.byteOffset, 4))).toEqual([
          12, 14, 16, 18
        ]);
      } finally {
        outputs.result.destroy();
      }
    } finally {
      compiled.destroy();
    }
  });
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(
    backend + ' interleaves matching partitions without a global materialization',
    async ({skip}) => {
      const device = await getDevice();
      if (!device) return skip();
      const graph = new GPUGraph();
      for (const output of ['left', 'right']) {
        graph.add(gpuUpload, {
          output,
          format: 'float32',
          data: [new Float32Array([1, 2]), new Float32Array(0), new Float32Array([3])]
        });
      }
      graph.add(gpuInterleave, {inputs: ['left', 'right'], output: 'packed'});
      const compiled = graph.compile(device, {
        outputs: {packed: {type: 'vector', format: 'float32x2'}}
      });
      try {
        const {outputs, report} = await runGPUGraphWithReport(compiled, {});
        try {
          const stage = report.stages[0];
          if (stage.location !== 'gpu') throw new Error('Expected GPU execution');
          expect(stage.encoding.nodes.filter(node => node.operation === 'copyRows')).toHaveLength(
            0
          );
          expect(outputs.packed.data.map(chunk => chunk.length)).toEqual([2, 0, 1]);
          const result = [];
          for (const chunk of outputs.packed.data) {
            if (!chunk.length) continue;
            const bytes = await chunk.buffer.readAsync();
            result.push(...new Float32Array(bytes.buffer, bytes.byteOffset, 2 * chunk.length));
          }
          expect(result).toEqual([1, 1, 2, 2, 3, 3]);
        } finally {
          outputs.packed.destroy();
        }
      } finally {
        compiled.destroy();
      }
    }
  );
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(backend + ' writes dense copy-only targets through storage', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const values = column(device, [[11, 22, 33]], 2, Buffer.COPY_SRC | Buffer.COPY_DST);
    const indices = column(device, [[2, 0, 1]]);
    const result = new GPUVector({
      name: 'result',
      format: 'uint32',
      type: 'data',
      ownsData: true,
      data: [
        new GPUData({
          format: 'uint32',
          length: 3,
          buffer: device.createBuffer({byteLength: 12, usage: Buffer.COPY_SRC | Buffer.COPY_DST})
        })
      ]
    });
    const graph = new GPUGraph({
      inputs: {
        values: {type: 'vector', format: 'uint32'},
        indices: {type: 'vector', format: 'uint32'}
      }
    });
    graph.add(gpuGather, {input: 'values', indices: 'indices', output: 'result'});
    const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'uint32'}}});
    try {
      const outputs = await compiled.run({inputs: {values, indices}, outputTargets: {result}});
      expect(outputs.result).toBe(result);
      expect(await readWords(result)).toEqual([33, 11, 22]);
    } finally {
      compiled.destroy();
      values.destroy();
      indices.destroy();
      result.destroy();
    }
  });
}
