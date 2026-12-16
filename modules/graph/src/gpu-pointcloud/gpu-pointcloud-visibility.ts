// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert, Buffer} from '@luma.gl/core/api';
import type {GPUCommandGraph, GPUGraphDataView} from '../api/graph/commands/gpu-command-graph';
import {
  gpuCommandGraphContribution,
  type GPUCommandGraphContribution
} from '../api/graph/commands/gpu-command-node';
import {
  getBoundedDispatchLayout,
  getBoundedInvocationIndexSource
} from '../api/graph/commands/gpu-dispatch-utils';
import {
  createTransientView,
  getViewElementOffset,
  validatePackedView
} from '../api/graph/utils/graph-data-view-utils';
import {createChunkNode, validateChunkViews} from '../api/graph/utils/gpu-chunk-utils';
import {getSpatialOperationNodes} from '../utils/gpu-spatial-operation';

/** Project packed source positions into a top-left-origin WebGPU viewport. */
export type GPUPointCloudVisibilityProps = {
  /** Unique contribution name. */
  id: string;
  /** Packed world coordinates. */
  positions: GPUGraphDataView<'float32x3'>;
  /** Optional list of source rows to draw, for example an octree detail prefix. */
  pointIndices?: GPUGraphDataView<'uint32'>;
  /** Sixteen column-major floats, updated in place as the camera moves. */
  viewProjectionMatrix: GPUGraphDataView<'float32'>;
  /** Physical width and height in pixels. */
  viewport: readonly [number, number];
  /** Disk radius in pixels. Zero selects the containing pixel. */
  pointRadius?: number;
  /** Force the portable path even on devices with packed atomics. */
  strategy?: 'auto' | 'portable';
  /** Optional eight-byte-aligned destination with two uint32 words per result. */
  winners?: GPUGraphDataView<'uint32'>;
};

/** Query a single pixel without allocating a viewport-sized map. */
export type GPUPointCloudPickProps = GPUPointCloudVisibilityProps & {
  /** Two unsigned words containing the viewport-relative pixel coordinates. */
  pixel: GPUGraphDataView<'uint32'>;
};

/** Row-major pairs of source index and float32 depth bits. Both words are 0xffffffff on a miss. */
export type GPUPointCloudVisibilityResult = {
  /** Borrowed graph view with one pair for a pick or one per viewport pixel. */
  readonly winners: GPUGraphDataView<'uint32'>;
  /** Implementation selected when adding this contribution. */
  readonly strategy: 'packed' | 'portable';
};

/** Read one submitted winner pair from a COPY_SRC buffer. The byte offset includes the view offset. */
export async function readPointCloudPick(
  buffer: Buffer,
  byteOffset = 0
): Promise<{index: number; depth: number} | null> {
  // Each winner occupies an aligned pair of words.
  assert(
    Number.isSafeInteger(byteOffset) &&
      byteOffset >= 0 &&
      byteOffset % 8 === 0 &&
      byteOffset + 8 <= buffer.byteLength
  );
  const bytes = await buffer.readAsync(byteOffset, 8);
  const data = new DataView(bytes.buffer, bytes.byteOffset, 8);
  const index = data.getUint32(0, true);
  return index === 0xffffffff ? null : {index, depth: data.getFloat32(4, true)};
}

/** Select the nearest point at one pixel, breaking depth ties by lowest source index. */
export const gpuPointCloudPick = {
  [gpuCommandGraphContribution]<Parameters>(
    graph: GPUCommandGraph<Parameters>,
    props: GPUPointCloudPickProps
  ) {
    return addVisibility(graph, props, props.pixel);
  }
};

/** Compute the nearest source row and depth at every pixel. */
export const gpuPointCloudVisibility = {
  [gpuCommandGraphContribution]<Parameters>(
    graph: GPUCommandGraph<Parameters>,
    props: GPUPointCloudVisibilityProps
  ) {
    return addVisibility(graph, props);
  }
};

