
import {DocumentationBadge, DocumentationBadges} from '@site/src/components/docs/documentation-badges';
import {GPUCoreDocsTabs} from '@site/src/components/docs/gpu-core-docs-tabs';
import {GPUExampleCard} from '@site/src/components/docs/gpu-example-card';
import {GPUCorePipelineTutorial} from '@site/src/components/docs/gpu-core-pipeline-tutorial';

# @luma.gl/graph/gpu-primitives

<GPUCoreDocsTabs active="overview" />

<DocumentationBadges>
  <DocumentationBadge tone="version">From v10</DocumentationBadge>
  <DocumentationBadge tone="experimental">Experimental</DocumentationBadge>
  <DocumentationBadge tone="webgpu">WebGPU and WebGL 2</DocumentationBadge>
</DocumentationBadges>

For application code using named inputs and operation-defined results, start with the
[graph tutorial](/docs/packages/graph/api/getting-started). This section goes deeper into
command graphs, algorithms, and execution infrastructure beneath that interface.

## Portable row operations

Import these declarations from `@luma.gl/graph/gpu-primitives` and add them to a
[`GPUGraph`](../api/gpu-graph.md). The graph selects a WebGPU compute shader or
WebGL 2 transform feedback. Neither path reads values back to JavaScript.

| Operation | WebGPU | WebGL 2 | Comments |
| --- | :---: | :---: | --- |
| `gpuSequence` | ✅ | ✅ | Generate `length` signed 32-bit values from `start` (default 0) and `step` (default 1). Values wrap at 32 bits. Optional `chunkLengths` partition the result without restarting the sequence. |
| `gpuInterleave` | ✅ | ✅ | Pack equal-length float columns in input order. List single-row inputs in `broadcast` to repeat them across rows. The first non-broadcast column sets the chunk boundaries. Rows wider than four components use fixed-size lists. |
| `gpuGather` | ✅ | ✅ | Each `uint32` index selects a global input row. Missing rows produce zero. The result preserves the source format and index partition. |
| `gpuSegmentMap` | ✅ | ✅ | For each row, return a `uint32x2` pair of segment index and local offset. Supply nondecreasing `uint32` starts beginning at zero. Repeated starts skip empty segments. |
| `gpuExtent` | ✅ | ✅ | Reduce nonempty finite float32 rows to one `float32x2` min/max pair per component. |

### Expand segment values into rows

Two segments of lengths two and three need five colors. The segment map provides a
segment number and an offset for each row. Select the segment number with `.x` and use
it to look up the color. All intermediate values stay on the GPU.

```ts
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

### Storage and cost

Gather supports one to four float32, sint32 or uint32 components per row. Use an explicit
[`gpuExpression`](../api/gpu-expression-operation.md) cast to convert indices or unpack
channels. Use vector constructors to interleave components, for example
`vec3(position.xy, height)`. Arithmetic broadcasts one component and requires equal
widths otherwise.

Sequence generation writes directly to packed storage partitions. Interleaving can
process matching partitions independently when no column is broadcast. Only partitions
that require staging, such as copy-only outputs, use temporary buffers. Global random
access requires a contiguous working range. The graph packs fragmented inputs once per
unchanged range during an unguarded invocation. Writing through any view of a source
buffer invalidates that packed copy.

Single-chunk inputs support four-byte-aligned offsets and strides when every operation
using that binding supports the layout. WebGPU addresses rows in the original storage
binding when it fits. WebGL 2 copies the physical span into a temporary R32Uint texture,
including padding between rows. Each 32-bit word requires one texel. Each texture must fit the device's maximum 2D dimensions.
Supply storage buffers with copy-source usage for inputs and copy-destination usage for
borrowed results. Extent reduces up to 128 rows per block and repeats until one block
remains. Use the execution report to inspect generated passes and transfers.

## Overview

The remaining algorithms use the experimental WebGPU dataflow and scheduling layer in
`@luma.gl/graph/gpu-primitives`.
Applications and reusable contributors declare resources, compute/copy/render nodes, dependencies,
conditions, and work estimates. A compiled graph allocates compatible transient resources, orders
read/write hazards (resource conflicts), and records work into a caller-owned command encoder.

GPU Core does not own command submission or the application frame loop. This makes it suitable for
GPU-resident workflows that combine analysis, culling, indirect rendering, and bounded readback
without synchronizing the source dataset through JavaScript.

Read [WebGPU foundations](/docs/packages/graph/api/webgpu-foundations) for the compute and memory primitives,
[execution techniques](/docs/packages/graph/api/execution-techniques) for allocation and scheduling, and
[debugging](/docs/packages/graph/api/debugging) for the GPU Graph and GPU Trace panels.

### The small WebGPU leap behind GPU Core

:::note

For a WebGL developer, the architecture can look more exotic than it is. A handful of WebGPU
capabilities supply the missing links:

- **Compute shaders and storage buffers** let one stage produce general-purpose data that another
  stage consumes without encoding the data as textures or returning it to JavaScript.
- **GPU-writable indirect draw and dispatch arguments** let a later stage consume a GPU-produced
  count without waiting for a CPU readback.
- **Explicit resource uses and command encoding** make the reads, writes, and execution boundaries
  concrete enough for GPU Core to derive hazards, allocations, and a reusable schedule.

WebGL can approximate individual pieces with textures or transform feedback. What it lacks is the
straightforward, general chain from compute-produced data to data-dependent compute and rendering.

:::

```text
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

