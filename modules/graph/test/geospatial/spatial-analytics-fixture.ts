// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import * as arrow from 'apache-arrow';
import {Buffer, Texture, type Device, type CommandEncoder} from '@luma.gl/core/api';
import {Model} from '@luma.gl/engine/api';
import {
  GPUCommandGraph,
  GPUData,
  GPURecordBatch,
  GPUTable,
  DrawCommandBuffer
} from '@luma.gl/graph/api';
import {GPUProjection, compileProjectionPlan} from '@luma.gl/graph/gpu-project';
import {GPUPointSpatialFilter} from '@luma.gl/graph/gpu-geospatial';
import {GPUCompaction, GPUGather, GPUMask} from '@luma.gl/graph/gpu-primitives';
import {
  GPUDataFrame,
  column,
  literal,
  type GPUDataFrameQueryParameters
} from '@luma.gl/graph/gpu-dataframe';
import locations from './zone-locations.csv?raw';

/** Public-domain IANA tzdb 2026f zone.tab coordinates, converted to decimal degrees. */
const records = locations
  .trim()
  .split('\n')
  .slice(1)
  .map(line => line.split(','));
/** Dense dictionary keyed by the first component of each IANA name. */
export const regions = Array.from(new Set(records.map(([name]) => name.split('/')[0])));
/** Build three uneven Arrow batches in source order. */
export function makeBatches(replaceMiddle = false, repetitions = 1) {
  return [records.slice(0, 97), records.slice(97, 274), records.slice(274)].map((rows, index) =>
    makeBatch(
      Array.from({length: rows.length * repetitions}, (_, row): LocationRow => {
        const [name, longitude, latitude] = rows[row % rows.length];
        return [
          replaceMiddle && index === 1 ? -Number(longitude) : Number(longitude),
          Number(latitude),
          regions.indexOf(name.split('/')[0]),
          [0, 97, 274][index] * repetitions + row + 1000
        ];
      })
    )
  );
}
/** Longitude, latitude, region key and stable application ID. */
type LocationRow = [number | null, number, number, number];
/** Construct a nullable coordinate column and fixed-width categorical metadata. */
export function makeBatch(rows: LocationRow[]) {
  return arrow.tableFromArrays({
    longitude: rows.map(row => row[0]),
    latitude: Float32Array.from(rows, row => row[1]),
    region: Uint32Array.from(rows, row => row[2]),
    id: Uint32Array.from(rows, row => row[3])
  }).batches[0];
}

/** Outer rectangle and inner hole in longitude and latitude. */
export type Polygon = readonly [number, number, number, number, number, number, number, number];
/** Baseline viewport. */
export const initial: Polygon = [-140, -60, 140, 75, -25, -10, 25, 10];
/** Changed viewport for replay. */
export const edited: Polygon = [-100, -45, 120, 60, -20, -20, 20, 20];
/** Project the eight ring vertices using the same linear scale as the source. */
function vertices(polygon: Polygon) {
  const result: number[] = [];
  for (const index of [0, 4]) {
    const [left, bottom, right, top] = polygon.slice(index, index + 4);
    result.push(left, bottom, right, bottom, right, top, left, top);
  }
  return Float32Array.from(result, value => value / 256);
}

/** One fixed-layout source batch. */
type Batch = ReturnType<typeof makeBatch>;

/** Allocate one caller-owned storage buffer with a lifetime matching its batch. */
function allocate(device: Device, owned: {destroy(): void}[], bytes: number) {
  const buffer = device.createBuffer({
    byteLength: bytes,
    usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST | Buffer.VERTEX
  });
  owned.push(buffer);
  return buffer;
}

/** Interleave coordinates explicitly and expand Arrow nulls into row flags. */
function uploadBatch(
  input: Batch,
  length: number,
  coordinates: Buffer,
  valid: Buffer,
  identifiers: Buffer,
  categories: Buffer
) {
  if (input.numRows !== length) throw new Error('Replace a batch with the same row layout');
  const longitude = input.getChild('longitude')!;
  const latitude = input.getChild('latitude')!;
  const positions = new Float32Array(length * 2);
  const validity = new Uint32Array(length);
  for (let index = 0; index < length; index++) {
    const horizontal = longitude.get(index);
    const vertical = latitude.get(index);
    validity[index] = Number(
      horizontal !== null &&
        vertical !== null &&
        Math.abs(horizontal) <= 180 &&
        Math.abs(vertical) <= 90
    );
    positions[index * 2] = Number(horizontal);
    positions[index * 2 + 1] = Number(vertical);
  }
  coordinates.write(positions);
  valid.write(validity);
  identifiers.write(input.getChild('id')!.toArray());
  categories.write(input.getChild('region')!.toArray());
}

