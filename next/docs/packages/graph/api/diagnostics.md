# GPU Graph diagnostics

Inspect a compiled graph with `inspectGPUGraphCompilation`. Observe command encodings with `GPUCommandGraphInspector`, capture buffers with `GPUBufferCapture`, and tune kernel selection with `GPUCommandGraphAutotuner`.

## Trace one execution[​](#trace-one-execution "Direct link to Trace one execution")

Use `inspectCompiledGPUGraph(compiled)` for the schedule without running it. Use `runGPUGraphWithReport(compiled, bindings)` to observe the transfers, cache decisions and commands for actual inputs. See [Compiling GPU Graphs](https://luma.gl/next/docs/packages/graph/api/gpu-graph-compilation.md) for execution and cleanup.

### Explain a plan or run[​](#explain-a-plan-or-run "Direct link to Explain a plan or run")

Import `explainGPUGraph` and `traceGPUGraphOperation` from `@luma.gl/graph/api`. The formatter returns plain text and does no GPU work. Give it the snapshot that answers your question.

| Call                                                 | What it explains                                                                                |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `explainGPUGraph(inspectCompiledGPUGraph(compiled))` | Planned CPU and GPU regions, fusion decisions and expected transfers assuming GPU vector inputs |
| `explainGPUGraph(invocation.inspect())`              | Bound commands in execution order, backend choices, cache status and transient capacity         |
| `explainGPUGraph(report)`                            | Observed stages, submission and compilation counts, transfer reasons and actual byte counts     |

For example, selecting a three-row float32 result on the CPU can produce `readback result · CPU output` in the plan and `readback result · 12 B · CPU output` in the report. Passing a CPU vector can also introduce an upload that the plan did not predict.

### Locate a missing dispatch[​](#locate-a-missing-dispatch "Direct link to Locate a missing dispatch")

For a GPU stage in the report, call `traceGPUGraphOperation(stage, 'double')` with the authored operation ID. If the compiler fused `double` into `increment` and then into `halve`, the trace's `target` is `halve`. Its `commands` list contains the commands implementing that target in execution order. Selecting an intermediate as a result can block fusion. Check `fusion` for the reason. An unknown ID has no matching commands or decisions. The formatter omits shader source. The trace exposes the original lowering decisions, which can include shader text.

For each GPU stage, match `stage.lowering.nodes[].operationPath` to the authored operation. Look up its `operationId` in `stage.lowering.decisions` to explain the backend choice. Expression and fullscreen decisions can include `shaderSource` with generated WGSL. A decision may have no shader, and several decisions can describe one operation. Filter source text before logging reports if expressions contain proprietary code.

[GPU Graph Studio](https://github.com/visgl/luma.gl/tree/master/examples/v10/gpu-graph-studio) connects these fields to editable graphs, the rendered result and explicit value sampling.

A shared expression points to its surviving producer in `trace.eliminated`. An unused expression has no replacement or commands. For an observed stage, `trace.lifetimes` lists the resources touched by the matched commands. A bound plan without encoding data cannot establish which resources those commands actually touched.

### Replay a Studio session[​](#replay-a-studio-session "Direct link to Replay a Studio session")

Run a preset, change Gain or Phase, and run it again. **Capture** saves the active recipe and up to 1,024 completed steps in this tab. **Replay** starts from the generated initial inputs and repeats each step, including state updates and profiling choices. It measures new timings. CPU and GPU tracks each start at their first measured command, so their offsets cannot establish overlap between clocks.

Capture uses the last executed formulas. Run edits before capturing them. Reset starts a new history and leaves the last capture available. Closing Studio discards the capture and stops scheduling replay work. External resources and arbitrary callbacks are outside the capture format.

## Follow a resource across commands[​](#follow-a-resource-across-commands "Direct link to Follow a resource across commands")

Read `stage.memory.nodeOrder` and `stage.memory.resourceLifetimes` together. Each referenced buffer or texture reports a logical ID, kind, byte length and inclusive zero-based `firstUse` and `lastUse` indices. A retained resource can cover all commands in a multi-pass operation. Two transients with the same `allocation` use one physical slot at disjoint times. Slot names are local to the stage. Imports lack a slot and include caller bindings and graph results allocated outside the command graph.

For example, a 64-byte scratch buffer used at command 0 can share a 128-byte allocation with another 128-byte buffer used at commands 1 and 2. The logical total is 192 bytes and the peak live size is 128 bytes. If both are used at command 1 their intervals overlap, so they require separate allocations.

`peakLiveTransientBytes` sums live logical transient capacities at the busiest command. `physicalTransientResourceBytes` includes the full capacities of all allocated slots, including idle space. Texture sizes are estimates. Neither number measures total GPU memory or includes resources managed outside the command graph.

## Benchmark a frame[​](#benchmark-a-frame "Direct link to Benchmark a frame")

Run these tests from the repository root. Pass the Vitest option before the filenames so the test runner treats them as file filters.

```
yarn test-node --no-coverage modules/graph/test/api/graph/graph-performance.node.spec.ts

yarn test-headless --no-coverage modules/graph/test/api/graph/gpu-frame-benchmark.spec.ts modules/graph/test/api/graph/gpu-webgl-calculator-benchmark.spec.ts

yarn test-browser-benchmarks modules/graph/test/api/graph/gpu-executable-benchmark.spec.ts
```

The tests attach JSON to the Vitest results. Check device availability and skips before comparing runs. The frame suite uses the following workloads.

| Workload                           | What to inspect                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| Calculator                         | Reuse with fixed input and output buffers, one dispatch or transform feedback draw |
| Particles                          | State updates and copies in queue order                                            |
| Segment expansion and interleaving | Segment lookup, gather, packed output, temporary storage and WebGL lookup textures |
| Streaming                          | Three rotating partitions of the same 4096 rows and reuse after the first cycle    |
| Scatterplot                        | Computed vertex colors consumed by an offscreen draw in the same graph             |
| Spatial filter (WebGPU)            | Coordinate mask, stable compaction, selected IDs and count                         |
| Postprocessing (WebGPU)            | Three fullscreen draws and intermediate texture lifetimes                          |
| Mixed residency (WebGPU)           | One vector upload and one terminal readback                                        |

### Interpret the measurements[​](#interpret-the-measurements "Direct link to Interpret the measurements")

* **Setup** includes semantic compilation. **Cold** is the first invocation of that program. **Warm** is the next invocation. A device may have existing pipeline cache entries. These structural samples instrument the synchronous graph compiler, default pipeline factory, device and newly created encoders and passes. Their host times include instrumentation cost. Run tests serially within a browser context. The harness restores the methods on failure.
* **Samples** are eight further calls to `runGPUGraphWithReport` without the structural counters. Preparation includes binding and any physical compilation. Encoding measures CPU work. Elapsed time includes reporting and submission. Queue completion is separate. An additional profiling run requests GPU timestamps. Missing durations mean unavailable measurements. Profiled passes can have different coalescing behavior.
* Device copy bytes count the payload of encoder buffer and color texture copies. Upload and readback bytes come from scheduler transfers. These categories can describe different steps of the same transfer. Do not sum them as total memory bandwidth. Shader memory accesses, metadata writes and driver-internal copies are outside these counters.
* Allocation counts cover calls to device buffer and texture creation during the sample. Peak stage bytes describe simultaneous logical transient storage in the largest GPU stage. They exclude imports, retained results, application allocations and driver memory.
* Pipeline requests measure synchronous default factory calls. A reused pipeline is a returned object that did not require a corresponding device pipeline creation in that sample. WebGL transform feedback contributes render passes and draws.

The WebGL calculator also runs a handwritten, prebound transform feedback program on a separate context. It compares host time per submission in batches of 16, with two warmup batches, ten measured batches and completion waits outside each timed batch. The WebGPU [executable benchmark](https://luma.gl/next/docs/packages/graph/api/gpu-graph-executable.md#reproduce-the-performance-comparison) uses a prebuilt native pipeline and bind groups. Compare strategies on the same adapter, browser and power setting. These baselines exercise different workloads across backends. Validate outputs outside the timed interval. CI checks counts and values without using absolute timings as pass criteria.
