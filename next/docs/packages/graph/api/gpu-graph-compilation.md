# Compiling GPU Graphs

You can describe a [GPU Graph](https://luma.gl/next/docs/packages/graph/api/gpu-graph.md) before you have a device. Choose the outputs and compile for the supplied device. Check [backend support](https://luma.gl/next/docs/packages/graph/api.md#backend-support) before using the WebGL 2 vector subset.

For a render loop with stable shapes, [instantiate a persistent executable](https://luma.gl/next/docs/packages/graph/api/gpu-graph-executable.md). It retains the resolved schedule and output storage between frames. Use the methods below when the layout can change, or when you need a per-invocation execution report.

## Compile once and run with new inputs[​](#compile-once-and-run-with-new-inputs "Direct link to Compile once and run with new inputs")

For the graph in the overview, `result` is the selected output and `values` is a caller-supplied GPU vector.

```
const compiledGraph = graph.compile(device, {outputs: {result: {type: 'vector', format: 'float32'}}});

try {

  for (const values of batches) {

    const {result} = await compiledGraph.run({inputs: {values}});

    try {

      // Use the result for this batch.

    } finally {

      result.destroy();

    }

  }

} finally {

  compiledGraph.destroy();

}
```

The graph manages intermediate storage. Each run accepts new bindings and returns the selected outputs. See [inputs, results, and state](https://luma.gl/next/docs/packages/graph/api/gpu-graph-values.md) for output targets and ownership.

## Inspect a plan and measure a run[​](#inspect-a-plan-and-measure-a-run "Direct link to Inspect a plan and measure a run")

`inspectCompiledGPUGraph(compiledGraph)` describes logical operations, their reads and writes, planned stages and selected output locations. `explainGPUGraph(plan)` formats that plan for a log. The plan assumes GPU inputs. A CPU vector supplied at execution can change the schedule. For caller-owned encoding, `execution.inspect()` on a prepared invocation adds resolved lowering decisions, command paths and memory estimates without submitting work.

```
import {inspectCompiledGPUGraph, runGPUGraphWithReport, explainGPUGraph} from '@luma.gl/graph/api';



const compiledGraph = graph.compile(device, {

  outputs: {result: {type: 'vector', format: 'float32'}},

  outputLocations: {result: 'cpu'}

});

try {

  console.log(explainGPUGraph(inspectCompiledGPUGraph(compiledGraph)));

  const {outputs, report} = await runGPUGraphWithReport(compiledGraph, {inputs: {values}});

  console.log(outputs.result.length, report.stages, report.transfers);

} finally {

  compiledGraph.destroy();

}
```

The report counts logical vector transfers. A multi-chunk readback counts once and includes the requested byte ranges across chunks. CPU callbacks can reuse a previously read value. Application reads after the run and transfers inside custom callbacks are outside the scheduler's view. The low-level compilation inspector covers GPU commands only and cannot count these scheduler readbacks.

For two expressions over a GPU vector, selecting a CPU result gives one GPU stage, one submission and one terminal readback. The intermediate stays on the device. A CPU callback between the expressions would split the stage. A CPU input can add a separate upload submission. See [stage boundaries](https://luma.gl/next/docs/packages/graph/api/data-flow.md#stage-boundaries) for examples.

Inspect each stage's encoding statistics for actual node and pass counts. Memory estimates describe that stage's allocations and cannot be summed to obtain peak process memory. Elapsed time measures host time through return. Pass `{gpuTiming: true}` as the third argument to `runGPUGraphWithReport` to request timestamp queries where supported. This can separate passes and wait for GPU completion. Ordinary `run()` never requests profiling.

## Inspect expression scheduling[​](#inspect-expression-scheduling "Direct link to Inspect expression scheduling")

Selecting outputs also tells the compiler which private vector expressions it can skip. For example, given two independent chains ending in `color` and `weight`, selecting only `color` lets it drop the other chain unless another operation uses those values. All authored expressions still undergo type and shape checks. Inputs retain their declared binding requirements.

On both WebGL and WebGPU, a straight-line graph of built-in vector expressions can share identical private results with the same rounding mode. Selected results keep independent storage. The planner tries completing one output at a time and adopts that order only if it reduces the estimated peak scratch bytes per row. This estimate ignores invocation-specific row counts. Inspect `inspectCompiledGPUGraph(compiled).optimizations` or call `explainGPUGraph(inspectCompiledGPUGraph(compiled))` to see which decisions changed the plan.

Other operations retain their order and protect every value in their access contracts. Control flow and custom lowerings disable this optimization. These decisions are independent of the fusion option below.

## Fuse adjacent expressions[​](#fuse-adjacent-expressions "Direct link to Fuse adjacent expressions")

Set `fuseExpressions: true` to let the WebGPU compiler inline a private, single-use float32 vector into its next consumer. The default is off. For example, `middle = values * 2` followed by `result = middle + 1` normally records two compute dispatches per nonempty chunk. With fusion, one shader reads `values` and writes `result`. The intermediate needs no buffer. Selecting `middle` as another output restores the dispatch and storage boundary.

```
import {inspectCompiledGPUGraph, runGPUGraphWithReport} from '@luma.gl/graph/api';



const optimized = graph.compile(device, {

  outputs: ['result'],

  fuseExpressions: true,

  maxCachedExecutables: 2

});

try {

  console.table(inspectCompiledGPUGraph(optimized).fusion);

  const {outputs, report} = await runGPUGraphWithReport(optimized, {inputs: {values}});

  try {

    for (const stage of report.stages) {

      if (stage.location === 'gpu') {

        console.table(stage.fusion);

        console.log(stage.cacheReason, stage.memory.peakLiveTransientBytes);

      }

    }

  } finally {

    if ('destroy' in outputs.result) outputs.result.destroy();

  }

} finally {

  optimized.destroy();

}
```

The authored plan stays intact. Inspect `stage.fusion` for the actual producer, consumer and reason in each GPU stage, including regions around CPU callbacks. Look up the last consumer in `stage.lowering.nodes` for the physical commands and in `stage.lowering.decisions` for the generated shader. Stages with control flow, copies or custom lowerings stay separate. Other barriers include repeated reads, fan-out, different rounding modes, the device storage binding limit and a limit of eight expressions per chain.

Binding validation still checks the original intermediate lengths and chunk boundaries. Removing a float32 store can change rounding on some devices. Compare numerical tolerances and run the benchmark below before enabling this on a production workload.

## Reusing an executable[​](#reusing-an-executable "Direct link to Reusing an executable")

Semantic compilation checks declarations and creates expression kernels. The first invocation supplies concrete vector shapes. WebGPU then lowers the program, compiles the commands and allocates scratch. Subsequent compatible invocations can reuse that work. Each run still records commands into a fresh encoder and returns independent results unless you supply output targets.

| Change between invocations                                                                  | What to expect                               |
| ------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Different scalar, same input names and layout                                               | Update the parameter data on the device      |
| New input buffer or output target with compatible views                                     | Rebind the current buffers at encode time    |
| Different length, chunk boundaries, row layout or byte offset                               | Look up the new layout and compile on a miss |
| New whole texture with matching format, dimensions, mip count, sample count and usage       | Rebind the new texture                       |
| Another prepared invocation still holds the only specialization                             | Allocate independent scratch                 |
| Custom lowering, aliased resources, dynamic buffers, texture views or conditional execution | Use ordinary per-invocation lowering         |
| Different device                                                                            | Compile a new graph for that device          |

Expressions, fixed uploads, compatible copies, portable row operations, supported reductions, compaction, fullscreen draws and fixed-count loops can reuse commands. Explicit render callbacks opt in with [reusable](https://luma.gl/next/docs/packages/graph/api/gpu-graph-executable.md#reusing-render-nodes). State vectors and whole textures are rebound for each invocation. The cache does not own your inputs or selected outputs. Aliased texture allocations, subresource views and unsupported layouts take the ordinary lowering path.

Each stage retains one idle specialization by default. Set `maxCachedExecutables` to two for workloads that alternate between two shapes. The least recently released entry is evicted first. The limit counts idle layouts per stage, excluding active preparations. Zero disables reuse. Larger limits can retain more scratch until `clearCache()` or destruction.

Use `maxCachedTransientBytes` to cap the estimated physical buffer and texture storage in each stage's idle cache. For example, `{maxCachedExecutables: 4, maxCachedTransientBytes: 64 * 1024 * 1024}` keeps up to four layouts within 64 MiB. A larger frame can still run. Its executable is released after use without evicting the smaller layouts. The byte limit defaults to unlimited and excludes active invocations, persistent instances, caller resources, pipelines and driver overhead. Inspect `inspectCompiledGPUGraph(compiled).cache?.transientBytes` to check the local idle estimate.

Private texture outputs of copies and fullscreen draws now use the same command lifetime analysis as scratch buffers, including in graphs with vector operations. Two compatible textures can share storage when the last use of one precedes the first use of the other. Selecting an intermediate keeps its storage independent. On a cache hit, the executable still owns its scratch textures. Call `clearCache()` to release idle resources while keeping selected outputs alive.

```
import {runGPUGraphWithReport} from '@luma.gl/graph/api';



const compiledGraph = graph.compile(device, {

  outputs: {result: {type: 'vector', format: 'float32'}}

});

try {

  for (const values of batches) {

    const {outputs, report} = await runGPUGraphWithReport(compiledGraph, {inputs: {values}});

    try {

      for (const stage of report.stages) {

        if (stage.location === 'gpu') {

          console.log(stage.cacheStatus, stage.preparationMilliseconds);

        }

      }

    } finally {

      outputs.result.destroy();

    }

  }

  compiledGraph.clearCache();

} finally {

  compiledGraph.destroy();

}
```

Read `cacheStatus` on a prepared execution or GPU stage. A **miss** means there was no idle entry. A **hit** reuses a compatible one. **layout-change** means no idle entry matched the new layout. Read `stage.cacheReason` for the matching rule or bypass reason. **bypass** means the stage uses ordinary lowering. `report.commandGraphCompilationCount` counts actual compilations across the entire run. A hit can reduce that count to zero while `report.submissionCount` remains one.

`inspectCompiledGPUGraph(compiled).cache` reports the local idle cache capacity, idle layout count, physical transient bytes, cumulative hits, misses, bypasses and capacity evictions. Misses include layout changes. Clearing the cache releases idle storage and preserves counters. Active invocations and persistent instances own their storage separately. In a mixed program, each GPU region has its own cache. Use the stage reports to see which regions recompiled after a CPU callback changed the shape of its result.

### Resource lifetimes[​](#resource-lifetimes "Direct link to Resource lifetimes")

1. Bind the current inputs and optional targets with `createInvocation()`.
2. Call `encode()` once. Keep the prepared execution alive until you submit the work or abandon the encoder.
3. Call `execution.destroy()` to return eligible scratch to the cache. This leaves the selected results alive.
4. Destroy graph-allocated results when their consumers finish. The application keeps ownership of borrowed targets.
5. Use `compiledGraph.clearCache()` to release idle storage under memory pressure. Active executions retain their scratch. `compiledGraph.destroy()` also frees kernels and prevents further encoding.

### Measuring preparation[​](#measuring-preparation "Direct link to Measuring preparation")

Run the opt-in benchmark from the repository root.

```
LUMA_TEST_BROWSER_BENCHMARKS=true yarn vitest run --project headless modules/graph/test/api/graph/gpu-expression-reuse-benchmark.spec.ts --reporter=verbose --silent=false
```

It compares a cleared cache with a warm one for 1,024 and 262,144 rows. Both paths reuse the same kernels and output target, vary a scalar and verify a read-back value after each submission. The reported median covers 30 batches after five warmups. Each batch times 20 prepare and release cycles, including cache eviction for the cold path. GPU work and verification reads fall outside this interval. The test asserts compilation counts and correctness without imposing a machine-specific timing threshold.

The second benchmark compares fusion on and off at both sizes with one and four chunks, a cold or warm cache and a GPU or CPU result. It reports median preparation, encoding and wall times for ten unprofiled runs after two warmups. Three separate profiled runs supply median GPU time when timestamps are available. A null GPU time means no measurement. Host timers can round short intervals to zero. CPU results include readback in wall time. GPU results can return before the GPU completes. Compare like residencies and report the browser and adapter with any measurements.

## From operations to WebGPU commands[​](#from-operations-to-webgpu-commands "Direct link to From operations to WebGPU commands")

A single operation, such as sparse matrix-vector multiplication, can require several dispatches. The WebGPU compiler translates the operations into a `GPUCommandGraph` containing compute, render, and copy passes. This translation is called [lowering](https://luma.gl/next/docs/packages/graph/api/gpu-graph-lowering.md).

Use `GPUGraphCompiler` directly when you need to supply concrete compiler bindings or inspect the generated commands. The compilation result exposes the command graph and a report linking commands to the operations that produced them.

```
const compilation = new GPUGraphCompiler(device).compile(graph, bindings);

const commandGraph = compilation.graph;

const decisions = compilation.lowering.decisions;
```

## Explicit compiler declarations[​](#explicit-compiler-declarations "Direct link to Explicit compiler declarations")

Use the compiler declaration methods `graph.compiler.scalar(name, format)`, `graph.compiler.vector(name, format, ...)`, and `graph.compiler.texture(name, props)` when constructing a program with explicit compiler bindings. Each method adds a named declaration to this graph and returns a reference for operations. `graph.compiler.textureView(texture, props)` selects a subresource of a declared texture. The conjugate-gradient program uses explicit declarations for its solver vectors and iteration scalars. A sparse matrix-vector product uses a `GPUGraphCSRMatrix` to group the row offsets, column indices, and values consumed by `gpuSparseMatVec`.

For reusable application graphs, declare external inputs with `addInput` and mutable vectors with `addState`. An operation's contract declares its results. See [Graph inputs, results, and state](https://luma.gl/next/docs/packages/graph/api/gpu-graph-values.md).

### Vector bindings and chunk topology[​](#vector-bindings-and-chunk-topology "Direct link to Vector bindings and chunk topology")

A `GPUData` describes one physical chunk. A `GPUVector` is an ordered logical sequence of chunks. `GPUGraphVector` declares its logical format and length, plus optional `chunkLengths` when the application needs a particular partition. A single chunk follows the same compilation path.

```
const input = graph.compiler.vector('input', 'float32', batch0.length + batch1.length, {external: true});

const output = graph.compiler.vector('output', 'float32', input.length, {

  chunkLengths: [batch0.length, batch1.length]

});

const compilation = new GPUGraphCompiler(device).compile(graph, {

  vectors: {input: [batch0, batch1]} // Existing GPUData chunks; no upload or concatenation.

});

const chunks = compilation.vectors.get(input.id)!.chunks;

// Each descriptor has offset (logical rows), length, and data (a physical GPUGraphDataView).
```

Bindings accept a `GPUVectorLike` (including `GPUVector`), a single `GPUData`, or a readonly `GPUData[]`. Raw `Buffer` bindings must be wrapped in `GPUData` with explicit format and layout. Import preserves physical buffers, byte offsets, row strides, empty chunks, and source order. Shared physical buffers share graph hazard tracking. Imports borrow storage; destroying a compiled program does not destroy the source.

Both `GPUVector.chunks` and `GPUGraphVectorView.chunks` use the same metadata definition. A descriptor's `data` holds canonical physical format, byte offset, byte stride and row payload size. Compiler bindings snapshot the current source chunks; later appends require recompilation to participate.

`resolveVector()` and `compilation.vectors` always return `GPUGraphVectorView`. Explicit transient `chunkLengths` are retained; otherwise the compiler partitions transients to fit the device's storage-buffer binding capacity. External bindings must match logical format and length, and must match explicit chunk lengths when supplied. They are never repacked to satisfy a declaration.

MADD intersects source and destination chunk boundaries through borrowed views. Dot product sums chunk partials into one scalar, resetting the result on every invocation. These lowerings retain per-node dispatch geometry for GPU predicates. Neither requires matching source batches or a contiguous copy. Current numeric kernels require packed float32 rows; strided layout can be bound and inspected but is rejected by kernels that do not support it.

CSR SpMV resolves all operands as graph vectors. Row offsets, nonzero columns/values, the dense input, and output may have independent chunk boundaries. Cross-chunk rows use global indices; source buffers remain borrowed, long-row scratch is bounded, and GPU predicates retain each node's exact dispatch geometry. See the individual operation contracts for specialized domain constraints and performance costs.

### Shared vector shape[​](#shared-vector-shape "Direct link to Shared vector shape")

`GPUVectorLike<Format, Data>` is the structural, read-only contract for an ordered vector. Its required fields are `length` and `data`; `format` can be inferred from nonempty chunks. Optional aggregate metadata is inferred during graph import. `GPUVector` and `GPUGraphVectorView` implement this contract using their respective physical and graph-managed chunk types. It carries no allocation or destruction methods, so other implementations do not need to subclass `GPUVector`.

WebGPU graph bindings accept structural vectors whose chunks are `GPUData`, without creating an intermediate `GPUVector` wrapper:

```
compiler.compile(graph, {

  vectors: {input: {format: 'float32', length: 5, data: inputChunks}}

});
```

`GPUVectorInput` names the shared storage input union in `@luma.gl/graph/api`; there is no program-specific vector-binding type. `GPUGraphBindings` is only a TypeScript object type for the named bindings, not a runtime wrapper. `GPUGraphVector` remains a symbolic declaration: it can describe transient storage before a device or buffer exists. Keeping this declaration separate avoids adding program identity, external-binding flags, or compiler allocation state to ordinary `GPUVector` instances.

## Buffer and texture management[​](#buffer-and-texture-management "Direct link to Buffer and texture management")

See [Buffers and textures](https://luma.gl/next/docs/packages/graph/gpu-primitives/resources.md) for logical values, views, imported and transient ownership, hazard tracking, history, resizing, and encoding contracts.

`graph.compiler.texture(id, props)` declares logical texture storage using the graph texture descriptor fields plus `external`. `graph.compiler.textureView(texture, props)` selects subresources without allocating storage. `GPUGraphCompiler.compile()` accepts optional `textures` defaults; imported textures may also be supplied when encoding. `compilation.textures` exposes logical graph texture handles. Custom lowerers resolve storage with `resolveTexture()` and views with `resolveTextureView()`.

`CompiledGPUGraph.createState()` creates a `GPUGraphState` with explicit borrowing or copying, reset, and destruction. See [Mutable graph state](https://luma.gl/next/docs/packages/graph/api/gpu-graph-state.md).

Reusable `compile(device)` programs also support named texture inputs and operation-produced texture results. See [texture values and execution bindings](https://luma.gl/next/docs/packages/graph/api/gpu-graph-textures.md).

## Adapting command node producers[​](#adapting-command-node-producers "Direct link to Adapting command node producers")

`gpuCommand` gives a command-node producer a logical value contract and named ports. The contract declares reads, writes, output types, and shapes for planning. The factory receives resources resolved for each execution, including the chunk boundaries produced by preceding CPU operations.

```
import {gpuCommand} from '@luma.gl/graph/api';

import {GPUScan} from '@luma.gl/graph/gpu-primitives';



program.add(gpuCommand, {

  id: 'prefixes',

  ports: {input: 'values', output: 'prefixes'},

  contract: {

    outputs: {prefixes: {type: 'vector', format: 'uint32'}},

    values: [

      {value: 'values', access: 'read'},

      {value: 'prefixes', access: 'write', shape: {like: 'values'}}

    ]

  },

  createNodes: ({resolveVector}) => new GPUScan({

    input: resolveVector<'uint32'>('input'),

    output: resolveVector<'uint32'>('output')

  })

});
```

Factories can return a producer, concrete nodes, or nested groups accepted by `GPUCommandGraph.add`. Port names are local to the operation. Every port maps to a value declared in the contract. Use `resolveScalar`, `resolveVector`, `resolveTexture`, or `resolveTextureView` with a port name. The resolved format must match the producer's input contract. The normal command graph checks resource ownership and hazards, and preserves vector chunk boundaries.

## Check the device before allocating resources[​](#check-the-device-before-allocating-resources "Direct link to Check the device before allocating resources")

Pass the device as the optional third argument to `validateGPUGraph`. The second argument uses the compiler's binding groups (`vectors`, `scalars` and `textures`). For a self-contained graph that uploads its own inputs, use an empty object.

```
import {validateGPUGraph} from '@luma.gl/graph/api';



const report = validateGPUGraph(graph, {}, device);

if (!report.valid) {

  for (const issue of report.issues) {

    console.warn(issue.code, issue.operationId ?? issue.valueId, issue.message);

  }

}
```

Device checks include backend implementations on configured operations, declared features, fixed texture extents and formats, resource ownership and device loss. The check does not create shaders, allocate GPU resources or invoke render callbacks. Dynamic extents, packed binding sizes, custom lowerings and shader compatibility still require compilation or preparation. Omit the device for declaration checks alone.

Choose the fallback explicitly. For example, if WebGL reports `missing-backend` for a reduction, choose a WebGPU device or supply an application-specific implementation. The validator performs no readback or backend switch.

After `device-lost`, stop issuing frames and dispose of invocations, persistent executables, incremental caches and compiled programs. Keep the logical graph and the source data needed to recreate inputs. Create a replacement device, upload fresh resources, recreate state and any captured render dependencies, and compile again. Discard unsubmitted work. GPU-only state requires a checkpoint or recomputation.
