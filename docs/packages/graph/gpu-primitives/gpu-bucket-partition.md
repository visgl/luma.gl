import {GPUCoreDocsTabs} from '@site/src/components/docs/gpu-core-docs-tabs';
import {GPUOperationContract} from '@site/src/components/docs/gpu-operation-contract';

# GPUBucketPartition

<GPUCoreDocsTabs active="bucket-partition" />

## Overview

`GPUBucketPartition` puts each source row into one of K buckets in one compute dispatch.
It writes K lists of row positions and K counts. Each count can be the `instanceCount` word
of a [`DrawCommandBuffer`](draw-command-buffer.md) record. K `drawIndirect` calls can then
draw the K lists with no CPU readback.

<GPUOperationContract operation="gpu-bucket-partition" />

## When to use

Use this operation when each row goes to one of a small number of draws. The main example is
instance level of detail (LOD): one list for far instances (points or impostors), one list for
mid-range instances (a low-detail mesh) and one list for near instances (the full mesh). Each
list has its own mesh, so each list needs its own draw record.

[`GPURowSelection`](gpu-visibility-workflow.md#share-a-row-selection) makes one stable list from
one mask. For K lists, it needs K masks, K scans and K scatters. `GPUBucketPartition` does the
same work in one pass, but the order of rows in each list is not stable. Use it when the order
does not change the image, for example opaque meshes with a depth test.

Use `GPURowSelection` for each bucket when the draw order must follow the source order, for
example for blended instances.

## Usage

A cull and LOD pass writes one metric per row, for example the projected radius in pixels, or
`-1` for a row outside the view. The partition then makes three lists.

```ts
import {DrawCommandBuffer, GPUBucketPartition} from '@luma.gl/graph/api';

// One record per LOD. The vertex counts are fixed. The partition writes the instance counts.
const commands = new DrawCommandBuffer(device, {
  type: 'draw',
  commands: [
    {vertexCount: 6, instanceCount: 0}, // far: billboard
    {vertexCount: 60, instanceCount: 0}, // mid: low-detail mesh
    {vertexCount: 960, instanceCount: 0} // near: full mesh
  ]
});
const records = commands.importToGraph(graph);

graph.add(
  new GPUBucketPartition({
    id: 'instance-lod',
    metrics: projectedRadius, // float32, one row per instance
    thresholds: lodThresholds, // float32 [1.5, 10]: far < 1.5 px <= mid < 10 px <= near
    outputs: [farRows, midRows, nearRows], // uint32, one row per instance each
    counts: [0, 1, 2].map(index => records.getCommand(index).instanceCount)
  })
);
```

After the graph encodes the compute work, draw each list with its own model. Bind the list as
a read-only storage buffer. In the vertex shader, read the instance with
`instances[rows[instance_index]]`.

```ts
farModel.drawCommand(renderPass, commands, 0);
midModel.drawCommand(renderPass, commands, 1);
nearModel.drawCommand(renderPass, commands, 2);
```

When a different pass already knows the bucket of each row, give `keys` in place of `metrics`
and `thresholds`. A key at or above the bucket count rejects the row.

## Inputs and outputs

- `keys`: packed `uint32`, one row per source row. The value is the bucket index.
  A value at or above the bucket count rejects the row.
- `metrics` and `thresholds`: packed `float32`. `metrics` has one row per source row.
  `thresholds` has one row fewer than the bucket count. The bucket is the number of thresholds
  at or below the metric. A negative or NaN metric rejects the row. The thresholds are GPU data,
  so you can change them with no new compilation.
- `outputs`: K packed `uint32` views. Each view must have one row per source row. The partition
  writes zero-based source row positions. Only the first `counts[bucket]` rows are live.
- `counts`: K one-row `uint32` views. The partition sets each word to the row count of its
  bucket. The views are usually the `instanceCount` words of K draw records.

Use either `keys` or `metrics`, not both. K can be 1 to `GPU_BUCKET_PARTITION_MAX_BUCKETS`
(256).

## Execution and ownership

The operation adds two graph nodes:

1. A one-lane pass that sets the K counts to zero.
2. The partition pass. Each workgroup of 256 rows counts its rows per bucket in workgroup
   atomics. Then one lane per bucket does one global `atomicAdd` on the count word, and gets the
   first free slot for the workgroup. Each row then writes its position to that range.

The counts are the draw records, so no separate pass copies counts into records. Each list
starts at slot zero, so the draws need no `indirect-first-instance` feature.

All views are borrowed. The operation does not own storage, submit work or read back data.
Encode the compiled graph again to update the lists and counts for a new frame.

## Capacity, validation, and failure behavior

Each output must have one row per source row. Thus no list can overflow. The constructor
rejects short outputs, overlapping outputs or counts, and outputs or counts in an input buffer.
Counts must not share a buffer with outputs.

The partition binds each distinct buffer once. Put the K lists in one buffer at separate ranges,
and the K counts in one `DrawCommandBuffer`, to use only three storage buffer bindings. The
operation rejects a layout that needs more storage buffers than the device limit
`maxStorageBuffersPerShaderStage`.

One binding covers all ranges that share a buffer. The operation rejects a shared binding that is
larger than the device limit `maxStorageBufferBindingSize`. Put the lists in separate buffers then.
With zero source rows, the partition only clears the counts and does not bind the outputs.

## Performance

One pass reads each key or metric once and writes each accepted row once. The global atomic
traffic is one add per bucket for each workgroup of 256 rows, not one add per row.

Rough numbers on an Apple M1 Max under heavy load, 1M rows, 3 buckets, 20 encodings per
submission: about 0.2 ms per encoding for `GPUBucketPartition`, and about 0.7 ms for three
`GPURowSelection` workflows (24 graph nodes). Run `yarn test-browser-benchmarks` to measure on
your device. The benchmark is in
`modules/graph/test/api/scene/gpu-bucket-partition-benchmark.spec.ts`.

## Limitations

- WebGPU only. WebGL2 has no compute shaders and no storage atomics. Transform feedback cannot
  make a short list without a count readback. On WebGL2, classify the rows on the CPU and upload
  K index lists (4 bytes per row), or draw all rows in each tier and discard the wrong rows in
  the vertex shader when the meshes are small.
- The order of rows in a list is not stable. It can change from one encoding to the next.
- Inputs and outputs must be atomic packed views. Chunked `GPUGraphVectorView` inputs are not
  supported.
- Each list needs one row per source row (K x 4 bytes per row). Capped lists with overflow
  reports are not supported.

## Related APIs

- [`DrawCommandBuffer`](draw-command-buffer.md) holds the K draw records.
- [`GPUVisibilityWorkflow`](gpu-visibility-workflow.md) and `GPURowSelection` make one stable
  list from masks.
- [`GPUCompaction`](gpu-compaction.md) is the stable scan and scatter under `GPURowSelection`.
- [Model.drawCommand](/docs/packages/engine/api/model#render-inside-a-graph) draws one record.
