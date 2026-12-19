// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// The pattern of appending row IDs to per-LOD lists with atomic counters that feed indirect draw
// records follows NVIDIA nvpro-samples/gl_dynamic_lod (Apache-2.0, see GL-DYNAMIC-LOD-LICENSE.txt).
// This WGSL is new code: workgroup-aggregated counters, one global add per bucket and workgroup,
// and the counters are the instance-count words of the draw records.

import {type GPUCommandGraphNode} from '../graph/commands/gpu-command-node';
import {lowerDispatchCommand} from '../graph/commands/gpu-declarative-command';
import {
  GPUCommandGraph,
  type GPUGraphBufferHandle,
  type GPUGraphDataView
} from '../graph/commands/gpu-command-graph';
import {
  getBoundedDispatchLayout,
  getBoundedInvocationIndexSource
} from '../graph/commands/gpu-dispatch-utils';
import {
  doGraphDataViewsOverlap,
  getViewElementOffset,
  validatePackedUint32View,
  validatePackedView
} from '../graph/utils/graph-data-view-utils';

const BUCKET_PARTITION_WORKGROUP_SIZE = 256;
const STORAGE_BINDING_ALIGNMENT = 256;
const UINT32_BYTE_LENGTH = Uint32Array.BYTES_PER_ELEMENT;

/** Maximum number of buckets. Each workgroup lane owns at most one bucket counter. */
export const GPU_BUCKET_PARTITION_MAX_BUCKETS = BUCKET_PARTITION_WORKGROUP_SIZE;

/** Properties for one single-pass, unordered K-way row partition. */
export type GPUBucketPartitionProps = {
  /** Prefix for generated graph node IDs. */
  id?: string;
  /**
   * Source-aligned bucket index per row. A value at or above the bucket count rejects the row.
   * Use either `keys` or `metrics`.
   */
  keys?: GPUGraphDataView<'uint32'>;
  /**
   * Source-aligned metric per row, for example a projected size in pixels or a distance.
   * The bucket is the number of `thresholds` at or below the metric. A negative or NaN metric
   * rejects the row. Use either `keys` or `metrics`.
   */
  metrics?: GPUGraphDataView<'float32'>;
  /** Bucket boundaries for `metrics`, one fewer than the bucket count. Usually ascending. */
  thresholds?: GPUGraphDataView<'float32'>;
  /**
   * One destination per bucket for zero-based source row positions. Each list must have one
   * row per source row. Only the first `counts[bucket]` entries are live, in no fixed order.
   */
  outputs: readonly GPUGraphDataView<'uint32'>[];
  /**
   * One writable word per bucket, usually the `instanceCount` word of an imported
   * `DrawCommandBuffer` record. The partition sets each word to the bucket's row count.
   */
  counts: readonly GPUGraphDataView<'uint32'>[];
};

/** Device limits used to plan the partition. @internal */
export type GPUBucketPartitionLimits = {
  maxComputeWorkgroupsPerDimension: number;
  maxStorageBuffersPerShaderStage: number;
  maxStorageBufferBindingSize: number;
};

/**
 * Splits rows into K unordered index lists and K counts in one compute dispatch.
 *
 * Each workgroup counts its rows per bucket in workgroup atomics. Then one lane per bucket adds
 * the workgroup total to the bucket's global count and gets the base slot for the workgroup.
 * When the counts are the `instanceCount` words of `DrawCommandBuffer` records, K indirect draws
 * can follow with no CPU readback. Each list starts at slot zero, so the draws need no
 * `indirect-first-instance` feature. A one-lane pass before the partition clears the counts.
 *
 * The order of rows inside a bucket is not stable and can change from one encoding to the next.
 * Use one {@link GPURowSelection} per bucket when the draw order must follow the source order.
 * WebGPU only: WebGL2 has no compute shaders or atomics.
 */
export class GPUBucketPartition {
  /** Prefix for generated graph node IDs. */
  readonly id: string;
  /** Source-aligned bucket indices, when the partition uses keys. */
  readonly keys?: GPUGraphDataView<'uint32'>;
  /** Source-aligned metrics, when the partition uses thresholds. */
  readonly metrics?: GPUGraphDataView<'float32'>;
  /** Bucket boundaries for `metrics`. */
  readonly thresholds?: GPUGraphDataView<'float32'>;
  /** Per-bucket index lists. */
  readonly outputs: readonly GPUGraphDataView<'uint32'>[];
  /** Per-bucket counts. */
  readonly counts: readonly GPUGraphDataView<'uint32'>[];
  /** Number of buckets. */
  readonly bucketCount: number;
  /** Number of source rows. */
  readonly rowCount: number;

