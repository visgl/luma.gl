// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  runGPUGraphWithReport,
  GPUGraph,
  gpuUpload,
  gpuExpression,
  type GPUVector
} from '@luma.gl/graph/api';
import {gpuSequence, gpuGather, gpuSegmentMap, gpuExtent} from '@luma.gl/graph/gpu-primitives';

async function readRows(vector: GPUVector) {
  const values: number[] = [];
  for (const chunk of vector.data) {
    if (!chunk.length) continue;
    const bytes = await chunk.buffer.readAsync(
      chunk.byteOffset,
      chunk.length * chunk.rowByteLength
    );
    const ArrayType = vector.format.startsWith('float')
      ? Float32Array
      : vector.format.startsWith('sint')
        ? Int32Array
        : Uint32Array;
    values.push(...new ArrayType(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
  }
  return values;
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(backend + ' generates chunked sequences and gathers arbitrary rows', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuSequence, {
      output: 'values',
      length: 4,
      start: 7,
      step: -3,
      chunkLengths: [2, 0, 2]
    });
    graph.add(gpuUpload, {
      output: 'indices',
      format: 'uint32',
      data: [new Uint32Array([3, 0, 3]), new Uint32Array([1, 4])]
    });
    graph.add(gpuGather, {input: 'values', indices: 'indices', output: 'gathered'});
    const compiled = graph.compile(device, {
      outputs: {gathered: {type: 'vector', format: 'sint32'}}
    });
    try {
      for (let iteration = 0; iteration < 2; iteration++) {
        const {outputs, report} = await runGPUGraphWithReport(compiled, {});
        try {
          expect(report.cpuReadbackCount).toBe(0);
          expect(outputs.gathered.data.map(chunk => chunk.length)).toEqual([3, 2]);
          expect(await readRows(outputs.gathered)).toEqual([-2, 7, -2, 4, 0]);
        } finally {
          outputs.gathered.destroy();
        }
      }
    } finally {
      compiled.destroy();
    }
  });
  test(backend + ' maps segment boundaries and skips empty segments', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'starts',
      format: 'uint32',
      data: new Uint32Array([0, 2, 2, 4, 5])
    });
    graph.add(gpuSegmentMap, {starts: 'starts', length: 5, output: 'mapping'});
    const compiled = graph.compile(device, {
      outputs: {mapping: {type: 'vector', format: 'uint32x2'}}
    });
    try {
      const {outputs, report} = await runGPUGraphWithReport(compiled, {});
      try {
        expect(report.cpuReadbackCount).toBe(0);
        expect(await readRows(outputs.mapping)).toEqual([0, 0, 0, 1, 2, 0, 2, 1, 3, 0]);
      } finally {
        outputs.mapping.destroy();
      }
    } finally {
      compiled.destroy();
    }
  });
  test(backend + ' reduces across chunks and consumes bounds on device', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'values',
      format: 'float32x2',
      data: [new Float32Array([5, 6]), new Float32Array(256).fill(2), new Float32Array([-7, 23])]
    });
    graph.add(gpuExtent, {input: 'values', output: 'bounds'});
    graph.add(gpuExpression, {expression: 'bounds.y - bounds.x', output: 'span'});
    const compiled = graph.compile(device, {outputs: {span: {type: 'vector', format: 'float32'}}});
    try {
      const {outputs, report} = await runGPUGraphWithReport(compiled, {});
      try {
        expect(report.cpuReadbackCount).toBe(0);
        expect(await readRows(outputs.span)).toEqual([12, 21]);
      } finally {
        outputs.span.destroy();
      }
    } finally {
      compiled.destroy();
    }
  });

  test(backend + ' gathers zeros from an empty source', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuSequence, {output: 'empty', length: 0});
    graph.add(gpuUpload, {output: 'keys', format: 'uint32', data: new Uint32Array([0, 1])});
    graph.add(gpuGather, {input: 'empty', indices: 'keys', output: 'values'});
    const compiled = graph.compile(device, {outputs: {values: {type: 'vector', format: 'sint32'}}});
    try {
      const outputs = await compiled.run({});
      try {
        expect(await readRows(outputs.values)).toEqual([0, 0]);
      } finally {
        outputs.values.destroy();
      }
    } finally {
      compiled.destroy();
    }
  });
}

test('WebGPU rejects packed rows beyond the storage binding limit', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.add(gpuSequence, {output: 'values', length: 8, chunkLengths: [4, 4]});
  const partitioned = graph.compile<Record<'values', GPUVector>>(device, {outputs: ['values']});
  graph.add(gpuUpload, {output: 'indices', format: 'uint32', data: new Uint32Array([7, 0])});
  graph.add(gpuGather, {id: 'gather', input: 'values', indices: 'indices', output: 'selected'});
  const compiled = graph.compile(device, {outputs: ['selected']});
  const limit = vi.spyOn(device.limits, 'maxStorageBufferBindingSize', 'get').mockReturnValue(16);
  try {
    const {values} = await partitioned.run({});
    try {
      expect(await readRows(values)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    } finally {
      values.destroy();
    }
    await expect(compiled.run({})).rejects.toThrow(
      'gather-input-0 requires a 32-byte storage binding, exceeding maxStorageBufferBindingSize (16)'
    );
  } finally {
    limit.mockRestore();
    partitioned.destroy();
    compiled.destroy();
  }
});
