import {expect, it} from 'vitest';
// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, type Device} from '@luma.gl/core/api';
import {
  GPUCommandGraph,
  type CompiledGPUCommandGraph,
  type GPUGraphDataView
} from '../../src/api/graph/commands/gpu-command-graph';
import {GPUGridIndex} from '../../src/gpu-geospatial/gpu-grid-index';
import {GPUGridIndexQuery} from '../../src/gpu-geospatial/gpu-grid-index-query';
import {
  GPUPointSpatialFilter,
  type GPUPointSpatialFilterKind
} from '../../src/gpu-geospatial/gpu-point-spatial-filter';
import type {GPUPointSpatialQueryPolygon} from '@luma.gl/graph/gpu-geospatial';
import {
  GPUVisibilityWorkflow,
  type GPUVisibilityPredicate
} from '../../src/api/scene/gpu-visibility-workflow';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

it('GPUPointSpatialFilter gives indexed and unindexed 2D visibility the same exact result', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const fixture = createFixture(device, {
    positions: Float32Array.from([
      0.1, 0.1, 0.7, 0.7, 1.1, 0.4, 1.6, 0.6, 0.4, 1.4, 1.4, 1.4, 1.9, 1.9
    ]),
    dimension: 2,
    gridSize: [2, 2],
    bounds: [0, 0, 2, 2],
    kind: 'radius',
    query: Float32Array.from([0.5, 0.5, 0.48])
  });
  encode(device, fixture.compiled);

  expect(await readVisible(fixture.indexed), 'grid candidates are refined exactly').toEqual([1]);
  expect(
    await readVisible(fixture.unindexed),
    'the full scan provides the same exact visibility oracle'
  ).toEqual([1]);
  expect(
    await readUint32(fixture.candidateCount, 1),
    'the broad phase visits only points in intersecting cells'
  ).toEqual([2]);
  expect(await readUint32(fixture.indexed.overflow, 1)).toEqual([0]);

  fixture.query.write(Float32Array.from([1.5, 1.5, 0.6]));
  encode(device, fixture.compiled);
  expect((await readVisible(fixture.indexed)).sort(sortNumbers)).toEqual([5, 6]);
  expect(
    (await readVisible(fixture.unindexed)).sort(sortNumbers),
    'query updates preserve indexed/unindexed equivalence without recompiling'
  ).toEqual([5, 6]);

  destroyFixture(fixture);
});

it('GPUPointSpatialFilter composes 3D bounds candidates with selection visibility', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const fixture = createFixture(device, {
    positions: Float32Array.from([
      0.2, 0.2, 0.2, 0.8, 0.8, 0.8, 1.1, 0.4, 0.4, 1.7, 0.7, 0.7, 0.4, 0.4, 1.4, 1.4, 1.4, 1.4
    ]),
    dimension: 3,
    gridSize: [2, 2, 2],
    bounds: [0, 0, 0, 2, 2, 2],
    kind: 'bounds',
    query: Float32Array.from([0, 0, 0, 1.2, 0.6, 0.6]),
    selection: Uint32Array.from([1, 1, 0, 1, 1, 1])
  });
  encode(device, fixture.compiled);

  expect(await readVisible(fixture.indexed), 'selection intersects exact spatial mask').toEqual([
    0
  ]);
  expect(await readVisible(fixture.unindexed), '3D indexed and scan paths agree').toEqual([0]);
  expect(
    await readUint32(fixture.indexed.mask, 6),
    'visibility publishes the composed canonical mask'
  ).toEqual([1, 0, 0, 0, 0, 0]);

  destroyFixture(fixture);
});

it('GPUPointSpatialFilter compares large radii without squared-distance overflow', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const fixture = createFixture(device, {
    positions: Float32Array.from([3e20, 0]),
    dimension: 2,
    gridSize: [1, 1],
    bounds: [0, -1, 4e20, 1],
    kind: 'radius',
    query: Float32Array.from([0, 0, 2e20])
  });
  encode(device, fixture.compiled);

  expect(
    await readVisible(fixture.indexed),
    'indexed refinement rejects the distant point'
  ).toEqual([]);
  expect(
    await readVisible(fixture.unindexed),
    'the exact full scan rejects inf-squared false positives'
  ).toEqual([]);

  destroyFixture(fixture);
});

it('refines indexed polygon candidates and scans with the same hole and boundary rules', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const fixture = createFixture(device, {
    positions: Float32Array.of(0, 0, 1, 1, 2, 2, 3, 2, 4, 3, 5, 5),
    dimension: 2,
    gridSize: [3, 3],
    bounds: [0, 0, 6, 6],
    kind: 'bounds',
    query: Float32Array.of(0, 0, 4, 4),
    polygon: {
      positions: Float32Array.of(0, 0, 4, 0, 4, 4, 0, 4, 1, 1, 3, 1, 3, 3, 1, 3),
      offsets: Uint32Array.of(0, 4, 8)
    }
  });
  try {
    encode(device, fixture.compiled);
    for (const result of [fixture.indexed, fixture.unindexed]) {
      expect(await readVisible(result)).toEqual([0, 1, 3, 4]);
      expect(await readUint32(result.overflow, 1)).toEqual([0]);
    }
  } finally {
    destroyFixture(fixture);
  }
});