  constructor(props: GPUBucketPartitionProps) {
    this.id = props.id ?? 'gpu-bucket-partition';
    this.keys = props.keys;
    this.metrics = props.metrics;
    this.thresholds = props.thresholds;
    this.outputs = props.outputs;
    this.counts = props.counts;
    this.bucketCount = props.outputs.length;

    const source = this.keys ?? this.metrics;
    if (!source || (this.keys && this.metrics)) {
      throw new Error(`${this.id} requires either keys or metrics`);
    }
    this.rowCount = source.length;
    if (this.bucketCount < 1 || this.bucketCount > GPU_BUCKET_PARTITION_MAX_BUCKETS) {
      throw new Error(`${this.id} requires 1 to ${GPU_BUCKET_PARTITION_MAX_BUCKETS} outputs`);
    }
    if (this.counts.length !== this.bucketCount) {
      throw new Error(`${this.id} requires one count per output`);
    }
    if (this.keys) {
      validatePackedUint32View(this.keys, `${this.id} keys`);
      if (this.thresholds) {
        throw new Error(`${this.id} thresholds require metrics`);
      }
    } else {
      validatePackedView(source, ['float32'], `${this.id} metrics`);
      if ((this.thresholds?.length ?? 0) !== this.bucketCount - 1) {
        throw new Error(`${this.id} requires one threshold fewer than the bucket count`);
      }
      if (this.thresholds) {
        validatePackedView(this.thresholds, ['float32'], `${this.id} thresholds`);
      }
    }
    if (this.rowCount > 0xffffffff) {
      throw new Error(`${this.id} row count must fit in uint32`);
    }

    const writes = [...this.outputs, ...this.counts];
    for (const [index, output] of this.outputs.entries()) {
      validatePackedUint32View(output, `${this.id} output ${index}`);
      if (output.length < this.rowCount) {
        throw new Error(`${this.id} output ${index} must contain one row per source row`);
      }
    }
    for (const [index, count] of this.counts.entries()) {
      validatePackedUint32View(count, `${this.id} count ${index}`);
      if (count.length !== 1) {
        throw new Error(`${this.id} count ${index} must be one uint32 row`);
      }
    }
    // Writable views must not overlap. Inputs and counts must not share a buffer with other roles,
    // because each buffer gets one binding with one access mode.
    for (let first = 0; first < writes.length; first++) {
      for (let second = first + 1; second < writes.length; second++) {
        if (doGraphDataViewsOverlap(writes[first], writes[second])) {
          throw new Error(`${this.id} outputs and counts must not overlap`);
        }
      }
    }
    const inputBuffers = new Set(this.getInputViews().map(view => view.buffer));
    const outputBuffers = new Set(this.outputs.map(view => view.buffer));
    for (const view of writes) {
      if (inputBuffers.has(view.buffer)) {
        throw new Error(`${this.id} outputs and counts must not share a buffer with inputs`);
      }
    }
    for (const count of this.counts) {
      if (outputBuffers.has(count.buffer)) {
        throw new Error(`${this.id} counts must not share a buffer with outputs`);
      }
    }
  }

  /** Adds the count-clear pass and the partition pass to a WebGPU command graph. */
  getCommandNodes<Parameters>(
    graph: GPUCommandGraph<Parameters>
  ): readonly GPUCommandGraphNode<Parameters>[] {
    return getGPUBucketPartitionCommandNodes(this, graph, graph.device.limits);
  }

  /** Returns the source-aligned views that the partition reads. @internal */
  getInputViews(): GPUGraphDataView[] {
    const views: GPUGraphDataView[] = [];
    if (this.keys) views.push(this.keys);
    if (this.metrics) views.push(this.metrics);
    if (this.thresholds && this.thresholds.length > 0) views.push(this.thresholds);
    return views;
  }
}

