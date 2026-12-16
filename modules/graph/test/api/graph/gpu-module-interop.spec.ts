// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  inspectCompiledGPUGraph,
  GPUGraph,
  GPUVector,
  gpuCompact,
  gpuExpression
} from '@luma.gl/graph/api';
import {gpuMeshFaceNormals, gpuMeshVertexNormals} from '@luma.gl/graph/gpu-geometry';
import {gpuPointCloudRadiusFilter} from '@luma.gl/graph/gpu-pointcloud';
import {gpuRasterThreshold} from '@luma.gl/graph/gpu-raster';
import {gpuVolumeThreshold} from '@luma.gl/graph/gpu-volume';
import {gpuTraceTimeWindow} from '@luma.gl/graph/gpu-trace';
import {gpuTimeSeriesEnvelope} from '@luma.gl/graph/gpu-timeseries';
import {replayCases} from './gpu-module-interop-cases';
import {captureGraphWork} from './graph-performance';

/** Packed formats exercised by the replay cases. */
type Format = 'uint32' | 'float32' | 'float32x3' | 'uint32x2';
/** Logical columns keyed by graph input name. */
type Columns = Record<string, GPUVector>;
/** Declare two interchangeable sets of source values. */
type Input = (name: string, format: Format, first: number[], second: number[]) => void;

/** Upload one input or target and track its lifetime across assertions. */
function makeColumn(
  device: Device,
  owned: GPUVector[],
  name: string,
  format: Format,
  values: number[]
) {
  const components = format === 'float32x3' ? 3 : format === 'uint32x2' ? 2 : 1;
  const data = format.startsWith('float') ? Float32Array.from(values) : Uint32Array.from(values);
  const vector = new GPUVector({
    type: 'buffer',
    name,
    format,
    length: values.length / components,
    ownsBuffer: true,
    buffer: device.createBuffer({data, usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST})
  });
  owned.push(vector);
  return vector;
}

// Every producer feeds the same compaction consumer. Row order is independent of source IDs.
/** Configure each pipeline and return the expected source rows for both bindings. */
const fixtures = {
  /** Build the point replay case. */
  point(graph: GPUGraph, input: Input) {
    input(
      'points',
      'float32x3',
      [0, 0, 0, 1, 0, 0, 4, 0, 0, 8, 0, 0],
      [0, 0, 0, 2, 0, 0, 4, 0, 0, 8, 0, 0]
    );
    graph.add(gpuPointCloudRadiusFilter, {
      positions: 'points',
      radius: 1,
      minimumNeighbors: 1,
      counts: 'neighbors',
      mask: 'flags'
    });
    return [[0, 1], []];
  },
  /** Build the mesh replay case. */
  mesh(graph: GPUGraph, input: Input) {
    input(
      'positions',
      'float32x3',
      [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1],
      [0, 0, 0, 1, 0, 0, 0, -1, 0, 0, 0, 1]
    );
    input('indices', 'uint32', [0, 1, 2], [0, 1, 2]);
    input('offsets', 'uint32', [0, 1, 2, 3, 3], [0, 1, 2, 3, 3]);
    input('incidence', 'uint32', [0, 0, 0], [0, 0, 0]);
    graph.add(gpuMeshFaceNormals, {
      positions: 'positions',
      indices: 'indices',
      output: 'faces',
      areaWeighted: true
    });
    graph.add(gpuMeshVertexNormals, {
      faceNormals: 'faces',
      offsets: 'offsets',
      faceIndices: 'incidence',
      output: 'normals'
    });
    graph.add(gpuExpression, {expression: 'normals.z > 0', output: 'flags'});
    return [[0, 1, 2], []];
  },
  /** Build the raster replay case. */
  raster(graph: GPUGraph, input: Input) {
    graph.add(gpuRasterThreshold, grid(input));
    return [[0, 2], [1]];
  },
  /** Build the range replay case. */
  range(graph: GPUGraph, input: Input) {
    input('values', 'float32', [1, 2, 3, 4], [3, 5, 8, 0]);
    const threshold: [number, number] = [2, 3];
    graph.add(gpuRasterThreshold, {
      width: 2,
      height: 2,
      input: {values: 'values'},
      threshold,
      operation: 'range',
      output: 'flags'
    });
    // The caller may reuse its options array after adding the operation.
    threshold[1] = 9;
    return [[1, 2], [0]];
  },
  /** Build the volume replay case. */
  volume(graph: GPUGraph, input: Input) {
    graph.add(gpuVolumeThreshold, {...grid(input), height: 1, depth: 2});
    return [[0, 2], [1]];
  },
  /** Build the trace replay case. */
  trace(graph: GPUGraph, input: Input) {
    input('starts', 'float32', [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 4, 5, 6, 7]);
    input('durations', 'float32', [1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1]);
    input('window', 'float32', [1, 7], [0, 8]);
    input('range', 'uint32x2', [0, 8], [0, 4]);
    input('observed', 'uint32', [1, 1, 1, 1, 0, 0, 1, 1], [0, 1, 0, 1, 1, 1, 1, 1]);
    graph.add(gpuTraceTimeWindow, {
      startTimes: 'starts',
      durations: 'durations',
      domain: 'window',
      output: 'visible'
    });
    graph.add(gpuTimeSeriesEnvelope, {
      values: 'durations',
      selection: 'visible',
      validity: 'observed',
      range: 'range',
      bins: 4,
      output: 'envelope',
      sourceIds: 'samples',
      counts: 'coverage'
    });
    graph.add(gpuExpression, {expression: 'coverage.x > uint32(0)', output: 'flags'});
    return [
      [0, 1, 3],
      [1, 3]
    ];
  }
} satisfies Record<keyof typeof replayCases, (graph: GPUGraph, input: Input) => number[][]>;

