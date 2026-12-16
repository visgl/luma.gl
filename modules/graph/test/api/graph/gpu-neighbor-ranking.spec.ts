// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUCommandGraph, GPUVector} from '@luma.gl/graph/api';
import {GPUHashIndex, GPUHashIndexQuery} from '@luma.gl/graph/gpu-primitives';
import {
  GPUSimilaritySearch,
  GPUIVFFlatIndex,
  importGPUIVFFlatIndex
} from '@luma.gl/graph/gpu-vector-search';
import {
  GPUGraphAlgorithmsData,
  GPUGraphAlgorithmsTopology,
  GPUGraphAlgorithmsPageRank
} from '@luma.gl/graph/gpu-graph-algorithms';
import {captureGraphWork} from './graph-performance';

/** Dense vertex to stable ID. The last row is invalid but remains a vertex. */
const IDENTIFIERS = [101, 7, 4000000000, 17, 4, 89, 3, 25];
/** Equal coordinates and equidistant candidates exercise stable tie breaking. */
const COORDINATES = [0, 1, 1, 2, 6, 8, 12, 15];
/** Two directed edges per query, with an extra search slot for self. */
const DEGREE = 2;
/** Invalid neighbor sentinel shared by search, hash lookup and topology. */
const EMPTY = 0xffffffff;
/** Fixed PageRank budget. Tolerance checks are a separate GPU stage. */
const ITERATIONS = 12;

/** Track each buffer independently of all borrowing graphs. */
class Storage {
  /** Buffers, vector wrappers and graphs in allocation order. */
  readonly resources: {destroy(): void}[] = [];
  constructor(readonly device: Device) {}
  /** Register a graph, vector or buffer for reverse-order cleanup. */
  own<T extends {destroy(): void}>(item: T): T {
    this.resources.push(item);
    return item;
  }
  /** Allocate one packed column usable by search and graph algorithms. */
  column<T extends 'uint32' | 'float32'>(
    name: string,
    format: T,
    length: number,
    values?: number[]
  ) {
    const buffer = this.own(
      this.device.createBuffer({
        id: name,
        byteLength: length * 4,
        usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
      })
    );
    if (values)
      buffer.write(format === 'uint32' ? Uint32Array.from(values) : Float32Array.from(values));
    const vector = this.own(
      new GPUVector<T>({name, type: 'buffer', buffer, format, length, ownsBuffer: false})
    );
    return {
      buffer,
      vector,
      import(graph: GPUCommandGraph) {
        return graph.importGPUVector(name, vector).data[0];
      }
    };
  }
  /** Allocate one compressed adjacency direction and capacity diagnostics. */
  adjacency(prefix: string) {
    const capacity = IDENTIFIERS.length * DEGREE;
    const offsets = this.column(prefix + 'Offsets', 'uint32', IDENTIFIERS.length + 1);
    const neighbors = this.column(prefix + 'Neighbors', 'uint32', capacity);
    const edgeIds = this.column(prefix + 'Edges', 'uint32', capacity);
    const count = this.column(prefix + 'Count', 'uint32', 1);
    const overflow = this.column(prefix + 'Overflow', 'uint32', 1);
    return {
      offsets,
      neighbors,
      edgeIds,
      count,
      overflow,
      views: {
        offsets: offsets.vector,
        neighbors: neighbors.vector,
        edgeIds: edgeIds.vector,
        count: count.vector,
        overflow: overflow.vector
      }
    };
  }
  /** Dispose even when construction or an assertion fails. */
  destroy() {
    for (const item of this.resources.reverse()) item.destroy();
  }
}