/** Adds the partition with explicit device limits. @internal */
export function getGPUBucketPartitionCommandNodes<Parameters>(
  partition: GPUBucketPartition,
  graph: GPUCommandGraph<Parameters>,
  limits: GPUBucketPartitionLimits
): readonly GPUCommandGraphNode<Parameters>[] {
  const {id, bucketCount, rowCount} = partition;
  const inputViews = partition.getInputViews();
  for (const view of [...inputViews, ...partition.outputs, ...partition.counts]) {
    if (view.buffer.graph !== graph) {
      throw new Error(`${id} views must belong to the target graph`);
    }
  }

  // Zero rows need only the clear pass, which does not bind the outputs. An empty output slice
  // can then be at the end of its buffer.
  const outputGroups =
    rowCount === 0
      ? []
      : groupViewsByBuffer(graph, id, partition.outputs, 'outputs', 'outputIndices', limits);
  const countGroups = groupViewsByBuffer(
    graph,
    id,
    partition.counts,
    'counts',
    'outputCounts',
    limits
  );
  const storageBufferCount = inputViews.length + outputGroups.length + countGroups.length;
  if (storageBufferCount > limits.maxStorageBuffersPerShaderStage) {
    throw new Error(
      `${id} needs ${storageBufferCount} storage buffers; put the outputs or counts in fewer buffers`
    );
  }

  const countBindings = countGroups.map(group => ({
    name: group.name,
    buffer: group.view,
    usage: 'storage-read-write' as const
  }));
  const countDeclarations = (atomic: boolean) =>
    countGroups
      .map(
        (group, index) =>
          `@group(0) @binding(${index}) var<storage, read_write> ${group.name}: array<${atomic ? 'atomic<u32>' : 'u32'}>;`
      )
      .join('\n');
  const getCountReference = (bucket: number) => {
    const {group, elementOffset} = findGroupElement(countGroups, partition.counts[bucket]);
    return `${group.name}[${elementOffset}u]`;
  };

  const clearStatements = partition.counts
    .map((_, bucket) => `${getCountReference(bucket)} = 0u;`)
    .join('\n  ');
  const nodes: GPUCommandGraphNode<Parameters>[] = [
    lowerDispatchCommand<Parameters>({
      command: 'dispatch',
      id: `${id}-clear`,
      source: /* wgsl */ `${countDeclarations(false)}
@compute @workgroup_size(1) fn main() {
  ${clearStatements}
}`,
      workgroups: [1, 1, 1],
      bindings: countBindings
    })
  ];
  if (rowCount === 0) {
    return nodes;
  }

  const dispatchLayout = getBoundedDispatchLayout(
    'GPUBucketPartition',
    rowCount,
    BUCKET_PARTITION_WORKGROUP_SIZE,
    limits.maxComputeWorkgroupsPerDimension
  );
  const inputBindings = inputViews.map((view, index) => ({
    name: index === 0 ? 'inputValues' : 'inputThresholds',
    buffer: view,
    usage: 'storage-read' as const
  }));
  const outputBindings = outputGroups.map(group => ({
    name: group.name,
    buffer: group.view,
    usage: 'storage-write' as const
  }));
  const bindings = [...countBindings, ...inputBindings, ...outputBindings];
  const declarations = [
    countDeclarations(true),
    ...inputBindings.map(
      (binding, index) =>
        `@group(0) @binding(${countBindings.length + index}) var<storage, read> ${binding.name}: array<${partition.keys ? 'u32' : 'f32'}>;`
    ),
    ...outputBindings.map(
      (binding, index) =>
        `@group(0) @binding(${countBindings.length + inputBindings.length + index}) var<storage, read_write> ${binding.name}: array<u32>;`
    )
  ].join('\n');

  const inputOffset = getViewElementOffset(inputViews[0]);
  const classifySource = partition.keys
    ? `bucket = inputValues[${inputOffset}u + index];`
    : getThresholdClassifySource(partition, inputOffset);
  const flushCases = partition.counts
    .map(
      (_, bucket) => `case ${bucket}u: { base = atomicAdd(&${getCountReference(bucket)}, total); }`
    )
    .join('\n      ');
  const writeCases = partition.outputs
    .map((output, bucket) => {
      const {group, elementOffset} = findGroupElement(outputGroups, output);
      return `case ${bucket}u: { ${group.name}[${elementOffset}u + slot] = index; }`;
    })
    .join('\n      ');

  const source = /* wgsl */ `
const ROW_COUNT: u32 = ${rowCount}u;
const BUCKET_COUNT: u32 = ${bucketCount}u;
${declarations}

var<workgroup> workgroupCounts: array<atomic<u32>, ${bucketCount}>;
var<workgroup> workgroupBases: array<u32, ${bucketCount}>;

@compute @workgroup_size(${BUCKET_PARTITION_WORKGROUP_SIZE}) fn main(
  @builtin(local_invocation_index) localInvocationIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  ${getBoundedInvocationIndexSource(dispatchLayout, BUCKET_PARTITION_WORKGROUP_SIZE)}
  if (localInvocationIndex < BUCKET_COUNT) {
    atomicStore(&workgroupCounts[localInvocationIndex], 0u);
  }
  workgroupBarrier();

  var bucket = BUCKET_COUNT;
  var localSlot = 0u;
  if (index < ROW_COUNT) {
    ${classifySource}
    if (bucket < BUCKET_COUNT) {
      localSlot = atomicAdd(&workgroupCounts[bucket], 1u);
    }
  }
  workgroupBarrier();

  // One global add per bucket and workgroup reserves a contiguous range in the bucket's list.
  if (localInvocationIndex < BUCKET_COUNT) {
    let total = atomicLoad(&workgroupCounts[localInvocationIndex]);
    var base = 0u;
    if (total > 0u) {
      switch localInvocationIndex {
      ${flushCases}
      default: {}
      }
    }
    workgroupBases[localInvocationIndex] = base;
  }
  workgroupBarrier();

  if (bucket < BUCKET_COUNT) {
    let slot = workgroupBases[bucket] + localSlot;
    switch bucket {
      ${writeCases}
      default: {}
    }
  }
}`;

  const workgroupCount = dispatchLayout.x * dispatchLayout.y * dispatchLayout.z;
  nodes.push(
    lowerDispatchCommand<Parameters>({
      command: 'dispatch',
      id,
      workload: {
        operation: 'GPUBucketPartition',
        commandCount: 1,
        maximumWorkgroupCount: workgroupCount,
        maximumInvocationCount: workgroupCount * BUCKET_PARTITION_WORKGROUP_SIZE,
        readByteLength: inputViews.reduce(
          (total, view) => total + view.length * view.rowByteLength,
          0
        ),
        writeByteLength: (rowCount + bucketCount) * UINT32_BYTE_LENGTH
      },
      source,
      workgroups: [dispatchLayout.x, dispatchLayout.y, dispatchLayout.z],
      bindings
    })
  );
  return nodes;
}