/** Packed coordinates, validity words or scalar bounds. */
type Format = 'uint32' | 'float32' | 'float32x2';
/** Import storage without transferring ownership. */
function view<T extends Format>(graph: GPUCommandGraph, id: string, buffer: Buffer, format: T) {
  return graph.importGPUData(
    id,
    new GPUData({
      buffer,
      format,
      length: buffer.byteLength / (format === 'float32x2' ? 8 : 4),
      bufferOwnership: 'borrow'
    })
  );
}

/** Share physical mask and region storage with the DataFrame stage. */
function borrowed(buffer: Buffer, length: number) {
  return new GPUData({buffer, bufferOwnership: 'borrow', length, format: 'uint32'});
}
/** Dense region key and projected visibility flag. */
type Schema = {region: 'uint32'; visible: 'uint32'};

/** Compile independent projection and selection stages for one retained batch. */
function createBatch(device: Device, batch: Batch, plan: ReturnType<typeof compileProjectionPlan>) {
  const length = batch.numRows;
  const owned: {destroy(): void}[] = [];
  try {
    const coordinates = allocate(device, owned, length * 8);
    const valid = allocate(device, owned, length * 4);
    const identifiers = allocate(device, owned, length * 4);
    const categories = allocate(device, owned, length * 4);
    const projected = allocate(device, owned, length * 8);
    const accepted = allocate(device, owned, length * 4);
    const rows = allocate(device, owned, length * 4);
    const selected = allocate(device, owned, length * 4);
    const labels = allocate(device, owned, length * 4);
    const visible = allocate(device, owned, length * 4);
    const points = allocate(device, owned, 64);
    const offsets = allocate(device, owned, 12);
    const bounds = allocate(device, owned, 16);
    const overflow = allocate(device, owned, 4);
    rows.write(Uint32Array.from({length}, (_, index) => index));
    offsets.write(Uint32Array.of(0, 4, 8));
    const commands = new DrawCommandBuffer(device, {
      type: 'draw',
      commands: [{vertexCount: 1, instanceCount: 0}]
    });
    owned.push(commands);
    const projectionGraph = new GPUCommandGraph(device);
    owned.push(projectionGraph);
    const projection = new GPUProjection({
      plan,
      positions: view(projectionGraph, 'coordinates', coordinates, 'float32x2'),
      output: view(projectionGraph, 'projected', projected, 'float32x2'),
      validity: view(projectionGraph, 'accepted', accepted, 'uint32')
    });
    owned.push(projection);
    projection.addToGraph(projectionGraph);
    const project = projectionGraph.compile();
    owned.push(project);
    const graph = new GPUCommandGraph(device);
    owned.push(graph);
    const inside = graph.createDataView(
      graph.createTransientBuffer({id: 'inside', byteLength: length * 4, usage: Buffer.STORAGE}),
      {format: 'uint32', length}
    );
    graph.add(
      new GPUPointSpatialFilter({
        positions: view(graph, 'positions', projected, 'float32x2'),
        kind: 'polygon',
        query: view(graph, 'bounds', bounds, 'float32'),
        polygon: {
          positions: view(graph, 'polygon', points, 'float32x2'),
          ringOffsets: view(graph, 'rings', offsets, 'uint32')
        },
        outputMask: inside,
        overflow: view(graph, 'overflow', overflow, 'uint32')
      })
    );
    const mask = view(graph, 'visible', visible, 'uint32');
    graph.add(
      new GPUMask({
        inputs: [
          inside,
          view(graph, 'valid', valid, 'uint32'),
          view(graph, 'projected-valid', accepted, 'uint32')
        ],
        output: mask
      })
    );
    const count = graph.importGPUData('count', commands.getInstanceCountData(0));
    const indices = view(graph, 'selected', selected, 'uint32');
    graph.add(
      new GPUCompaction({
        input: view(graph, 'rows', rows, 'uint32'),
        flags: mask,
        output: indices,
        count
      })
    );
    graph.add(
      new GPUGather({
        source: view(graph, 'ids', identifiers, 'uint32'),
        indices,
        count,
        output: view(graph, 'labels', labels, 'uint32')
      })
    );
    const filter = graph.compile();
    owned.push(filter);

    const frame = new GPUDataFrame<Schema>({
      ownership: 'owned',
      dictionaries: {region: {values: regions, ordered: false}},
      table: new GPUTable<Schema>({
        batches: [
          new GPURecordBatch<Schema>({
            gpuData: {region: borrowed(categories, length), visible: borrowed(visible, length)}
          })
        ]
      })
    });
    owned.push(frame);
    const frameGraph = new GPUCommandGraph<GPUDataFrameQueryParameters>(device);
    owned.push(frameGraph);
    const groups = frame
      .query()
      .filter(column('visible').greaterThan(literal(0)))
      .groupBy('region')
      .aggregate({total: 'count'})
      .compile(frameGraph);
    owned.push(groups);
    return {
      length,
      /** Pack one Arrow batch when its identity changes. */
      upload(input: Batch) {
        uploadBatch(input, length, coordinates, valid, identifiers, categories);
      },
      labels,
      selected,
      visible,
      commands,
      projected,
      overflow,
      totals: groups.table.gpuVectors['total'].data[0],
      /** Refresh coordinates and projection validity for a replaced source. */
      project(encoder: CommandEncoder) {
        project.encode(encoder, {parameters: undefined});
      },
      /** Intersect validity and polygon masks before compaction and regional aggregation. */
      select(encoder: CommandEncoder, polygon: Polygon) {
        points.write(vertices(polygon));
        bounds.write(Float32Array.from(polygon.slice(0, 4), value => value / 256));
        filter.encode(encoder, {parameters: undefined});
        groups.encode(encoder, {});
      },
      /** Release owned resources after the last submission. */
      destroy() {
        for (const item of owned.splice(0).reverse()) item.destroy();
      }
    };
  } catch (error) {
    for (const item of owned.reverse()) item.destroy();
    throw error;
  }
}