/** Build the reversible ID dictionary and search on original unsigned IDs. */
function makeSearch(storage: Storage, probeCount: number) {
  const graph = storage.own(new GPUCommandGraph(storage.device));
  /** Stable IDs and embeddings are unchanged across the filter sequence. */
  const buildGraph = storage.own(new GPUCommandGraph(storage.device));
  const datasetGraph = probeCount ? buildGraph : graph;
  const length = IDENTIFIERS.length;
  const identifiers = storage.column('identifiers', 'uint32', length, IDENTIFIERS);
  const sourceRowIds = identifiers.import(datasetGraph);
  const values = storage
    .column(
      'coordinates',
      'float32',
      length * 2,
      COORDINATES.flatMap(value => [value, 0])
    )
    .import(datasetGraph);
  const validity = storage
    .column(
      'validity',
      'uint32',
      length,
      IDENTIFIERS.map((_, row) => Number(row < length - 1))
    )
    .import(datasetGraph);
  const dataset = {
    dimensions: 2,
    rowCount: length,
    chunks: [
      {
        values,
        rowCount: length,
        rowStride: 2,
        sourceRowOffset: 0,
        byteOffset: 0,
        sourceRowIds,
        validity
      }
    ]
  };
  const filter = storage.column('filter', 'uint32', length);
  const slots = length * (DEGREE + 1);
  const ids = storage.column('results', 'uint32', slots);
  const counts = storage.column('counts', 'uint32', length);
  const search = {
    outputIds: ids.import(graph),
    outputScores: storage.column('scores', 'float32', slots).import(graph),
    resultCounts: counts.import(graph),
    filterMask: filter.import(graph),
    k: DEGREE + 1
  };
  const assignments = probeCount ? storage.column('labels', 'uint32', length) : undefined;
  if (!assignments)
    new GPUSimilaritySearch({dataset, queries: dataset, ...search}).addToGraph(graph);
  else {
    const index = new GPUIVFFlatIndex({
      dataset,
      listCount: 2,
      centroids: storage.column('centroids', 'float32', 4).import(buildGraph),
      labels: assignments.import(buildGraph),
      listCounts: storage.column('listCounts', 'uint32', 2).import(buildGraph),
      listOffsets: storage.column('listOffsets', 'uint32', 3).import(buildGraph),
      listSourceIds: storage.column('listSourceIds', 'uint32', length).import(buildGraph),
      listRowIndices: storage.column('listRows', 'uint32', length).import(buildGraph),
      maxIterations: 4
    });
    index.addBuildToGraph(buildGraph);
    const retained = importGPUIVFFlatIndex(graph, index);
    retained.addSearchToGraph(graph, {
      ...search,
      queries: retained.dataset,
      probeCount,
      fallback: 'none'
    });
  }
  const statistics = storage.column('statistics', 'uint32', 6);
  const keys = storage.column('keys', 'uint32', 16);
  const rows = storage.column('rows', 'uint32', 16);
  const dictionary = new GPUHashIndex({
    keys: probeCount ? sourceRowIds : identifiers.import(buildGraph),
    tableKeys: keys.import(buildGraph),
    tableValues: rows.import(buildGraph),
    statistics: statistics.import(buildGraph)
  });
  buildGraph.add(dictionary);
  const index = {
    tableKeys: keys.import(graph),
    tableValues: rows.import(graph),
    maxProbeCount: dictionary.maxProbeCount
  };
  const dense = storage.column('dense', 'uint32', slots).import(graph);
  graph.add(
    new GPUHashIndexQuery({
      index,
      keys: search.outputIds,
      values: dense,
      found: storage.column('found', 'uint32', slots).import(graph),
      probes: storage.column('probes', 'uint32', slots).import(graph),
      statistics: storage.column('lookup', 'uint32', 4).import(graph)
    })
  );
  const capacity = length * DEGREE;
  const sources = storage.column(
    'sources',
    'uint32',
    capacity,
    Array.from({length: capacity}, (_, index) => Math.floor(index / DEGREE))
  );
  const targets = storage.column('targets', 'uint32', capacity);
  graph.add({
    id: 'directed-edges',
    command: 'dispatch',
    workgroups: [1, 1, 1],
    bindings: [
      {name: 'dense', buffer: dense, usage: 'storage-read'},
      {name: 'counts', buffer: search.resultCounts, usage: 'storage-read'},
      {name: 'edges', buffer: targets.import(graph), usage: 'storage-write'}
    ],
    source: `
 @group(0) @binding(0) var<storage,read> dense:array<u32>;
 @group(0) @binding(1) var<storage,read> counts:array<u32>;
 @group(0) @binding(2) var<storage,read_write> edges:array<u32>;
 @compute @workgroup_size(${length})
 fn main(@builtin(local_invocation_index) vertex:u32) {
 const degree=${DEGREE}u;
 let base=vertex*degree;
 var written=0u;
 for(var slot=0u;slot<counts[vertex] && written<degree;slot++){
   let neighbor=dense[vertex*(degree+1u)+slot];
   if(neighbor!=vertex && neighbor<${length}u){
     edges[base+written]=neighbor;
     written++;
   }
 }
 for(var slot=written;slot<degree;slot++){edges[base+slot]=0xffffffffu;}
 }`
  });
  return {
    initialize: storage.own(buildGraph.compile()),
    compiled: storage.own(graph.compile()),
    assignments,
    filter,
    statistics,
    targets,
    sources,
    identifiers
  };
}