## When to use it

Use GPU Core when an application needs several GPU operations to share resources and execute as one
repeatable plan. It is especially useful when intermediate data should remain GPU-resident, output
sizes are bounded but data-dependent, later work consumes indirect counts, or work must be
conditional, measured, or spread across frames.

Prefer direct luma.gl commands for a small fixed pass sequence that does not benefit from shared
allocation, hazard analysis, work planning, or graph inspection.

## Choose a learning path

You do not need to read the complete API reference before building a graph. Start with the path
closest to the problem you are solving; each one is deliberately three short stops.

<div className="gpu-core-reading-paths">
  <article className="gpu-core-reading-path">
    <span>New to GPU compute</span>
    <strong>I know WebGL, not compute</strong>
    <ol>
      <li><a href="#the-small-webgpu-leap-behind-gpu-core">The WebGPU leap</a></li>
      <li><a href="/docs/packages/graph/api/tutorial">First graph</a></li>
      <li><a href="/docs/packages/graph/api/recipes">GPU Core cookbook</a></li>
    </ol>
  </article>
  <article className="gpu-core-reading-path">
    <span>Raw WebGPU experience</span>
    <strong>I already record compute passes</strong>
    <ol>
      <li><a href="/docs/packages/graph/api/tutorial#translate-familiar-webgpu-concepts">Responsibility map</a></li>
      <li><a href="/docs/packages/graph/api/concepts">Execution model</a></li>
      <li><a href="/docs/packages/graph/api/gpu-command-graph">Command graph API</a></li>
    </ol>
  </article>
  <article className="gpu-core-reading-path">
    <span>Application pipeline</span>
    <strong>I need GPU-resident visualization</strong>
    <ol>
      <li><a href="/docs/packages/graph/api/recipes#select-compact-and-render">Selection recipe</a></li>
      <li><a href="/docs/packages/graph/gpu-primitives/draw-command-buffer">Indirect drawing</a></li>
      <li><a href="/examples/experimental/gpu-frustum-culling">Frustum example</a></li>
    </ol>
  </article>
  <article className="gpu-core-reading-path">
    <span>Data analysis</span>
    <strong>I need dataframe-style operations</strong>
    <ol>
      <li><a href="/docs/packages/graph/api/recipes#aggregate-a-selection">Aggregation recipe</a></li>
      <li><a href="/docs/packages/graph/gpu-dataframe">GPU Dataframe overview</a></li>
      <li><a href="/docs/packages/graph/gpu-dataframe/gpu-dataframe-operations">GPU Dataframe operations</a></li>
    </ol>
  </article>
  <article className="gpu-core-reading-path">
    <span>Reusable operation</span>
    <strong>I want to contribute a subgraph</strong>
    <ol>
      <li><a href="/docs/packages/graph/api/concepts#composition-levels">Composition levels</a></li>
      <li><a href="/docs/packages/graph/api/recipes#package-a-reusable-operation">Contributor recipe</a></li>
      <li><a href="/docs/packages/graph/api/gpu-command-graph#extension-libraries">Extension contracts</a></li>
    </ol>
  </article>
  <article className="gpu-core-reading-path">
    <span>Diagnosis</span>
    <strong>I need to explain cost or failure</strong>
    <ol>
      <li><a href="/docs/packages/graph/api/concepts#instrumentation-and-autotuning">Instrumentation</a></li>
      <li><a href="/docs/packages/graph/api/gpu-command-graph#gpucommandgraphinspector">Graph inspector</a></li>
      <li><a href="/docs/packages/graph/api/concepts#capacity-validation-and-failure-behavior">Validation</a></li>
    </ol>
  </article>