/** Create matching raster and volume values with a mutable threshold. */
function grid(input: Input) {
  input('values', 'float32', [2, 7, 3, -999], [0, 9, 4, -999]);
  input('validity', 'uint32', [1, 0, 1, 1], [1, 1, 1, 1]);
  input('cutoff', 'float32', [2], [5]);
  return {
    width: 2,
    height: 2,
    input: {values: 'values', validity: 'validity', noDataValue: -999},
    threshold: 'cutoff',
    output: 'flags'
  };
}

/** Read one packed result after submission for comparison with the CPU reference. */
async function words(vector: GPUVector) {
  const data = await vector.data[0].buffer.readAsync();
  return Array.from(new Uint32Array(data.buffer, data.byteOffset, vector.length));
}

/** Caller-owned output vectors for one physical binding set. */
type Targets = {selected: GPUVector; count: GPUVector; flags: GPUVector};

/** Compare source flags, valid prefix length and stable application IDs. */
async function verify(target: Targets, identifiers: number[], rows: number[]) {
  const {selected, count, flags} = target;
  expect(await words(flags)).toEqual(identifiers.map((_, row) => Number(rows.includes(row))));
  expect(await words(count)).toEqual([rows.length]);
  expect((await words(selected)).slice(0, rows.length)).toEqual(rows.map(row => identifiers[row]));
}

/** Overwrite stale outputs before replay to distinguish a missed dispatch from a correct result. */
function poison(target: Targets) {
  for (const vector of Object.values(target))
    vector.data[0].buffer.write(new Uint32Array(vector.length).fill(99));
}

for (const name of Object.keys(replayCases) as (keyof typeof replayCases)[]) {
  const configure = fixtures[name];
  test(
    replayCases[name][0] + ' preserves source IDs across cached and persistent replay',
    async ({skip}) => {
      const device = await getWebGPUTestDevice();
      if (!device) return skip();
      const graph = new GPUGraph();
      const inputs: Columns[] = [{}, {}];
      const owned: GPUVector[] = [];
      const input: Input = (key, format, first, second) => {
        graph.addInput(key, {type: 'vector', format});
        inputs[0][key] = makeColumn(device, owned, key, format, first);
        inputs[1][key] = makeColumn(device, owned, key, format, second);
      };
      try {
        const rows = configure(graph, input);
        const identifiers = [
          [90, 7, 90, 42],
          [1, 31, 5, 23]
        ];
        input('ids', 'uint32', identifiers[0], identifiers[1]);
        graph.add(gpuCompact, {input: 'ids', flags: 'flags', output: 'selected', count: 'count'});
        const compiled = graph.compile<Record<string, GPUVector>>(device, {
          outputs: ['selected', 'count', 'flags']
        });
        const targets = inputs.map(() => ({
          selected: makeColumn(device, owned, 'selected', 'uint32', [99, 99, 99, 99]),
          count: makeColumn(device, owned, 'count', 'uint32', [99]),
          flags: makeColumn(device, owned, 'flags', 'uint32', [99, 99, 99, 99])
        }));
        const wrong = makeColumn(device, owned, 'ids', 'uint32', [11, 12, 13]);
        try {
          for (const [iteration, index] of [0, 1, 0].entries()) {
            poison(targets[index]);
            const {counts} = await captureGraphWork(device, () =>
              compiled.run({inputs: inputs[index], outputTargets: targets[index]})
            );
            expect(counts).toMatchObject({submissions: 1, copyCommands: 1, deviceCopyBytes: 4});
            if (iteration > 0)
              expect(counts).toMatchObject({
                commandCompilations: 0,
                bufferAllocations: 0,
                textureAllocations: 0
              });
            await verify(targets[index], identifiers[index], rows[index]);
          }
          expect(inspectCompiledGPUGraph(compiled).cache?.hits).toBe(2);
          const executable = compiled.instantiate({inputs: inputs[0], outputTargets: targets[0]});
          try {
            for (const index of [0, 1, 0]) {
              const rebinding = await captureGraphWork(device, () =>
                executable.rebind({inputs: inputs[index], outputTargets: targets[index]})
              );
              expect(rebinding.counts).toMatchObject({
                commandCompilations: 0,
                copyCommands: 0,
                deviceCopyBytes: 0,
                submissions: 0,
                bufferAllocations: 0,
                textureAllocations: 0
              });
              expect(() => executable.rebind({inputs: {ids: wrong}})).toThrow(/ids/);
              expect(() =>
                executable.rebind({outputTargets: {selected: inputs[index]['ids']}})
              ).toThrow(/Aliased/);
              poison(targets[index]);
              const {counts} = await captureGraphWork(device, () => {
                const encoder = device.createCommandEncoder();
                try {
                  executable.encode(encoder);
                  device.submit(encoder.finish());
                } finally {
                  encoder.destroy();
                }
              });
              expect(counts).toMatchObject({
                submissions: 1,
                commandCompilations: 0,
                copyCommands: 1,
                deviceCopyBytes: 4,
                bufferAllocations: 0,
                textureAllocations: 0
              });
              await verify(targets[index], identifiers[index], rows[index]);
            }
            expect(executable.getStats().cpuReadbackCount).toBe(0);
          } finally {
            executable.destroy();
          }
        } finally {
          compiled.destroy();
        }
        expect(owned.every(vector => !vector.destroyed)).toBe(true);
      } finally {
        for (const vector of owned) vector.destroy();
      }
    }
  );
}