/** Schedule initialization and reduction without submitting or reading back any data. */
function addVisibility<Parameters>(
  graph: GPUCommandGraph<Parameters>,
  props: GPUPointCloudVisibilityProps,
  pixel?: GPUGraphDataView<'uint32'>
): GPUCommandGraphContribution<GPUPointCloudVisibilityResult> {
  const {id, positions, pointIndices, viewProjectionMatrix, viewport, pointRadius = 0} = props;
  const [width, height] = viewport;
  // Pixel addressing, disk bounds and float32 pixel centers must remain representable.
  assert(viewport.every(size => Number.isSafeInteger(size) && size > 0 && size <= 0x800000));
  assert(Number.isFinite(pointRadius) && pointRadius >= 0 && pointRadius <= 0x800000);
  const count = pixel ? 1 : width * height;
  assert(count * 8 <= graph.device.limits.maxStorageBufferBindingSize);
  validatePackedView(positions, ['float32x3'], id);
  validatePackedView(viewProjectionMatrix, ['float32'], id);
  assert(viewProjectionMatrix.length === 16);
  if (pointIndices) validatePackedView(pointIndices, ['uint32'], id);
  if (pixel) {
    validatePackedView(pixel, ['uint32'], id);
    assert(pixel.length === 2);
  }
  const winners =
    props.winners ??
    createTransientView(
      graph,
      id + '-winners',
      'uint32',
      count * 2,
      Buffer.STORAGE | Buffer.COPY_SRC
    );
  validatePackedView(winners, ['uint32'], id);
  assert(winners.length === count * 2 && winners.byteOffset % 8 === 0);
  const inputs = {
    positions,
    viewProjectionMatrix,
    ...(pointIndices && {pointIndices}),
    ...(pixel && {pixel})
  };
  validateChunkViews(graph, Object.values(inputs), [winners]);
  const packed = props.strategy !== 'portable' && graph.device.features.has('atomic-vec2u-min-max');
  const length = pointIndices?.length ?? positions.length;
  const reduce = pixel && !packed && length > 0 && positions.length > 0;
  if (!reduce) {
    graph.add(
      getSpatialOperationNodes(graph, {
        id: id + '-clear',
        length: winners.length,
        inputs: {},
        outputs: {winners},
        body: 'writeWinners(index, 0xffffffffu);'
      })
    );
  }
  if (length && positions.length) {
    const dispatch = getBoundedDispatchLayout(
      id,
      length,
      256,
      graph.device.limits.maxComputeWorkgroupsPerDimension
    );
    const offset = getViewElementOffset(winners) / 2;
    const source = getProjectionSource(props, inputs, pixel);
    if (reduce) {
      // One candidate per workgroup, followed by a single strided reduction.
      const groups = Math.ceil(length / 256);
      const partial = createTransientView(graph, id + '-partial', 'uint32', groups * 2);
      graph.add(
        createChunkNode(graph, {
          id: id + '-candidates',
          inputs,
          outputs: {partial},
          dispatch,
          source:
            source +
            getReductionSource(
              Object.keys(inputs).length,
              'partial',
              `
  ${getBoundedInvocationIndexSource(dispatch, 256)}
  if (workgroupIndex >= ${groups}u) { return; }
  if (index < ${length}u) { best = candidate(index); }`,
              'workgroupIndex'
            )
        })
      );
      graph.add(
        createChunkNode(graph, {
          id: id + '-resolve',
          inputs: {partial},
          outputs: {winners},
          dispatch: {x: 1, y: 1, z: 1},
          source:
            '@group(0) @binding(0) var<storage, read> partial: array<vec2u>;\n' +
            getReductionSource(
              1,
              'winners',
              `
  for (var index = localInvocationIndex; index < ${groups}u; index += 256u) {
    best = nearer(best, partial[index]);
  }`,
              `${offset}u`
            )
        })
      );
    } else {
      // Separate portable passes settle depth before competing for the lowest tied row.
      for (const pass of packed ? ['packed'] : ['depth', 'index']) {
        const update =
          pass === 'packed'
            ? 'atomicStoreMin(&winners[address], hit);'
            : pass === 'depth'
              ? 'atomicMin(&winners[2u * address + 1u], hit.y);'
              : 'if (atomicLoad(&winners[2u * address + 1u]) == hit.y) { atomicMin(&winners[2u * address], hit.x); }';
        graph.add(
          createChunkNode(graph, {
            id: id + '-' + pass,
            inputs,
            outputs: {winners},
            dispatch,
            source: `${packed ? 'enable atomic_vec2u_min_max;' : ''}
${source}
@group(0) @binding(${Object.keys(inputs).length}) var<storage, read_write> winners: array<atomic<${packed ? 'vec2u' : 'u32'}>>;
fn record(destination: u32, hit: vec2u) {
  let address = ${offset}u + destination;
  ${update}
}
@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  ${getBoundedInvocationIndexSource(dispatch, 256)}
  if (index >= ${length}u) { return; }
  ${pixel ? 'let hit = candidate(index); if (hit.x != 0xffffffffu) { record(0u, hit); }' : 'scatter(index);'}
}`
          })
        );
      }
    }
  }
  return {result: {winners, strategy: packed ? 'packed' : 'portable'}, destroy() {}};
}

