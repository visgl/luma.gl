# @luma.gl/graph/api/diagnostics

Inspect a compiled graph with `inspectGPUGraphCompilation`. Observe command encodings with `GPUCommandGraphInspector`, capture buffers with `GPUBufferCapture`, and tune kernel selection with `GPUCommandGraphAutotuner`.

## Trace one execution[​](#trace-one-execution "Direct link to Trace one execution")

Use `compiled.inspect()` for the schedule without running it. Use `compiled.runWithReport()` to observe the transfers, cache decisions and commands for actual inputs. See [Compiling GPU Graphs](https://luma.gl/next/docs/packages/graph/api/gpu-graph-compilation.md) for execution and cleanup.

### Explain a plan or run[​](#explain-a-plan-or-run "Direct link to Explain a plan or run")

Import `explainGPUGraph` and `traceGPUGraphOperation` from `@luma.gl/graph/api/diagnostics`. The formatter returns plain text and does no GPU work. Give it the snapshot that answers your question.

| Call                                    | What it explains                                                                                |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `explainGPUGraph(compiled.inspect())`   | Planned CPU and GPU regions, fusion decisions and expected transfers assuming GPU vector inputs |
| `explainGPUGraph(invocation.inspect())` | Bound commands in execution order, backend choices, cache status and transient capacity         |
| `explainGPUGraph(report)`               | Observed stages, submission and compilation counts, transfer reasons and actual byte counts     |

For example, selecting a three-row float32 result on the CPU can produce `readback result · CPU output` in the plan and `readback result · 12 B · CPU output` in the report. Passing a CPU vector can also introduce an upload that the plan did not predict.

### Locate a missing dispatch[​](#locate-a-missing-dispatch "Direct link to Locate a missing dispatch")

For a GPU stage in the report, call `traceGPUGraphOperation(stage, 'double')` with the authored operation ID. If the compiler fused `double` into `increment` and then into `halve`, the trace's `target` is `halve`. Its `commands` list contains the commands implementing that target in execution order. Selecting an intermediate as a result can block fusion. Check `fusion` for the reason. An unknown ID has no matching commands or decisions. The formatter omits shader source. The trace exposes the original lowering decisions, which can include shader text.

For each GPU stage, match `stage.lowering.nodes[].operationPath` to the authored operation. Look up its `operationId` in `stage.lowering.decisions` to explain the backend choice. Expression and fullscreen decisions can include `shaderSource` with generated WGSL. A decision may have no shader, and several decisions can describe one operation. Filter source text before logging reports if expressions contain proprietary code.

[GPU Graph Studio](https://github.com/visgl/luma.gl/tree/master/examples/v10/gpu-graph-studio) connects these fields to editable graphs, the rendered result and explicit value sampling.

## Follow a resource across commands[​](#follow-a-resource-across-commands "Direct link to Follow a resource across commands")

Read `stage.memory.nodeOrder` and `stage.memory.resourceLifetimes` together. Each referenced buffer or texture reports a logical ID, kind, byte length and inclusive zero-based `firstUse` and `lastUse` indices. A retained resource can cover all commands in a multi-pass operation. Two transients with the same `allocation` use one physical slot at disjoint times. Slot names are local to the stage. Imports lack a slot and include caller bindings and graph results allocated outside the command graph.

For example, a 64-byte scratch buffer used at command 0 can share a 128-byte allocation with another 128-byte buffer used at commands 1 and 2. The logical total is 192 bytes and the peak live size is 128 bytes. If both are used at command 1 their intervals overlap, so they require separate allocations.

`peakLiveTransientBytes` sums live logical transient capacities at the busiest command. `physicalTransientResourceBytes` includes the full capacities of all allocated slots, including idle space. Texture sizes are estimates. Neither number measures total GPU memory or includes resources managed outside the command graph.