/** Keep topology, ranking and the convergence decision separately replayable. */
function makeRanking(storage: Storage, search: ReturnType<typeof makeSearch>) {
  const length = IDENTIFIERS.length;
  const graph = new GPUGraphAlgorithmsData({
    vertexCount: length,
    sourceVertices: search.sources.vector,
    targetVertices: search.targets.vector,
    directed: true
  });
  const forward = storage.adjacency('forward');
  const reverse = storage.adjacency('reverse');
  const invalid = storage.column('invalid', 'uint32', 1);
  const topology = new GPUGraphAlgorithmsTopology({
    graph,
    forward: forward.views,
    reverse: reverse.views,
    invalidEdgeCount: invalid.vector
  });
  const build = storage.own(new GPUCommandGraph(storage.device));
  topology.addToGraph(build);
  const rank = storage.own(new GPUCommandGraph(storage.device));
  const scores = storage.column('rank', 'float32', length);
  const residual = storage.column('residual', 'float32', 1);
  new GPUGraphAlgorithmsPageRank({
    topology,
    output: scores.vector,
    residual: residual.vector,
    iterations: ITERATIONS
  }).addToGraph(rank);
  const check = storage.own(new GPUCommandGraph(storage.device));
  const tolerance = storage.column('tolerance', 'float32', 1);
  const converged = storage.column('converged', 'uint32', 1);
  check.add({
    id: 'check-convergence',
    command: 'dispatch',
    workgroups: [1, 1, 1],
    bindings: [
      {name: 'residual', buffer: residual.import(check), usage: 'storage-read'},
      {name: 'tolerance', buffer: tolerance.import(check), usage: 'storage-read'},
      {name: 'converged', buffer: converged.import(check), usage: 'storage-write'}
    ],
    source: `
 @group(0) @binding(0) var<storage,read> residual:f32;
 @group(0) @binding(1) var<storage,read> tolerance:f32;
 @group(0) @binding(2) var<storage,read_write> converged:u32;
 @compute @workgroup_size(1) fn main(){converged=select(0u,1u,residual<=tolerance);}`
  });
  return {
    build: storage.own(build.compile()),
    rank: storage.own(rank.compile()),
    check: storage.own(check.compile()),
    scores,
    residual,
    invalid,
    tolerance,
    converged,
    forward,
    reverse
  };
}

/** Compute exact neighbors independently in source coordinates and break ties by application ID. */
function neighbors(mask: number[], lists?: number[]) {
  return COORDINATES.map((value, row) =>
    row === IDENTIFIERS.length - 1
      ? []
      : COORDINATES.map((other, index) => ({index, distance: (value - other) ** 2}))
          .filter(
            ({index}) =>
              index !== row &&
              mask[index] &&
              index < IDENTIFIERS.length - 1 &&
              (!lists || lists[index] === lists[row])
          )
          .sort(
            (left, right) =>
              left.distance - right.distance || IDENTIFIERS[left.index] - IDENTIFIERS[right.index]
          )
          .slice(0, DEGREE)
          .map(item => item.index)
  );
}

/** Scatter contributions directly from edge lists, including uniform dangling mass. */
function referenceRank(edges: number[][]) {
  let scores = edges.map(() => 1 / edges.length);
  let residual = 0;
  for (let iteration = 0; iteration < ITERATIONS; iteration++) {
    const next = edges.map(() => 0.15 / edges.length);
    edges.forEach((targets, row) => {
      const destinations = targets.length ? targets : edges.map((_, index) => index);
      for (const target of destinations) next[target] += (0.85 * scores[row]) / destinations.length;
    });
    residual = scores.reduce((sum, value, index) => sum + Math.abs(value - next[index]), 0);
    scores = next;
  }
  return {scores, residual};
}

/** Read packed results only after all producers and consumers have been submitted. */
async function read(column: {buffer: Buffer}, floating = false) {
  const bytes = await column.buffer.readAsync();
  return Array.from(
    floating
      ? new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4)
      : new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4)
  );
}

/** Verify both CSR directions without assuming atomic insertion order. */
async function verifyAdjacency(
  adjacency: ReturnType<Storage['adjacency']>,
  edges: number[][],
  reverse: boolean
) {
  const offsets = await read(adjacency.offsets);
  const vertices = await read(adjacency.neighbors);
  const edgeIds = await read(adjacency.edgeIds);
  const expected = edges.map(() => [] as string[]);
  edges.forEach((targets, source) =>
    targets.forEach((target, slot) =>
      expected[reverse ? target : source].push(
        [reverse ? source : target, source * DEGREE + slot].join('/')
      )
    )
  );
  expect(offsets[0]).toBe(0);
  for (const [row, items] of expected.entries()) {
    expect(offsets[row + 1] - offsets[row]).toBe(items.length);
    expect(
      vertices
        .slice(offsets[row], offsets[row + 1])
        .map((vertex, index) => [vertex, edgeIds[offsets[row] + index]].join('/'))
        .sort()
    ).toEqual(items.sort());
  }
  expect(await read(adjacency.count)).toEqual([edges.flat().length]);
  expect(await read(adjacency.overflow)).toEqual([0]);
}