</div>

## Live example

This small interactive pipeline exposes the intermediate values normally kept inside GPU buffers.
Click source rows, then inspect how mask, exclusive scan, stable scatter, and an indirect draw fit
together.

<GPUExampleCard
  demonstrates={['mask', 'scan', 'stable compaction', 'indirect drawing']}
  input="Eight source rows with editable visibility flags"
  gpuOutput="Packed source IDs and one indirect draw record"
  cpuReadback="None"
  execution="Deterministic teaching model; production topology compiles once"
  compatibility="Conceptual model plus WebGPU production APIs"
  fullPageHref="/docs/packages/graph/api/tutorial"
  sourceHref="https://github.com/visgl/luma.gl/tree/master/website/src/components/docs/gpu-core-pipeline-tutorial.tsx"
  inspectorHref="/docs/packages/graph/api/concepts#interactive-compiler-anatomy"
/>

<GPUCorePipelineTutorial compact />

## Quick start

```ts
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

Contributors add resources and nodes but do not compile or submit the graph. The application retains
control of synchronization, frame pacing, readback, cancellation, and publication.

## Core concepts and data model

- **Logical resources** describe buffers, textures, views, ownership, and intended uses.
- **Nodes** declare compute, copy, or render work plus every resource range they read or write.
- **Contributors** add reusable operations without taking over graph lifecycle.
- **Compilation** derives hazards, execution order, physical allocation, and diagnostics.
- **Encoding** records the immutable compiled plan using current parameters and imported resources.
- **Bounded outputs** combine fixed-capacity storage with counts or indirect command records.

See [Execution and composition](/docs/packages/graph/api/concepts) for resource ownership, hazard scheduling, conditions,
resumable execution, budgeting, instrumentation, and autotuning. See
[`GPUCommandGraph`](/docs/packages/graph/api/gpu-command-graph) for the construction, compilation, and encoding API.
The [GPU Core cookbook](/docs/packages/graph/api/recipes) maps common
application outcomes to the operations that compose them.

## GPU Core feature card

| Capability | What it enables | Public surface |
| --- | --- | --- |
| **Declarative graph** | One schedule for GPU preparation, analysis, indirect drawing, and picking | `GPUCommandGraph` and graph contributors |
| **Composable primitives** | Masks, scans, sorting, traversal, BVHs, binning, reductions, histograms, FFTs, picking, and readback | `GPU*` contributors from `@luma.gl/graph/api` |
| **GPU-driven output** | Bounded counts, compacted IDs, and indirect commands without source-data readback | `GPUScan`, `GPUCompaction`, `DrawCommandBuffer` |
| **Batch-preserving execution** | Ordered `GPUVector` chunks without silently repacking a dataset | `GPUGraphVectorView` and chunk-aware contributors |
| **Conditional execution** | CPU-known work can be omitted and GPU-known empty work can resolve through indirect dispatch | CPU predicates and GPU indirect conditions |
| **Multi-frame execution** | Large immutable plans can advance in bounded resumable steps | `planExecution()` and resumable execution |
| **Adaptive budgets** | Measured queue time can tune bounded step sizes | `GPUCommandGraphExecutionBudgetController` |
| **Kernel autotuning** | Equivalent supported kernels can be selected per adapter and workload | `GPUCommandGraphAutotuner` |
| **Instrumentation** | Encode time, GPU timing, work estimates, allocations, dispatches, draws, and custom counters | `GPUCommandGraphInspector` and timing reports |
| **Hazard scheduling** | RAW, WAR, and WAW dependencies derive from resource uses | Compiled schedule diagnostics |
| **Transient reuse** | Compatible resources share allocations when lifetimes do not overlap | Allocation plan and reuse statistics |
| **Validation** | Binding aliases, device limits, unsupported features, and incomplete estimates fail before submission | Compilation and preflight reports |
| **Explicit ownership** | Applications retain submission, readback cadence, cancellation, and UI publication | Compile-and-encode lifecycle |

## Examples

- [GPU Sort](/examples/experimental/gpu-sort) compares graph-native segmented and unsegmented GPU
  sorting while reporting the selected execution path and measured throughput.
- [GPU Trace Viewer](/examples/experimental/gpu-trace-viewer) combines hierarchy, selection,
  indexing, aggregation, dependency traversal, picking, and indirect rendering while preserving
  canonical span identity.
- [GPU Data Analysis](/examples/experimental/gpu-data-analysis) composes reductions, histograms,
  filtered aggregations, and grid bins.
- [GPU Frustum Culling](/examples/experimental/gpu-frustum-culling) compacts visible scene instances
  and writes an indirect draw count.
- [Vector Field Lab](/examples/showcase/vector-field-lab) composes analytic volume sampling with
  3D gradient, divergence, curl, and Laplacian nodes and ray marches their outputs directly.

## Operations and API index

| Family | Operations |
| --- | --- |
| Graph execution | [`GPUCommandGraph`](/docs/packages/graph/api/gpu-command-graph), `CompiledGPUCommandGraph`, `GPUCommandGraphExecution`, `GPUCommandGraphExecutionBudgetController`, `GPUCommandGraphAutotuner`, `GPUCommandGraphInspector`, `GPUGraphExternalTextureHandle`, [`GPUTextureHistory`](/docs/packages/graph/gpu-primitives/gpu-texture-history), [`GPUReadbackRing`](/docs/packages/graph/api/gpu-readback-ring), [`DrawCommandBuffer`](/docs/packages/graph/gpu-primitives/draw-command-buffer) |
| Data movement | `GPUUint32Gather` selects or reorders packed uint32 rows; `GPUByteRangeGather` concatenates variable byte ranges; `GPULZByteDecompressor` resolves literal and backreference spans for one format-specific LZ stream; `GPULZByteBatchDecompressor` expands many independently described LZ streams in one dispatch. These contribute bounded graph-native compute operations. |
| Selection and compaction | [`GPUScan`](/docs/packages/graph/gpu-primitives/gpu-scan), `GPUScanUint64` for exceptional split-word inclusive 64-bit prefixes, [`GPUGallopingSearch`](/docs/packages/graph/gpu-primitives/gpu-galloping-search), [`GPUCompaction`](/docs/packages/graph/gpu-primitives/gpu-compaction), [`GPUFlagOffsets`](/docs/packages/graph/gpu-primitives/gpu-flag-offsets), [`GPUSegmentOffsets`](/docs/packages/graph/gpu-primitives/gpu-segment-offsets), [`GPUSegmentedLayout`](/docs/packages/graph/gpu-primitives/gpu-segmented-layout), `GPUIndexedRangeCompaction`, `GPUPartitionedIndexedRangeCompaction`, `GPUChunkedIndexedScatter`, `GPUTextSelection`, [`GPUMask`](/docs/packages/graph/gpu-primitives/gpu-mask), [`GPUVisibilityWorkflow`](/docs/packages/graph/gpu-primitives/gpu-visibility-workflow), [`GPUBucketPartition`](/docs/packages/graph/gpu-primitives/gpu-bucket-partition), [`GPUVirtualGeometrySelection`](/docs/packages/graph/gpu-primitives/gpu-virtual-geometry-selection) |
| Hierarchies and traversal | [`GPUHierarchyLayout`](/docs/packages/graph/gpu-primitives/gpu-hierarchy-layout), [`GPUGraphTraversal`](/docs/packages/graph/gpu-primitives/gpu-graph-traversal), [`GPUAncestorProjection`](/docs/packages/graph/gpu-primitives/gpu-ancestor-projection) |
| Sorting and aggregation | [`GPUSort`](/docs/packages/graph/gpu-primitives/gpu-sort), `GPUBatchSort`, [`GPUSegmentedReduction`](/docs/packages/graph/gpu-primitives/gpu-segmented-reduction), [`GPUSegmentedSort`](/docs/packages/graph/gpu-primitives/gpu-segmented-sort), [`GPUFFT2D`](/docs/packages/graph/gpu-primitives/gpu-fft2d), [`GPUReduction`](/docs/packages/graph/gpu-primitives/gpu-reduction), [`GPUHistogram`](/docs/packages/graph/gpu-primitives/gpu-histogram), [`GPUGroupAggregation`](/docs/packages/graph/gpu-primitives/gpu-group-aggregation) |
| Sampled fields | [GPUFiniteDifference2D and GPUFiniteDifference3D](gpu-finite-differences.md) for gradient, divergence, curl, and Laplacian evaluation with explicit spacing, boundary policy, and independent input/output partitions |
| Spatial indexing | [`GPUGridBinning`](/docs/packages/graph/gpu-primitives/gpu-grid-binning), [`GPUGridAggregation`](/docs/packages/graph/gpu-primitives/gpu-grid-aggregation), [`GPUGridIndex`](/docs/packages/graph/gpu-primitives/gpu-grid-index), [`GPUGridIndexQuery`](/docs/packages/graph/gpu-primitives/gpu-grid-index-query), [`GPUPointSpatialFilter`](/docs/packages/graph/gpu-primitives/gpu-point-spatial-filter), [`GPUBVH`](/docs/packages/graph/gpu-spatial-index/gpu-bvh), [`GPUSegmentedBVH`](/docs/packages/graph/gpu-spatial-index/gpu-segmented-bvh), [`GPUBVHQuery`](/docs/packages/graph/gpu-spatial-index/gpu-bvh-query) |
| GPU scenes | [`GPUScene`](/docs/packages/graph/gpu-scene/scene-api), [scene adapters](/docs/packages/graph/gpu-scene/gpu-scene-adapters), [draw generation](/docs/packages/graph/gpu-scene/gpu-scene-draw-generation), [resource groups](/docs/packages/graph/gpu-scene/gpu-scene-resource-groups), [`GPUIndexPickingTarget`](/docs/packages/graph/gpu-scene/gpu-index-picking-target) |
| Hash indexes and joins | [`GPUHashIndex`](/docs/packages/graph/gpu-primitives/gpu-hash-index), [`GPUBatchHashIndex`](/docs/packages/graph/gpu-primitives/gpu-batch-hash-index), [`GPUHashJoin`](/docs/packages/graph/gpu-primitives/gpu-hash-join), [`GPUBatchHashJoin`](/docs/packages/graph/gpu-primitives/gpu-batch-hash-join) |

Trace-domain algorithms are indexed from the
[`@luma.gl/graph/gpu-trace` overview](/docs/packages/graph/gpu-trace).

## Limits and compatibility

- GPU Core is experimental and requires WebGPU.
- Compiled graph topology and capacities are immutable; parameters and compatible imports may vary.
- Capacity-dependent outputs report truncation or incomplete results instead of reallocating.
- Device features and limits are checked during construction, compilation, or explicit preflight.
- Readback and queue submission remain explicit application responsibilities.

## Related modules

- [`@luma.gl/graph/gpu-trace`](/docs/packages/graph/gpu-trace) adds trace semantics.
- [GPU Graph Algorithms](/docs/packages/graph/gpu-graph-algorithms) provides graph-data analytics.
- [GPU Raster](/docs/packages/graph/gpu-raster) provides raster and field operations.
- [GPU Dataframe](/docs/packages/graph/gpu-dataframe) provides dataframe-style GPU analysis.
- [`@luma.gl/graph/api`](/docs/packages/graph/api/gpu-data) defines Arrow-independent GPU data containers.

## Buffer and texture management

See [Buffers and textures](/docs/packages/graph/gpu-primitives/resources) for logical values,
views, imported and transient ownership, hazard tracking, history, resizing, and encoding contracts.

## Reusable expression programs

`GPUExpressionOperation` represents named float32 expressions parsed with math.gl.
`GPUGraph.compile(device)` returns a `CompiledGPUGraph` whose `run(bindings)` accepts new
GPUVectors and scalar values, including new vector lengths, on each execution.
See the [expression operation reference](/docs/packages/graph/api/gpu-expression-operation)
for declarations, supported operators, output ownership,.

`GPUCPUOperation` describes shared CPU callbacks with dynamic vector results. GPUGraph executes these callbacks through asynchronous `run()`.