/** Generate identical projection, clip and footprint math for scatter and single-pixel queries. */
function getProjectionSource(
  props: GPUPointCloudVisibilityProps,
  inputs: Record<string, GPUGraphDataView>,
  pixel?: GPUGraphDataView<'uint32'>
): string {
  const {positions, pointIndices, viewProjectionMatrix, viewport, pointRadius = 0} = props;
  const matrixOffset = getViewElementOffset(viewProjectionMatrix);
  const columns = [0, 4, 8, 12].map(
    column =>
      `vec4f(${[0, 1, 2, 3].map(row => `viewProjectionMatrix[${matrixOffset + column + row}u]`).join(', ')})`
  );
  const declarations = Object.entries(inputs).map(
    ([name, view], binding) =>
      `@group(0) @binding(${binding}) var<storage, read> ${name}: array<${view.format === 'uint32' ? 'u32' : 'f32'}>;`
  );
  const miss = pixel ? 'return vec2u(0xffffffffu);' : 'return;';
  return `${declarations.join('\n')}
const extent = vec2u(${viewport[0]}u, ${viewport[1]}u);
const radius = ${Math.fround(pointRadius)}f;
fn covers(center: vec2f, coordinate: vec2i) -> bool {
  if (radius == 0.0) { return all(vec2i(floor(center)) == coordinate); }
  let delta = vec2f(coordinate) + 0.5 - center;
  return dot(delta, delta) <= radius * radius;
}
fn ${pixel ? 'candidate(index: u32) -> vec2u' : 'scatter(index: u32)'} {
  let row = ${pointIndices ? `pointIndices[${getViewElementOffset(pointIndices)}u + index]` : 'index'};
  if (row >= ${positions.length}u) { ${miss} }
  let base = ${getViewElementOffset(positions)}u + row * 3u;
  let position = vec4f(positions[base], positions[base + 1u], positions[base + 2u], 1.0);
  if (!all(abs(position) <= vec4f(3.402823e38))) { ${miss} }
  let clip = mat4x4f(${columns.join(', ')}) * position;
  if (!(clip.w > 0.0 && clip.z >= 0.0 && clip.z <= clip.w && all(abs(clip) <= vec4f(3.402823e38)))) { ${miss} }
  let center = (clip.xy / clip.w * vec2f(0.5, -0.5) + 0.5) * vec2f(extent);
  if (any(center < vec2f(-radius)) || any(center > vec2f(extent) + radius)) { ${miss} }
  let hit = vec2u(row, bitcast<u32>(abs(clip.z / clip.w)));
  ${
    pixel
      ? `let coordinate = vec2u(pixel[${getViewElementOffset(pixel)}u], pixel[${getViewElementOffset(pixel) + 1}u]);
  if (any(coordinate >= extent) || !covers(center, vec2i(coordinate))) { ${miss} }
  return hit;`
      : `let lower = max(vec2i(0), vec2i(floor(center - radius)));
  let upper = min(vec2i(extent) - 1, vec2i(floor(center + radius)));
  for (var y = lower.y; y <= upper.y; y++) {
    for (var x = lower.x; x <= upper.x; x++) {
      if (covers(center, vec2i(x, y))) { record(u32(y) * extent.x + u32(x), hit); }
    }
  }`
  }
}
`;
}

/** Portable distance and source-ID reduction. Every live lane reaches each barrier. */
function getReductionSource(
  binding: number,
  destination: string,
  load: string,
  address: string
): string {
  return `
@group(0) @binding(${binding}) var<storage, read_write> ${destination}: array<vec2u>;
var<workgroup> candidates: array<vec2u, 256>;
fn nearer(first: vec2u, second: vec2u) -> vec2u {
  return select(first, second, second.y < first.y || (second.y == first.y && second.x < first.x));
}
@compute @workgroup_size(256)
fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex: u32) {
  var best = vec2u(0xffffffffu);
  ${load}
  candidates[localInvocationIndex] = best;
  workgroupBarrier();
  for (var stride = 128u; stride > 0u; stride /= 2u) {
    if (localInvocationIndex < stride) {
      candidates[localInvocationIndex] = nearer(candidates[localInvocationIndex], candidates[localInvocationIndex + stride]);
    }
    workgroupBarrier();
  }
  if (localInvocationIndex == 0u) { ${destination}[${address}] = candidates[0]; }
}`;
}