/** Counts thresholds at or below the metric. NaN and negative metrics keep the reject bucket. */
function getThresholdClassifySource(partition: GPUBucketPartition, inputOffset: number): string {
  const thresholdCount = partition.bucketCount - 1;
  const thresholdOffset = partition.thresholds ? getViewElementOffset(partition.thresholds) : 0;
  const loop =
    thresholdCount > 0
      ? `for (var threshold = 0u; threshold < ${thresholdCount}u; threshold++) {
        if (metric >= inputThresholds[${thresholdOffset}u + threshold]) { bucket += 1u; }
      }`
      : '';
  return `let metric = inputValues[${inputOffset}u + index];
    if (metric >= 0.0) {
      bucket = 0u;
      ${loop}
    }`;
}

type GPUBucketPartitionBindingGroup = {
  name: string;
  buffer: GPUGraphBufferHandle;
  view: GPUGraphDataView<'uint32'>;
};

/**
 * Binds each distinct buffer once, over the aligned range that covers all of its views.
 * Two writable bindings to one buffer would alias.
 */
function groupViewsByBuffer<Parameters>(
  graph: GPUCommandGraph<Parameters>,
  id: string,
  views: readonly GPUGraphDataView<'uint32'>[],
  role: 'outputs' | 'counts',
  prefix: string,
  limits: GPUBucketPartitionLimits
): GPUBucketPartitionBindingGroup[] {
  const ranges = new Map<GPUGraphBufferHandle, {start: number; end: number}>();
  for (const view of views) {
    const start = view.byteOffset;
    const end = view.byteOffset + Math.max(view.length, 1) * UINT32_BYTE_LENGTH;
    const range = ranges.get(view.buffer);
    ranges.set(
      view.buffer,
      range ? {start: Math.min(range.start, start), end: Math.max(range.end, end)} : {start, end}
    );
  }
  return [...ranges.entries()].map(([buffer, {start, end}], index) => {
    const byteOffset = Math.floor(start / STORAGE_BINDING_ALIGNMENT) * STORAGE_BINDING_ALIGNMENT;
    const byteLength = end - byteOffset;
    if (byteLength > limits.maxStorageBufferBindingSize) {
      throw new Error(
        `${id} ${role} share a ${byteLength}-byte binding; the limit is ${limits.maxStorageBufferBindingSize} bytes; put them in separate buffers`
      );
    }
    return {
      name: `${prefix}${index}`,
      buffer,
      view: graph.createDataView(buffer, {
        format: 'uint32',
        length: byteLength / UINT32_BYTE_LENGTH,
        byteOffset
      })
    };
  });
}

/** Returns the binding group and element offset for one caller view. */
function findGroupElement(
  groups: readonly GPUBucketPartitionBindingGroup[],
  view: GPUGraphDataView<'uint32'>
): {group: GPUBucketPartitionBindingGroup; elementOffset: number} {
  const group = groups.find(candidate => candidate.buffer === view.buffer)!;
  return {group, elementOffset: (view.byteOffset - group.view.byteOffset) / UINT32_BYTE_LENGTH};
}
