
# @luma.gl/graph/api

Use [GPUData](gpu-data.mdx) and [GPUVector](gpu-vector.mdx) for buffer-backed values. Organize vectors into columns and preserve batch boundaries with [GPU tables](tables.mdx).

[DynamicBuffer](dynamic-buffer.md) and [DynamicTexture](dynamic-texture.md) wrap core resources whose backing allocation can change. Dynamic textures can also initialize from asynchronous image data.

Import `GPUGraph` and operations such as `gpuExpression` here to declare inputs, compose operations, and compile a reusable graph. Use the same entry when writing a [custom operation lowering](gpu-operation.md) or working
directly with command passes, resource handles, and scheduling. A lowering can implement one
logical operation as several physical passes.

For an overview of graph inputs, operations, and control flow, start with the [GPU Graph guide](gpu-graph.md). The [getting started tutorial](getting-started.md) walks through compiling and running a graph.
For stable GPU workloads, [instantiate a persistent executable](./gpu-graph-executable.md).
Use `run()` for graph-managed submission. When `compiledGraph.supportsCallerOwnedEncoding`
is true, use `createInvocation()` to append commands to your own encoder.

For standalone compute or render work, this entry also exports [kernels and execution helpers](kernels.md), including `Kernel`, `RenderKernel`, and `GPUReadbackRing`.

## Backend support

Choose a device before calling `graph.compile(device)`. GPUGraph uses the device you pass.
A missing implementation fails compilation. The graph never switches devices or inserts a CPU
fallback. This table covers GPUGraph. [GPUSimpleGraph](../gpu-simple-graph/README.md) has its
own evaluator and coverage.

The columns describe whether a graph can use each operation on the selected device.
**Limited** means only the cases in Comments are supported. **Host** means the scheduler runs
a JavaScript callback on the CPU.

| Operation | WebGPU | WebGL 2 | Comments |
| --- | --- | --- | --- |
| [`gpuUpload`](./gpu-transfer-operations.md#upload) | Yes | Yes | Uploads packed vector chunks without merging them. |
| [`gpuCopy`](./gpu-transfer-operations.md#copy) | Yes | Limited | WebGL supports vectors. Graph texture copies require WebGPU to preserve mip and layer selection. |
| [`gpuExpression`](./gpu-expression-operation.md) | Yes | Limited | WebGL accepts one float32 vector, numeric literals, negation and basic arithmetic. |
| [`gpuDrawFullscreen`](./gpu-fullscreen-draw-operation.md) | Yes | No | Runs a WGSL fragment shader over textures. |
| [`gpuCompact`](./gpu-compaction-operation.md) | Yes | No | Compacts unsigned 32-bit values. |
| [`gpuMultiplyAdd`](./gpu-operation.md#compiler-operations) | Yes | No | Multiplies a float32 vector by a scalar and adds a vector. |
| [`gpuDotProduct`](./gpu-operation.md#compiler-operations) | Yes | No | Reduces two float32 vectors to one scalar. |
| [`gpuGroupAggregate`](./gpu-operation.md#compiler-operations) | Yes | No | Groups by dense unsigned keys. |
| [`gpuReduce`](./gpu-operation.md#compiler-operations) | Yes | No | Reduces a numeric vector. |
| [`gpuSparseMatVec`](./gpu-operation.md#compiler-operations) | Yes | No | Multiplies a compressed sparse row matrix by a vector. |
| [`gpuScalarArithmetic`](./gpu-operation.md#compiler-operations) | Yes | No | Computes a scalar result. |
| [`gpuScalarCompare`](./gpu-operation.md#compiler-operations) | Yes | No | Produces an unsigned scalar predicate. |
| [`gpuScalarLiteral`](./gpu-operation.md#compiler-operations) | Yes | No | Writes a constant into scalar storage. |
| [`gpuCommand`](./gpu-operation.md#compiler-operations) | Yes | No | Supplies explicit command nodes. |
| [`gpuRender`](./gpu-operation.md#compiler-operations) | Yes | No | Contributes explicit render passes. |
| [`cpuCallback`](./data-flow.md#stage-boundaries) | Host | No | Introduces a CPU stage and any transfers needed for its inputs or outputs. |

For WebGL 2, use GPU-resident vector inputs or explicit uploads. Draws execute while encoding,
so abandoning an encoder cannot undo a draw.

## Related imports

- [`@luma.gl/graph/api/diagnostics`](diagnostics.md) Inspect a compiled graph with `inspectGPUGraphCompilation`. Observe command encodings with `GPUCommandGraphInspector`, capture buffers with `GPUBufferCapture`, and tune kernel selection with `GPUCommandGraphAutotuner`.
