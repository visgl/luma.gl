# @luma.gl/graph/gpu-primitives

[Overview](https://luma.gl/next/docs/packages/graph/gpu-primitives.md)[Tutorial](https://luma.gl/next/docs/packages/graph/api/tutorial.md)[Cookbook](https://luma.gl/next/docs/packages/graph/api/recipes.md)[Concepts](https://luma.gl/next/docs/packages/graph/api/concepts.md)

From v10ExperimentalWebGPU and WebGL 2

For application code using named inputs and operation-defined results, start with the [graph tutorial](https://luma.gl/next/docs/packages/graph/api/getting-started.md). This section goes deeper into command graphs, algorithms, and execution infrastructure beneath that interface.

## Portable row operations[​](#portable-row-operations "Direct link to Portable row operations")

Import these declarations from `@luma.gl/graph/gpu-primitives` and add them to a [`GPUGraph`](https://luma.gl/next/docs/packages/graph/api/gpu-graph.md). The graph selects a WebGPU compute shader or WebGL 2 transform feedback. Neither path reads values back to JavaScript.

| Operation       | WebGPU | WebGL 2 | Comments                                                                                                                                                                                                                          |
| --------------- | ------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gpuSequence`   | ✅     | ✅      | Generate `length` signed 32-bit values from `start` (default 0) and `step` (default 1). Values wrap at 32 bits. Optional `chunkLengths` partition the result without restarting the sequence.                                     |
| `gpuInterleave` | ✅     | ✅      | Pack equal-length float columns in input order. List single-row inputs in `broadcast` to repeat them across rows. The first non-broadcast column sets the chunk boundaries. Rows wider than four components use fixed-size lists. |
| `gpuGather`     | ✅     | ✅      | Each `uint32` index selects a global input row. Missing rows produce zero. The result preserves the source format and index partition.                                                                                            |
| `gpuSegmentMap` | ✅     | ✅      | For each row, return a `uint32x2` pair of segment index and local offset. Supply nondecreasing `uint32` starts beginning at zero. Repeated starts skip empty segments.                                                            |
| `gpuExtent`     | ✅     | ✅      | Reduce nonempty finite float32 rows to one `float32x2` min/max pair per component.                                                                                                                                                |

### Expand segment values into rows[​](#expand-segment-values-into-rows "Direct link to Expand segment values into rows")

Two segments of lengths two and three need five colors. The segment map provides a segment number and an offset for each row. Select the segment number with `.x` and use it to look up the color. All intermediate values stay on the GPU.

```
import {runGPUGraphWithReport} from '@luma.gl/graph/api';



import {GPUGraph, gpuExpression, gpuUpload} from '@luma.gl/graph/api';

import {gpuGather, gpuSegmentMap} from '@luma.gl/graph/gpu-primitives';



const graph = new GPUGraph();

graph.add(gpuUpload, {output: 'starts', format: 'uint32', data: new Uint32Array([0, 2])});

graph.add(gpuUpload, {

  output: 'palette',

  format: 'float32x3',

  data: new Float32Array([1, 0, 0, 0, 0, 1])

});

graph.add(gpuSegmentMap, {starts: 'starts', length: 5, output: 'mapping'});

graph.add(gpuExpression, {expression: 'mapping.x', output: 'indices'});

graph.add(gpuGather, {input: 'palette', indices: 'indices', output: 'colors'});



const compiled = graph.compile(device, {outputs: {colors: {type: 'vector', format: 'float32x3'}}});

try {

  const {outputs, report} = await runGPUGraphWithReport(compiled, {});

  try {

    console.log(outputs.colors.length, report.cpuReadbackCount); // 5, 0

  } finally {

    outputs.colors.destroy();

  }

} finally {

  compiled.destroy();

}
```

### Storage and cost[​](#storage-and-cost "Direct link to Storage and cost")

Gather supports one to four float32, sint32 or uint32 components per row. Use an explicit [`gpuExpression`](https://luma.gl/next/docs/packages/graph/api/gpu-expression-operation.md) cast to convert indices or unpack channels. Use vector constructors to interleave components, for example `vec3(position.xy, height)`. Arithmetic broadcasts one component and requires equal widths otherwise.

Sequence generation writes directly to packed storage partitions. Interleaving can process matching partitions independently when no column is broadcast. Only partitions that require staging, such as copy-only outputs, use temporary buffers. Global random access requires a contiguous working range. The graph packs fragmented inputs once per unchanged range during an unguarded invocation. Writing through any view of a source buffer invalidates that packed copy.

Single-chunk inputs support four-byte-aligned offsets and strides when every operation using that binding supports the layout. WebGPU addresses rows in the original storage binding when it fits. WebGL 2 copies the physical span into a temporary R32Uint texture, including padding between rows. Each 32-bit word requires one texel. Each texture must fit the device's maximum 2D dimensions. Supply storage buffers with copy-source usage for inputs and copy-destination usage for borrowed results. Extent reduces up to 128 rows per block and repeats until one block remains. Use the execution report to inspect generated passes and transfers.

## Overview[​](#overview "Direct link to Overview")

The remaining algorithms use the experimental WebGPU dataflow and scheduling layer in `@luma.gl/graph/gpu-primitives`. Applications and reusable contributors declare resources, compute/copy/render nodes, dependencies, conditions, and work estimates. A compiled graph allocates compatible transient resources, orders read/write hazards (resource conflicts), and records work into a caller-owned command encoder.

GPU Core does not own command submission or the application frame loop. This makes it suitable for GPU-resident workflows that combine analysis, culling, indirect rendering, and bounded readback without synchronizing the source dataset through JavaScript.

Read [WebGPU foundations](https://luma.gl/next/docs/packages/graph/api/webgpu-foundations.md) for the compute and memory primitives, [execution techniques](https://luma.gl/next/docs/packages/graph/api/execution-techniques.md) for allocation and scheduling, and [debugging](https://luma.gl/next/docs/packages/graph/api/debugging.md) for the GPU Graph and GPU Trace panels.

### The small WebGPU leap behind GPU Core[​](#the-small-webgpu-leap-behind-gpu-core "Direct link to The small WebGPU leap behind GPU Core")

note

For a WebGL developer, the architecture can look more exotic than it is. A handful of WebGPU capabilities supply the missing links:

* **Compute shaders and storage buffers** let one stage produce general-purpose data that another stage consumes without encoding the data as textures or returning it to JavaScript.
* **GPU-writable indirect draw and dispatch arguments** let a later stage consume a GPU-produced count without waiting for a CPU readback.
* **Explicit resource uses and command encoding** make the reads, writes, and execution boundaries concrete enough for GPU Core to derive hazards, allocations, and a reusable schedule.

WebGL can approximate individual pieces with textures or transform feedback. What it lacks is the straightforward, general chain from compute-produced data to data-dependent compute and rendering.

```
GPU-resident source data

        ↓

selection and transformation

        ↓

scan, compaction, sorting, or aggregation

        ↓

bounded output and indirect commands

        ↓

rendering, picking, or small readback
```

## When to use it[​](#when-to-use-it "Direct link to When to use it")

Use GPU Core when an application needs several GPU operations to share resources and execute as one repeatable plan. It is especially useful when intermediate data should remain GPU-resident, output sizes are bounded but data-dependent, later work consumes indirect counts, or work must be conditional, measured, or spread across frames.

Prefer direct luma.gl commands for a small fixed pass sequence that does not benefit from shared allocation, hazard analysis, work planning, or graph inspection.

## Choose a learning path[​](#choose-a-learning-path "Direct link to Choose a learning path")

You do not need to read the complete API reference before building a graph. Start with the path closest to the problem you are solving; each one is deliberately three short stops.

New to GPU compute**I know WebGL, not compute**

1. [The WebGPU leap](#the-small-webgpu-leap-behind-gpu-core)
2. [First graph](https://luma.gl/next/docs/packages/graph/api/tutorial)
3. [GPU Core cookbook](https://luma.gl/next/docs/packages/graph/api/recipes)

Raw WebGPU experience**I already record compute passes**

1. [Responsibility map](https://luma.gl/next/docs/packages/graph/api/tutorial#translate-familiar-webgpu-concepts)
2. [Execution model](https://luma.gl/next/docs/packages/graph/api/concepts)
3. [Command graph API](https://luma.gl/next/docs/packages/graph/api/gpu-command-graph)

Application pipeline**I need GPU-resident visualization**

1. [Selection recipe](https://luma.gl/next/docs/packages/graph/api/recipes#select-compact-and-render)
2. [Indirect drawing](https://luma.gl/next/docs/packages/graph/gpu-primitives/draw-command-buffer)
3. [Frustum example](https://luma.gl/next/examples/experimental/gpu-frustum-culling)

Data analysis**I need dataframe-style operations**

1. [Aggregation recipe](https://luma.gl/next/docs/packages/graph/api/recipes#aggregate-a-selection)
2. [GPU Dataframe overview](https://luma.gl/next/docs/packages/graph/gpu-dataframe)
3. [GPU Dataframe operations](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-operations)

Reusable operation**I want to contribute a subgraph**

1. [Composition levels](https://luma.gl/next/docs/packages/graph/api/concepts#composition-levels)
2. [Contributor recipe](https://luma.gl/next/docs/packages/graph/api/recipes#package-a-reusable-operation)
3. [Extension contracts](https://luma.gl/next/docs/packages/graph/api/gpu-command-graph#extension-libraries)

Diagnosis**I need to explain cost or failure**

1. [Instrumentation](https://luma.gl/next/docs/packages/graph/api/concepts#instrumentation-and-autotuning)
2. [Graph inspector](https://luma.gl/next/docs/packages/graph/api/gpu-command-graph#gpucommandgraphinspector)
3. [Validation](https://luma.gl/next/docs/packages/graph/api/concepts#capacity-validation-and-failure-behavior)

## Live example[​](#live-example "Direct link to Live example")

This small interactive pipeline exposes the intermediate values normally kept inside GPU buffers. Click source rows, then inspect how mask, exclusive scan, stable scatter, and an indirect draw fit together.

* Demonstrates

  mask · scan · stable compaction · indirect drawing

* Input

  Eight source rows with editable visibility flags

* GPU output

  Packed source IDs and one indirect draw record

* CPU readback

  None

* Execution

  Deterministic teaching model; production topology compiles once

* Compatibility

  Conceptual model plus WebGPU production APIs

[Open full page](https://luma.gl/next/docs/packages/graph/api/tutorial.md)[View source](https://github.com/visgl/luma.gl/tree/master/website/src/components/docs/gpu-core-pipeline-tutorial.tsx)[Inspect graph](https://luma.gl/next/docs/packages/graph/api/concepts.md#interactive-compiler-anatomy)

Interactive dataflow

### Draw only the rows you keep

Click source row #2 (value 5). Watch the packed output and instanceCount change. The numbered tabs explain how the GPU gets from the source rows to that draw.

Reset selection

1Source→2Mask→3Scan→4Scatter→5Indirect draw

Operation**Application compute node or GPUMask**

One flag per source row records a keep or discard decision. Click a source value to change this stage.

Publishes**one canonical 0/1 flag per source row**

**Source value**Click to keep or discard

\#

<!-- -->

0**8**#

<!-- -->

1**3**#

<!-- -->

2**5**#

<!-- -->

3**2**#

<!-- -->

4**9**#

<!-- -->

5**1**#

<!-- -->

6**6**#

<!-- -->

7**4**

**Keep mask**0 discards · 1 keeps

10101001

**Destination offset**Number of earlier rows kept

01122333

**Packed output**4 valid rows

\#

<!-- -->

08#

<!-- -->

25#

<!-- -->

49#

<!-- -->

74····

Row #2 keeps its value 5. With 1 earlier rows kept, it goes into output slot 1 (counting from zero).<!-- --> <!-- -->The draw uses <!-- -->4<!-- --> <!-- -->instances<!-- -->.

vertexCount**6**

instanceCount**4**GPU-written

firstVertex**0**

firstInstance**0**

`drawIndirect(buffer, 0)`

[Continue with the complete tutorial and WebGPU comparison →](https://luma.gl/next/docs/packages/graph/api/tutorial.md)

## Quick start[​](#quick-start "Direct link to Quick start")

```
import {GPUCommandGraph} from '@luma.gl/graph/api';

import {GPUScan} from '@luma.gl/graph/gpu-primitives';



const graph = new GPUCommandGraph(device, {id: 'prefix-sum'});

const input = graph.importBuffer(

  {id: 'input', byteLength: inputBuffer.byteLength, usage: inputBuffer.usage},

  inputBuffer

);

const output = graph.importBuffer(

  {id: 'output', byteLength: outputBuffer.byteLength, usage: outputBuffer.usage},

  outputBuffer

);

const values = graph.createDataView(input, {format: 'uint32', length});

const prefixes = graph.createDataView(output, {format: 'uint32', length});



graph.add(new GPUScan({id: 'scan', input: values, output: prefixes}));



const compiledGraph = graph.compile();

const commandEncoder = device.createCommandEncoder();

compiledGraph.encode(commandEncoder, {parameters: undefined});

device.submit(commandEncoder.finish());
```

Contributors add resources and nodes but do not compile or submit the graph. The application retains control of synchronization, frame pacing, readback, cancellation, and publication.

## Core concepts and data model[​](#core-concepts-and-data-model "Direct link to Core concepts and data model")

* **Logical resources** describe buffers, textures, views, ownership, and intended uses.
* **Nodes** declare compute, copy, or render work plus every resource range they read or write.
* **Contributors** add reusable operations without taking over graph lifecycle.
* **Compilation** derives hazards, execution order, physical allocation, and diagnostics.
* **Encoding** records the immutable compiled plan using current parameters and imported resources.
* **Bounded outputs** combine fixed-capacity storage with counts or indirect command records.

See [Execution and composition](https://luma.gl/next/docs/packages/graph/api/concepts.md) for resource ownership, hazard scheduling, conditions, resumable execution, budgeting, instrumentation, and autotuning. See [`GPUCommandGraph`](https://luma.gl/next/docs/packages/graph/api/gpu-command-graph.md) for the construction, compilation, and encoding API. The [GPU Core cookbook](https://luma.gl/next/docs/packages/graph/api/recipes.md) maps common application outcomes to the operations that compose them.

## GPU Core feature card[​](#gpu-core-feature-card "Direct link to GPU Core feature card")

| Capability                     | What it enables                                                                                       | Public surface                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **Declarative graph**          | One schedule for GPU preparation, analysis, indirect drawing, and picking                             | `GPUCommandGraph` and graph contributors          |
| **Composable primitives**      | Masks, scans, sorting, traversal, BVHs, binning, reductions, histograms, FFTs, picking, and readback  | `GPU*` contributors from `@luma.gl/graph/api`     |
| **GPU-driven output**          | Bounded counts, compacted IDs, and indirect commands without source-data readback                     | `GPUScan`, `GPUCompaction`, `DrawCommandBuffer`   |
| **Batch-preserving execution** | Ordered `GPUVector` chunks without silently repacking a dataset                                       | `GPUGraphVectorView` and chunk-aware contributors |
| **Conditional execution**      | CPU-known work can be omitted and GPU-known empty work can resolve through indirect dispatch          | CPU predicates and GPU indirect conditions        |
| **Multi-frame execution**      | Large immutable plans can advance in bounded resumable steps                                          | `planExecution()` and resumable execution         |
| **Adaptive budgets**           | Measured queue time can tune bounded step sizes                                                       | `GPUCommandGraphExecutionBudgetController`        |
| **Kernel autotuning**          | Equivalent supported kernels can be selected per adapter and workload                                 | `GPUCommandGraphAutotuner`                        |
| **Instrumentation**            | Encode time, GPU timing, work estimates, allocations, dispatches, draws, and custom counters          | `GPUCommandGraphInspector` and timing reports     |
| **Hazard scheduling**          | RAW, WAR, and WAW dependencies derive from resource uses                                              | Compiled schedule diagnostics                     |
| **Transient reuse**            | Compatible resources share allocations when lifetimes do not overlap                                  | Allocation plan and reuse statistics              |
| **Validation**                 | Binding aliases, device limits, unsupported features, and incomplete estimates fail before submission | Compilation and preflight reports                 |
| **Explicit ownership**         | Applications retain submission, readback cadence, cancellation, and UI publication                    | Compile-and-encode lifecycle                      |

## Examples[​](#examples "Direct link to Examples")

* [GPU Sort](https://luma.gl/next/examples/experimental/gpu-sort) compares graph-native segmented and unsegmented GPU sorting while reporting the selected execution path and measured throughput.
* [GPU Trace Viewer](https://luma.gl/next/examples/experimental/gpu-trace-viewer) combines hierarchy, selection, indexing, aggregation, dependency traversal, picking, and indirect rendering while preserving canonical span identity.
* [GPU Data Analysis](https://luma.gl/next/examples/experimental/gpu-data-analysis) composes reductions, histograms, filtered aggregations, and grid bins.
* [GPU Frustum Culling](https://luma.gl/next/examples/experimental/gpu-frustum-culling) compacts visible scene instances and writes an indirect draw count.
* [Vector Field Lab](https://luma.gl/next/examples/showcase/vector-field-lab) composes analytic volume sampling with 3D gradient, divergence, curl, and Laplacian nodes and ray marches their outputs directly.

## Operations and API index[​](#operations-and-api-index "Direct link to Operations and API index")

| Family                    | Operations                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Graph execution           | [`GPUCommandGraph`](https://luma.gl/next/docs/packages/graph/api/gpu-command-graph.md), `CompiledGPUCommandGraph`, `GPUCommandGraphExecution`, `GPUCommandGraphExecutionBudgetController`, `GPUCommandGraphAutotuner`, `GPUCommandGraphInspector`, `GPUGraphExternalTextureHandle`, [`GPUTextureHistory`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-texture-history.md), [`GPUReadbackRing`](https://luma.gl/next/docs/packages/graph/api/gpu-readback-ring.md), [`DrawCommandBuffer`](https://luma.gl/next/docs/packages/graph/gpu-primitives/draw-command-buffer.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Data movement             | `GPUUint32Gather` selects or reorders packed uint32 rows; `GPUByteRangeGather` concatenates variable byte ranges; `GPULZByteDecompressor` resolves literal and backreference spans for one format-specific LZ stream; `GPULZByteBatchDecompressor` expands many independently described LZ streams in one dispatch. These contribute bounded graph-native compute operations.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Selection and compaction  | [`GPUScan`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-scan.md), `GPUScanUint64` for exceptional split-word inclusive 64-bit prefixes, [`GPUGallopingSearch`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-galloping-search.md), [`GPUCompaction`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-compaction.md), [`GPUFlagOffsets`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-flag-offsets.md), [`GPUSegmentOffsets`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-segment-offsets.md), [`GPUSegmentedLayout`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-segmented-layout.md), `GPUIndexedRangeCompaction`, `GPUPartitionedIndexedRangeCompaction`, `GPUChunkedIndexedScatter`, `GPUTextSelection`, [`GPUMask`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-mask.md), [`GPUVisibilityWorkflow`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-visibility-workflow.md), [`GPUVirtualGeometrySelection`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-virtual-geometry-selection.md) |
| Hierarchies and traversal | [`GPUHierarchyLayout`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-hierarchy-layout.md), [`GPUGraphTraversal`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-graph-traversal.md), [`GPUAncestorProjection`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-ancestor-projection.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Sorting and aggregation   | [`GPUSort`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-sort.md), `GPUBatchSort`, [`GPUSegmentedReduction`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-segmented-reduction.md), [`GPUSegmentedSort`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-segmented-sort.md), [`GPUFFT2D`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-fft2d.md), [`GPUReduction`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-reduction.md), [`GPUHistogram`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-histogram.md), [`GPUGroupAggregation`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-group-aggregation.md)                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Sampled fields            | [GPUFiniteDifference2D and GPUFiniteDifference3D](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-finite-differences.md) for gradient, divergence, curl, and Laplacian evaluation with explicit spacing, boundary policy, and independent input/output partitions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Spatial indexing          | [`GPUGridBinning`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-grid-binning.md), [`GPUGridAggregation`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-grid-aggregation.md), [`GPUGridIndex`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-grid-index.md), [`GPUGridIndexQuery`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-grid-index-query.md), [`GPUPointSpatialFilter`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-point-spatial-filter.md), [`GPUBVH`](https://luma.gl/next/docs/packages/graph/gpu-spatial-index/gpu-bvh.md), [`GPUSegmentedBVH`](https://luma.gl/next/docs/packages/graph/gpu-spatial-index/gpu-segmented-bvh.md), [`GPUBVHQuery`](https://luma.gl/next/docs/packages/graph/gpu-spatial-index/gpu-bvh-query.md)                                                                                                                                                                                                                                                                                                                  |
| GPU scenes                | [`GPUScene`](https://luma.gl/next/docs/packages/graph/gpu-scene/scene-api.md), [scene adapters](https://luma.gl/next/docs/packages/graph/gpu-scene/gpu-scene-adapters.md), [draw generation](https://luma.gl/next/docs/packages/graph/gpu-scene/gpu-scene-draw-generation.md), [resource groups](https://luma.gl/next/docs/packages/graph/gpu-scene/gpu-scene-resource-groups.md), [`GPUIndexPickingTarget`](https://luma.gl/next/docs/packages/graph/gpu-scene/gpu-index-picking-target.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Hash indexes and joins    | [`GPUHashIndex`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-hash-index.md), [`GPUBatchHashIndex`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-batch-hash-index.md), [`GPUHashJoin`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-hash-join.md), [`GPUBatchHashJoin`](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-batch-hash-join.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

Trace-domain algorithms are indexed from the [`@luma.gl/graph/gpu-trace` overview](https://luma.gl/next/docs/packages/graph/gpu-trace.md).

## Limits and compatibility[​](#limits-and-compatibility "Direct link to Limits and compatibility")

* GPU Core is experimental and requires WebGPU.
* Compiled graph topology and capacities are immutable; parameters and compatible imports may vary.
* Capacity-dependent outputs report truncation or incomplete results instead of reallocating.
* Device features and limits are checked during construction, compilation, or explicit preflight.
* Readback and queue submission remain explicit application responsibilities.

## Related modules[​](#related-modules "Direct link to Related modules")

* [`@luma.gl/graph/gpu-trace`](https://luma.gl/next/docs/packages/graph/gpu-trace.md) adds trace semantics.
* [GPU Graph Algorithms](https://luma.gl/next/docs/packages/graph/gpu-graph-algorithms.md) provides graph-data analytics.
* [GPU Raster](https://luma.gl/next/docs/packages/graph/gpu-raster.md) provides raster and field operations.
* [GPU Dataframe](https://luma.gl/next/docs/packages/graph/gpu-dataframe.md) provides dataframe-style GPU analysis.
* [`@luma.gl/graph/api`](https://luma.gl/next/docs/packages/graph/api/gpu-data.md) defines Arrow-independent GPU data containers.

## Buffer and texture management[​](#buffer-and-texture-management "Direct link to Buffer and texture management")

See [Buffers and textures](https://luma.gl/next/docs/packages/graph/gpu-primitives/resources.md) for logical values, views, imported and transient ownership, hazard tracking, history, resizing, and encoding contracts.

## Reusable expression programs[​](#reusable-expression-programs "Direct link to Reusable expression programs")

`GPUExpressionOperation` represents named float32 expressions parsed with math.gl. `GPUGraph.compile(device)` returns a `CompiledGPUGraph` whose `run(bindings)` accepts new GPUVectors and scalar values, including new vector lengths, on each execution. See the [expression operation reference](https://luma.gl/next/docs/packages/graph/api/gpu-expression-operation.md) for declarations, supported operators, output ownership,.

`GPUCPUOperation` describes shared CPU callbacks with dynamic vector results. GPUGraph executes these callbacks through asynchronous `run()`.