it('keeps polygon edges distinct from nearby exterior points at small scales', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  // The triangle spans y <= x. All three points lie within its bounding box.
  for (const scale of [1, 2 ** -23]) {
    const fixture = createFixture(device, {
      positions: Float32Array.from([1, 3, 2, 2, 3, 1], value => value * scale),
      dimension: 2,
      gridSize: [2, 2],
      bounds: [0, 0, 4 * scale, 4 * scale],
      kind: 'bounds',
      query: Float32Array.of(0, 0, 4 * scale, 4 * scale),
      polygon: {
        positions: Float32Array.from([0, 0, 4, 0, 4, 4], value => value * scale),
        offsets: Uint32Array.of(0, 3)
      }
    });
    try {
      encode(device, fixture.compiled);
      for (const result of [fixture.unindexed, fixture.indexed]) {
        expect(await readVisible(result), `triangle at scale ${scale}`).toEqual([1, 2]);
      }
    } finally {
      destroyFixture(fixture);
    }
  }
});

type ResultBuffers = {
  ids: Buffer;
  count: Buffer;
  mask: Buffer;
  overflow: Buffer;
};

type Fixture = {
  compiled: CompiledGPUCommandGraph<void>;
  query: Buffer;
  candidateCount: Buffer;
  indexed: ResultBuffers;
  unindexed: ResultBuffers;
  buffers: Buffer[];
};

function createFixture(
  device: Device,
  props: {
    positions: Float32Array;
    dimension: 2 | 3;
    gridSize: readonly [number, number] | readonly [number, number, number];
    bounds:
      | readonly [number, number, number, number]
      | readonly [number, number, number, number, number, number];
    kind: Exclude<GPUPointSpatialFilterKind, 'polygon'>;
    query: Float32Array;
    polygon?: {positions: Float32Array; offsets: Uint32Array};
    selection?: Uint32Array;
  }
): Fixture {
  const length = props.positions.length / props.dimension;
  const cellCount = props.gridSize.reduce((product, size) => product * size, 1);
  const positions = createInputBuffer(device, props.positions);
  const query = createInputBuffer(device, props.query);
  const selection = props.selection ? createInputBuffer(device, props.selection) : undefined;
  const cellOffsets = createOutputBuffer(device, cellCount + 1);
  const objectIds = createOutputBuffer(device, length);
  const indexCount = createOutputBuffer(device, 1);
  const indexOverflow = createOutputBuffer(device, 1);
  const candidateIds = createOutputBuffer(device, length);
  const candidateCount = createOutputBuffer(device, 1);
  const candidateOverflow = createOutputBuffer(device, 1);
  const indexed = createResultBuffers(device, length);
  const unindexed = createResultBuffers(device, length);
  const graph = new GPUCommandGraph(device, {id: 'point-spatial-filter-consumer'});

  const positionsView =
    props.dimension === 2
      ? importView(graph, 'positions', positions, 'float32x2', length)
      : importView(graph, 'positions', positions, 'float32x3', length);
  const queryView = importView(graph, 'query', query, 'float32', props.query.length);
  const polygonBuffers: Buffer[] = [];
  let polygon: GPUPointSpatialQueryPolygon | undefined;
  if (props.polygon) {
    const vertices = createInputBuffer(device, props.polygon.positions);
    const offsets = createInputBuffer(device, props.polygon.offsets);
    polygonBuffers.push(vertices, offsets);
    polygon = {
      positions: importView(
        graph,
        'polygon',
        vertices,
        'float32x2',
        props.polygon.positions.length / 2
      ),
      ringOffsets: importView(graph, 'rings', offsets, 'uint32', props.polygon.offsets.length)
    };
  }
  const index = new GPUGridIndex({
    positions: positionsView,
    gridSize: props.gridSize,
    bounds: props.bounds,
    cellOffsets: importView(graph, 'cell-offsets', cellOffsets, 'uint32', cellCount + 1),
    objectIds: importView(graph, 'object-ids', objectIds, 'uint32', length),
    count: importView(graph, 'index-count', indexCount, 'uint32', 1),
    overflow: importView(graph, 'index-overflow', indexOverflow, 'uint32', 1)
  });
  graph.add(index);

  const candidateIdsView = importView(graph, 'candidate-ids', candidateIds, 'uint32', length);
  const candidateCountView = importView(graph, 'candidate-count', candidateCount, 'uint32', 1);
  const candidateOverflowView = importView(
    graph,
    'candidate-overflow',
    candidateOverflow,
    'uint32',
    1
  );
  graph.add(
    new GPUGridIndexQuery({
      index,
      kind: props.kind,
      query: queryView,
      output: candidateIdsView,
      count: candidateCountView,
      overflow: candidateOverflowView
    })
  );

  addFilterAndVisibility(graph, {
    id: 'indexed',
    polygon,
    positions: positionsView,
    kind: props.kind,
    query: queryView,
    result: indexed,
    length,
    selection,
    candidates: {
      ids: candidateIdsView,
      count: candidateCountView,
      overflow: candidateOverflowView
    }
  });
  addFilterAndVisibility(graph, {
    id: 'unindexed',
    polygon,
    positions: positionsView,
    kind: props.kind,
    query: queryView,
    result: unindexed,
    length,
    selection
  });

  const buffers = [
    ...polygonBuffers,
    positions,
    query,
    ...(selection ? [selection] : []),
    cellOffsets,
    objectIds,
    indexCount,
    indexOverflow,
    candidateIds,
    candidateCount,
    candidateOverflow,
    ...Object.values(indexed),
    ...Object.values(unindexed)
  ];
  return {compiled: graph.compile(), query, candidateCount, indexed, unindexed, buffers};
}