/** Submit a selected suffix of the workflow without reading intermediate state. */
async function submit(device: Device, stages: ReturnType<GPUCommandGraph['compile']>[]) {
  const {counts} = await captureGraphWork(device, () => {
    const encoder = device.createCommandEncoder();
    try {
      for (const stage of stages) stage.encode(encoder, {parameters: undefined});
      device.submit(encoder.finish());
    } finally {
      encoder.destroy();
    }
  });
  expect(counts).toMatchObject({
    commandCompilations: 0,
    submissions: 1,
    bufferAllocations: 0,
    textureAllocations: 0
  });
  return counts;
}

for (const probes of [0, 2, 1]) {
  test('directed neighbor PageRank with ' +
    (probes ? 'IVF probes ' + probes : 'exact search'), async ({skip}) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const storage = new Storage(device);
    try {
      const search = makeSearch(storage, probes);
      const ranking = makeRanking(storage, search);
      const all = IDENTIFIERS.map(() => 1);
      const masks = [all, [1, 0, 1, 0, 1, 0, 0, 0], all.map(() => 0), all];
      let coldDispatches = 0;
      for (const [iteration, mask] of masks.entries()) {
        search.filter.buffer.write(Uint32Array.from(mask));
        ranking.tolerance.buffer.write(Float32Array.of(0.00001));
        const work = await submit(device, [
          ...(iteration === 0 ? [search.initialize] : []),
          search.compiled,
          ranking.build,
          ranking.rank,
          ranking.check
        ]);
        if (iteration === 0) coldDispatches = work.dispatches;
        // Compare identical unrestricted inputs on first and last submission.
        else if (mask === all) expect(work.dispatches).toBeLessThan(coldDispatches);
        expect((await read(search.statistics)).slice(0, 4)).toEqual([IDENTIFIERS.length, 0, 0, 0]);
        const mapped = await read(search.identifiers);
        expect(mapped).toEqual(IDENTIFIERS);
        const targets = await read(search.targets);
        const edges = IDENTIFIERS.map((_, row) =>
          targets.slice(row * DEGREE, (row + 1) * DEGREE).filter(target => target !== EMPTY)
        );
        const exact = neighbors(mask);
        // The dataset is also the query set, so each row probes its own closest list.
        const lists =
          probes === 1 && search.assignments ? await read(search.assignments) : undefined;
        expect(edges).toEqual(lists ? neighbors(mask, lists) : exact);
        for (const [row, list] of edges.entries()) {
          expect(new Set(list).size).toBe(list.length);
          for (const vertex of list) {
            expect(vertex).not.toBe(row);
            expect(mask[vertex]).toBe(1);
            expect(vertex).toBeLessThan(IDENTIFIERS.length - 1);
          }
        }
        expect(edges.at(-1)).toEqual([]);
        expect(await read(ranking.invalid)).toEqual([targets.length - edges.flat().length]);
        await verifyAdjacency(ranking.forward, edges, false);
        await verifyAdjacency(ranking.reverse, edges, true);
        const expected = referenceRank(edges);
        const scores = await read(ranking.scores, true);
        expect(scores.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 5);
        scores.forEach((value, row) => expect(value).toBeCloseTo(expected.scores[row], 5));
        const [residual] = await read(ranking.residual, true);
        expect(residual).toBeCloseTo(expected.residual, 5);
        expect(await read(ranking.converged)).toEqual([Number(expected.residual <= 0.00001)]);
        if (mask === all) {
          const matches = edges.reduce(
            (sum, list, row) => sum + list.filter(vertex => exact[row].includes(vertex)).length,
            0
          );
          const reference = referenceRank(exact);
          const error = scores.reduce(
            (sum, value, row) => sum + Math.abs(value - reference.scores[row]),
            0
          );
          expect(matches).toBe(probes === 1 ? 13 : 14);
          if (probes === 1) expect(error).toBeGreaterThan(0.4);
          else expect(error).toBeLessThan(0.00001);
          console.info('Neighbor accuracy', {
            probes,
            recall: matches / exact.flat().length,
            rankL1: error
          });
        }
        ranking.tolerance.buffer.write(Float32Array.of(1));
        expect((await submit(device, [ranking.check])).dispatches).toBe(1);
        expect(await read(ranking.converged)).toEqual([1]);
        expect(await read(ranking.scores, true)).toEqual(scores);
      }
    } finally {
      storage.destroy();
    }
  }, 60000);
}
