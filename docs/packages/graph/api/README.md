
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

| Operation | WebGPU | WebGL 2 |
| --- | --- | --- |
| [`gpuUpload`](./gpu-transfer-operations.md#upload) | Packed vector chunks | Packed vector chunks |
| [`gpuCopy`](./gpu-transfer-operations.md#copy) | Vectors and textures | Vectors only |
| [`gpuExpression`](./gpu-expression-operation.md) | Numeric expressions | One float32 vector and arithmetic literals |
| [`gpuDrawFullscreen`](./gpu-fullscreen-draw-operation.md) | WGSL shader passes | Unsupported |
| [`gpuCompact`](./gpu-compaction-operation.md) | Unsigned 32-bit values | Unsupported |
| [`gpuMultiplyAdd`](./gpu-operation.md#compiler-operations) | Float32 broadcast | Unsupported |
| [`gpuDotProduct`](./gpu-operation.md#compiler-operations) | Float32 reduction | Unsupported |
| [`gpuGroupAggregate`](./gpu-operation.md#compiler-operations) | Dense unsigned keys | Unsupported |
| [`gpuReduce`](./gpu-operation.md#compiler-operations) | Numeric reductions | Unsupported |
| [`gpuSparseMatVec`](./gpu-operation.md#compiler-operations) | CSR matrices | Unsupported |
| [`gpuScalarArithmetic`](./gpu-operation.md#compiler-operations) | Scalar arithmetic | Unsupported |
| [`gpuScalarCompare`](./gpu-operation.md#compiler-operations) | Scalar comparisons | Unsupported |
| [`gpuScalarLiteral`](./gpu-operation.md#compiler-operations) | Scalar constants | Unsupported |
| [`gpuCommand`](./gpu-operation.md#compiler-operations) | Explicit command producers | Unsupported |
| [`gpuRender`](./gpu-operation.md#compiler-operations) | Explicit render passes | Unsupported |

WebGL 2 currently supports GPU-resident vector pipelines. Use explicit uploads for host data.
Host callbacks, automatic CPU results, scalar bindings, texture operations, GPU control flow
and WebGPU compute commands require WebGPU. WebGL draws execute while encoding, so abandoning
an encoder cannot undo a draw.

## Related imports

- [`@luma.gl/graph/api/diagnostics`](diagnostics.md) Inspect a compiled graph with `inspectGPUGraphCompilation`. Observe command encodings with `GPUCommandGraphInspector`, capture buffers with `GPUBufferCapture`, and tune kernel selection with `GPUCommandGraphAutotuner`.