function addFilterAndVisibility(
  graph: GPUCommandGraph,
  props: {
    id: string;
    positions: GPUGraphDataView<'float32x2'> | GPUGraphDataView<'float32x3'>;
    kind: GPUPointSpatialFilterKind;
    polygon?: GPUPointSpatialQueryPolygon;
    query: GPUGraphDataView<'float32'>;
    result: ResultBuffers;
    length: number;
    selection?: Buffer;
    candidates?: {
      ids: GPUGraphDataView<'uint32'>;
      count: GPUGraphDataView<'uint32'>;
      overflow: GPUGraphDataView<'uint32'>;
    };
  }
): void {
  const exactMaskBuffer = graph.createTransientBuffer({
    id: `${props.id}-exact-mask`,
    byteLength: Math.max(props.length, 1) * Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE
  });
  const exactMask = graph.createDataView(exactMaskBuffer, {format: 'uint32', length: props.length});
  const outputMask = importView(
    graph,
    `${props.id}-output-mask`,
    props.result.mask,
    'uint32',
    props.length
  );
  const overflow = importView(graph, `${props.id}-overflow`, props.result.overflow, 'uint32', 1);
  graph.add(
    new GPUPointSpatialFilter({
      id: `${props.id}-point-filter`,
      positions: props.positions,
      kind: props.polygon ? 'polygon' : props.kind,
      polygon: props.polygon,
      query: props.query,
      outputMask: exactMask,
      overflow,
      candidates: props.candidates
    })
  );

  const predicates: GPUVisibilityPredicate[] = [{kind: 'bounds' as const, mask: exactMask}];
  if (props.selection) {
    predicates.push({
      kind: 'selection',
      mask: importView(graph, `${props.id}-selection`, props.selection, 'uint32', props.length)
    });
  }
  graph.add(
    new GPUVisibilityWorkflow({
      id: `${props.id}-visibility`,
      predicates,
      output: importView(
        graph,
        `${props.id}-visible-ids`,
        props.result.ids,
        'uint32',
        props.length
      ),
      count: importView(graph, `${props.id}-visible-count`, props.result.count, 'uint32', 1),
      outputMask
    })
  );
}

function createResultBuffers(device: Device, length: number): ResultBuffers {
  return {
    ids: createOutputBuffer(device, length),
    count: createOutputBuffer(device, 1),
    mask: createOutputBuffer(device, length),
    overflow: createOutputBuffer(device, 1)
  };
}

function createInputBuffer(device: Device, values: Float32Array | Uint32Array): Buffer {
  return device.createBuffer({data: values, usage: Buffer.STORAGE | Buffer.COPY_DST});
}

function createOutputBuffer(device: Device, length: number): Buffer {
  return device.createBuffer({
    byteLength: Math.max(length, 1) * Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
}

function importView<T extends 'float32x2' | 'float32x3' | 'float32' | 'uint32'>(
  graph: GPUCommandGraph,
  id: string,
  buffer: Buffer,
  format: T,
  length: number
): GPUGraphDataView<T> {
  const handle = graph.importBuffer(
    {id, byteLength: buffer.byteLength, usage: buffer.usage},
    buffer
  );
  return graph.createDataView(handle, {format, length});
}

async function readVisible(result: ResultBuffers): Promise<number[]> {
  const count = (await readUint32(result.count, 1))[0];
  return readUint32(result.ids, count);
}

async function readUint32(buffer: Buffer, length: number): Promise<number[]> {
  const bytes = await buffer.readAsync();
  return Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, length));
}

function encode(device: Device, compiled: CompiledGPUCommandGraph<void>): void {
  const commandEncoder = device.createCommandEncoder({id: 'point-spatial-filter-test'});
  compiled.encode(commandEncoder, {parameters: undefined});
  device.submit(commandEncoder.finish());
}

function destroyFixture(fixture: Fixture): void {
  fixture.compiled.destroy();
  for (const buffer of fixture.buffers) buffer.destroy();
}

function sortNumbers(left: number, right: number): number {
  return left - right;
}
