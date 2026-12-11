# @luma.gl/graph/api/diagnostics

Inspect a compiled graph with `inspectGPUGraphCompilation`. Observe command encodings with `GPUCommandGraphInspector`, capture buffers with `GPUBufferCapture`, and tune kernel selection with `GPUCommandGraphAutotuner`.

## Trace one execution[​](#trace-one-execution "Direct link to Trace one execution")

Use `compiled.inspect()` for the schedule without running it. Use `compiled.runWithReport()` to observe the transfers, cache decisions and commands for actual inputs. See [Compiling GPU Graphs](https://luma.gl/next/docs/packages/graph/api/gpu-graph-compilation.md) for execution and cleanup.

For each GPU stage, match `stage.lowering.nodes[].operationPath` to the authored operation. Look up its `operationId` in `stage.lowering.decisions` to explain the backend choice. Expression and fullscreen decisions can include `shaderSource` with generated WGSL. A decision may have no shader, and several decisions can describe one operation. Filter source text before logging reports if expressions contain proprietary code.

[GPU Graph Studio](https://github.com/visgl/luma.gl/tree/master/examples/v10/gpu-graph-studio) connects these fields to editable graphs, the rendered result and explicit value sampling.
