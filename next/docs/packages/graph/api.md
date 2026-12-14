# @luma.gl/graph/api

Use [GPUData](https://luma.gl/next/docs/packages/graph/api/gpu-data.md) and [GPUVector](https://luma.gl/next/docs/packages/graph/api/gpu-vector.md) for buffer-backed values. Organize vectors into columns and preserve batch boundaries with [GPU tables](https://luma.gl/next/docs/packages/graph/api/tables.md).

Use [`GPUScene`](https://luma.gl/next/docs/packages/graph/gpu-scene/scene-api.md) for GPU-resident scene records. The [scene adapters](https://luma.gl/next/docs/packages/graph/gpu-scene/gpu-scene-adapters.md) accept CPU hierarchies and GPU tables. Import these helpers from `@luma.gl/graph/api`.

For renderers that need a preparation pass, extend `GPURenderable` and implement `predraw(commandEncoder)` and `draw(...args)`. Override `drawBatches(...args)` when the renderer handles multiple batches separately.

[DynamicBuffer](https://luma.gl/next/docs/packages/graph/api/dynamic-buffer.md) and [DynamicTexture](https://luma.gl/next/docs/packages/graph/api/dynamic-texture.md) wrap core resources whose backing allocation can change. Dynamic textures can also initialize from asynchronous image data.

Import `GPUGraph` and operations such as `gpuExpression` here to declare inputs, compose operations, and compile a reusable graph. Use the same entry when writing a [custom operation lowering](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md) or working directly with command passes, resource handles, and scheduling. A lowering can implement one logical operation as several physical passes.

For an overview of graph inputs, operations, and control flow, start with the [GPU Graph guide](https://luma.gl/next/docs/packages/graph/api/gpu-graph.md). The [getting started tutorial](https://luma.gl/next/docs/packages/graph/api/getting-started.md) walks through compiling and running a graph. For stable GPU workloads, [instantiate a persistent executable](https://luma.gl/next/docs/packages/graph/api/gpu-graph-executable.md). Use `run()` for graph-managed submission. When `compiledGraph.supportsCallerOwnedEncoding` is true, use `createInvocation()` to append commands to your own encoder.

For standalone compute or render work, this entry also exports [kernels and execution helpers](https://luma.gl/next/docs/packages/graph/api/kernels.md), including `Kernel`, `RenderKernel`, and `GPUReadbackRing`.

## Backend support[​](#backend-support "Direct link to Backend support")

Choose a device before calling `graph.compile(device)`. GPUGraph uses the device you pass. A missing implementation fails compilation. The graph never switches devices or inserts a CPU fallback.

✅ Supported · ⚠️ Limited to the cases in Comments · ❌ Unsupported · 🖥️ Runs on the CPU

| Operation                                                                                                                                   | WebGPU | WebGL 2 | Comments                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------ |
| [`gpuUpload`](https://luma.gl/next/docs/packages/graph/api/gpu-transfer-operations.md#upload)                                          | ✅     | ✅      | Uploads packed vector chunks without merging them.                                               |
| [`gpuCopy`](https://luma.gl/next/docs/packages/graph/api/gpu-transfer-operations.md#copy)                                              | ✅     | ⚠️      | WebGL supports vectors. Graph texture copies require WebGPU to preserve mip and layer selection. |
| [`gpuExpression`](https://luma.gl/next/docs/packages/graph/api/gpu-expression-operation.md)                                            | ✅     | ✅      | WebGL 2 uses transform feedback. Each distinct input consumes one vertex attribute.              |
| [`gpuExpressionFromAST`](https://luma.gl/next/docs/packages/graph/api/gpu-expression-operation.md#choosing-an-expression-import)       | ✅     | ✅      | Accepts pre-parsed expressions on either device.                                                 |
| [`gpuExpressionWebGPU`](https://luma.gl/next/docs/packages/graph/api/gpu-expression-operation.md#choosing-an-expression-import)        | ✅     | ❌      | Accepts strings and syntax trees on WebGPU.                                                      |
| [`gpuExpressionFromASTWebGPU`](https://luma.gl/next/docs/packages/graph/api/gpu-expression-operation.md#choosing-an-expression-import) | ✅     | ❌      | Accepts pre-parsed expressions on WebGPU.                                                        |
| [`gpuDrawFullscreen`](https://luma.gl/next/docs/packages/graph/api/gpu-fullscreen-draw-operation.md)                                   | ✅     | ❌      | Runs a WGSL fragment shader over textures.                                                       |
| [`gpuCompact`](https://luma.gl/next/docs/packages/graph/api/gpu-compaction-operation.md)                                               | ✅     | ❌      | Compacts unsigned 32-bit values.                                                                 |
| [`gpuMultiplyAdd`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                  | ✅     | ❌      | Multiplies a float32 vector by a scalar and adds a vector.                                       |
| [`gpuDotProduct`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                   | ✅     | ❌      | Reduces two float32 vectors to one scalar.                                                       |
| [`gpuGroupAggregate`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                               | ✅     | ❌      | Groups by dense unsigned keys.                                                                   |
| [`gpuReduce`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                       | ✅     | ❌      | Reduces a numeric vector.                                                                        |
| [`gpuSparseMatVec`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                 | ✅     | ❌      | Multiplies a compressed sparse row matrix by a vector.                                           |
| [`gpuScalarArithmetic`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                             | ✅     | ❌      | Computes a scalar result.                                                                        |
| [`gpuScalarCompare`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                | ✅     | ❌      | Produces an unsigned scalar predicate.                                                           |
| [`gpuScalarLiteral`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                | ✅     | ❌      | Writes a constant into scalar storage.                                                           |
| [`gpuCommand`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                      | ✅     | ❌      | Supplies explicit command nodes.                                                                 |
| [`gpuRender`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations)                                       | ✅     | ✅      | Contributes explicit render passes.                                                              |
| [`cpuCallback`](https://luma.gl/next/docs/packages/graph/api/data-flow.md#stage-boundaries)                                            | 🖥️     | 🖥️      | Transfers data at CPU/GPU boundaries.                                                            |

See [portable row operations](https://luma.gl/next/docs/packages/graph/gpu-primitives.md#portable-row-operations) for sequence generation, gather, segment mapping and extent on both backends.

For GPU-only execution on WebGL 2, use GPU-resident vector inputs or explicit uploads. Draws execute while encoding, so abandoning an encoder cannot undo a draw.

## Diagnostics[​](#diagnostics "Direct link to Diagnostics")

Import [diagnostics](https://luma.gl/next/docs/packages/graph/api/diagnostics.md) from the same `@luma.gl/graph/api` entry point. Use `inspectGPUGraphCompilation` to inspect a compiled graph, `GPUCommandGraphInspector` to observe command encodings, and `GPUBufferCapture` to capture buffers.

For lazy column evaluation, see [GPGPU](https://luma.gl/next/docs/packages/graph/gpgpu.md).