/** Own an offscreen framebuffer independently of the analytics stages. */
export function createMapTarget(device: Device, width: number) {
  const texture = device.createTexture({
    width,
    height: width,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const dimensions = device.createBuffer({
    data: Float32Array.of(width, width),
    usage: Buffer.UNIFORM
  });
  const framebuffer = device.createFramebuffer({
    width,
    height: width,
    colorAttachments: [texture],
    depthStencilAttachment: null
  });
  return {
    texture,
    dimensions,
    framebuffer,
    /** Release owned resources after the last submission. */
    destroy() {
      dimensions.destroy();
      framebuffer.destroy();
      texture.destroy();
    }
  };
}

/** Rebuild the reduction only when its input allocations change. */
function createMerge(device: Device, batches: ReturnType<typeof createBatch>[], totals: Buffer) {
  const mergeGraph = new GPUCommandGraph(device, {id: 'spatial-merge'});
  try {
    const output = mergeGraph.importBuffer(
      {id: 'total', byteLength: totals.byteLength, usage: totals.usage},
      totals
    );
    const capacity = device.limits.maxStorageBuffersPerShaderStage - 1;
    for (let start = 0; start < batches.length; start += capacity) {
      const inputs = batches
        .slice(start, start + capacity)
        .map((batch, index) => mergeGraph.importGPUData('batch' + (start + index), batch.totals));
      mergeGraph.add({
        id: 'sum-region-counts-' + start,
        command: 'dispatch',
        workgroups: [1, 1, 1],
        bindings: [
          ...inputs.map((buffer, index) => ({
            name: 'batch' + index,
            buffer,
            usage: 'storage-read' as const
          })),
          {name: 'total', buffer: output, usage: start ? 'storage-read-write' : 'storage-write'}
        ],
        source:
          inputs
            .map(
              (_, index) =>
                '@group(0) @binding(' + index + ') var<storage,read> batch' + index + ':array<u32>;'
            )
            .join('\n') +
          '@group(0) @binding(' +
          inputs.length +
          ') var<storage,read_write> total:array<u32>;' +
          '@compute @workgroup_size(' +
          regions.length +
          ') fn main(@builtin(local_invocation_index) row:u32){total[row]' +
          (start ? '+=' : '=') +
          inputs.map((_, index) => 'batch' + index + '[row]').join('+') +
          ';}'
      });
    }
    const merge = mergeGraph.compile();

    return {
      /** Each pass owns a disjoint set of inputs. The first resets totals. */
      encode(encoder: CommandEncoder) {
        merge.encode(encoder, {parameters: undefined});
      },
      /** Release the old reduction before retiring its inputs. */
      destroy() {
        merge.destroy();
        mergeGraph.destroy();
      }
    };
  } catch (error) {
    mergeGraph.destroy();
    throw error;
  }
}

/** Retain projected points and partial counts across source, polygon and target changes. */
export function createSpatialAnalytics(device: Device, input: Batch[]) {
  // Equirectangular projection with a power-of-two scale for reproducible boundary fixtures.
  const plan = compileProjectionPlan({
    bounds: [-256, -128, 256, 128],
    degree: 1,
    tolerance: 1e-5,
    projection: ([longitude, latitude]) => [longitude / 256, latitude / 256]
  });
  if (!input.length || input.some(batch => !batch.numRows))
    throw new Error('Expected nonempty batches');
  const batches: ReturnType<typeof createBatch>[] = [];
  const totals = device.createBuffer({
    byteLength: regions.length * 4,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  let merge: ReturnType<typeof createMerge>;
  try {
    for (const source of input) batches.push(createBatch(device, source, plan));
    merge = createMerge(device, batches, totals);
  } catch (error) {
    for (const batch of batches) batch.destroy();
    totals.destroy();
    throw error;
  }
  let mergeDirty = true;
  let model: Model;
  try {
    model = new Model(device, {
      topology: 'point-list',
      vertexCount: 1,
      colorAttachmentFormats: ['rgba8unorm'],
      source: `
 @group(0) @binding(0) var<storage,read> positions:array<vec2f>;
 @group(0) @binding(1) var<storage,read> indices:array<u32>;
 @group(0) @binding(2) var<uniform> dimensions:vec2f;
 @vertex fn vertexMain(@builtin(instance_index) index:u32)->@builtin(position) vec4f{
 // Center the point in the actual target pixel, including after a resize.
 let uv = positions[indices[index]]*vec2f(0.5,-1.)+0.5;
 let center = (floor(uv*dimensions)+0.5)/dimensions;
 return vec4f(center*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.);
 }
 @fragment fn fragmentMain()->@location(0) vec4f{return vec4f(1.,0.,0.,1.);}`
    });
  } catch (error) {
    merge.destroy();
    totals.destroy();
    for (const batch of batches) batch.destroy();
    throw error;
  }
  let previous: (Batch | undefined)[] = [];
  let lastPolygon: readonly number[] = [];
  return {
    batches,
    totals,
    /** Stage new storage and the reduction before retiring any usable batch. */
    resize(sources: Batch[]) {
      if (!sources.length || sources.some(source => !source.numRows))
        throw new Error('Expected nonempty batches');
      if (
        sources.length === batches.length &&
        sources.every((source, index) => source.numRows === batches[index].length)
      )
        return;
      const next: typeof batches = [];
      let replacement: typeof merge;
      try {
        for (const [index, source] of sources.entries()) {
          const existing = batches[index];
          next.push(
            existing?.length === source.numRows ? existing : createBatch(device, source, plan)
          );
        }
        replacement = createMerge(device, next, totals);
      } catch (error) {
        next.forEach((batch, index) => {
          if (batch !== batches[index]) batch.destroy();
        });
        throw error;
      }
      merge.destroy();
      merge = replacement;
      mergeDirty = true;
      batches.forEach((batch, index) => {
        if (batch !== next[index]) batch.destroy();
      });
      previous = next.map((batch, index) =>
        batch === batches[index] ? previous[index] : undefined
      );
      batches.splice(0, batches.length, ...next);
    },
    /** Commit source identities and polygon coordinates only after submission. */
    run(
      sources: Batch[],
      polygon: Polygon,
      target: ReturnType<typeof createMapTarget>,
      recompute = false
    ) {
      if (
        sources.length !== batches.length ||
        sources.some((source, index) => source.numRows !== batches[index].length)
      )
        throw new Error('Expected stable batch layout');
      const changed = polygon.some((value, index) => value !== lastPolygon[index]);
      const encoder = device.createCommandEncoder();
      const projected: number[] = [];
      const selected: number[] = [];
      try {
        batches.forEach((batch, index) => {
          const dirty = sources[index] !== previous[index];
          if (dirty) batch.upload(sources[index]);
          if (dirty || recompute) {
            batch.project(encoder);
            projected.push(index);
          }
          if (changed || dirty || recompute) {
            batch.select(encoder, polygon);
            selected.push(index);
          }
        });
        if (mergeDirty || selected.length) merge.encode(encoder);
        const pass = encoder.beginRenderPass({
          framebuffer: target.framebuffer,
          clearColor: [0, 0, 0, 1]
        });
        pass.setPipeline(model.pipeline);
        for (const batch of batches) {
          pass.setBindings({
            positions: batch.projected,
            indices: batch.selected,
            dimensions: target.dimensions
          });
          batch.commands.draw(pass, 0);
        }
        pass.end();
        device.submit(encoder.finish());
        mergeDirty = false;
        previous = [...sources];
        lastPolygon = [...polygon];
        return {projected, selected};
      } catch (error) {
        previous = [];
        throw error;
      } finally {
        encoder.destroy();
      }
    },
    /** Release owned resources after the last submission. */
    destroy() {
      model.destroy();
      merge.destroy();
      totals.destroy();
      for (const batch of batches) batch.destroy();
    }
  };
}
