# Persistent GPU Graph execution

Use a `GPUGraphExecutable` when the same calculation runs every frame and the shapes stay fixed. The graph can change scalar parameters, read evolving state and write new values into the same GPU buffers. The application can feed those buffers directly to a draw.

| What changes                                                   | Entry point                           | Result lifetime                                    |
| -------------------------------------------------------------- | ------------------------------------- | -------------------------------------------------- |
| Shape, CPU work or readback requirements                       | `await compiled.run(bindings)`        | Caller owns newly returned results                 |
| Each invocation needs independent scratch or a separate result | `compiled.createInvocation(bindings)` | Caller keeps results after invocation disposal     |
| Scalar values or compatible GPU resources                      | `compiled.instantiate(bindings)`      | Executable keeps its own results until destruction |

The compiled graph's idle cache serves `run()` and `createInvocation()`. Each executable owns its schedule independently. `clearCache()` and `maxCachedExecutables: 0` have no effect on a live executable. Repeated submission still records WebGPU commands each time.

## Compile once and change a scalar[​](#compile-once-and-change-a-scalar "Direct link to Compile once and change a scalar")

Assume `device` is a WebGPU device and `values` is a `GPUVector<'float32'>`. Declare inputs in the constructor so TypeScript can check parameter names and distinguish them from buffers.

```
import {GPUGraph, gpuExpression} from '@luma.gl/graph/api';



const graph = new GPUGraph({

  inputs: {

    values: {type: 'vector', format: 'float32'},

    scale: {type: 'scalar', format: 'float32'}

  }

});

graph.add(gpuExpression, {output: 'result', expression: 'values * scale'});

const compiled = graph.compile(device, {

  outputs: {result: {type: 'vector', format: 'float32'}}

});

try {

  const executable = compiled.instantiate({inputs: {values, scale: 1}});

  try {

    const result = executable.outputs.result;

    executable.execute();

    executable.resetStats();

    for (let frame = 1; frame <= 60; frame++) {

      executable.execute({scale: frame / 60});

    }

    console.log(result === executable.outputs.result, executable.getStats());

  } finally {

    executable.destroy();

  }

} finally {

  compiled.destroy();

}
```

`execute()` records and submits once, returning synchronously. The GPU may still be running. Queue a consumer after the producer or explicitly await a readback to observe results on the CPU. The loop overwrites one output sixty times. To preserve earlier values, copy them in order or supply separate output targets. The program must outlive every executable it created.

## Combine compute and drawing[​](#combine-compute-and-drawing "Direct link to Combine compute and drawing")

For a compiled program with the same inputs and result, record a calculation and its consumer in the same encoder. See [Draw GPU Graph outputs](https://luma.gl/next/docs/packages/engine/api/model.md#draw-gpu-graph-outputs) for a Model example that follows target replacements. Here `addDownstreamCommands` records the application's draw.

```
const executable = compiledGraph.instantiate({inputs: {values, scale: 1}});

const commands = device.createCommandEncoder();

try {

  executable.update({scale: 2});

  executable.encode(commands);

  addDownstreamCommands(commands, executable.outputs.result);

  executable.update({scale: 3});

  executable.encode(commands);

  addDownstreamCommands(commands, executable.outputs.result);

  device.submit(commands.finish());

} finally {

  commands.destroy();

  executable.destroy();

}
```

`update()` validates a scalar patch and stages it on the host. A later update wins for the same name before encoding. The runtime packs changed inputs into a shared upload. Repeating the same 32-bit representation requires no write. Each encoding observes its own parameters, even when another encoder submits first. Distinct revisions held by unsubmitted work can grow the staging pool. Slots become reusable after submission or abandonment.

`encode()` returns a command encoding with diagnostics. It leaves finishing and submission to the caller. Keep the executable, program, state and all referenced buffers and textures alive through submission. Destroy an abandoned encoder or its finished command buffer. Discard an encoder after a recording failure. Application submission order determines the order of changes to shared state. Use independent executables or invocations for independent scratch.

## Replace resources without recompilation[​](#replace-resources-without-recompilation "Direct link to Replace resources without recompilation")

```
const executable = compiledGraph.instantiate({inputs: {values, scale: 1}});

try {

  executable.rebind({

    inputs: {values: samples},

    outputTargets: {result: destinationVector}

  });

  executable.execute({scale: 0.5});

} finally {

  executable.destroy();

}
```

A failed patch leaves the previous binding set intact. Supply resources on the same device, with compatible usage, formats, lengths, offsets, strides and chunk boundaries. Whole textures must match the original descriptor. To resize, create a new executable or use `run()`. Keep the layout and backing storage of each bound vector fixed. Mutable state stays attached to the instance. Do not replace it as an output target.

Inputs, caller-provided targets and state stay caller-owned. Automatically allocated results belong to the executable, including those replaced by a later target. Destruction releases these allocations and scratch. Destroy retained state separately after releasing all users.

## Inspect and measure[​](#inspect-and-measure "Direct link to Inspect and measure")

* `inspect()` returns the persistent execution mode, lowering decisions, fusion decisions and the physical command graph memory plan without submitting commands.
* `getStats()` reports successful encodings, direct submissions, command graph compilations, committed resource patches, parameter buffers, writes and bytes, and graph readbacks. It excludes application submissions, draws outside the graph and diagnostic reads.
* `residentOutputBytes` counts backing allocations for the active outputs, including supplied targets. `residentScratchBytes` is the physical transient command graph estimate. These figures exclude staging, driver overhead and separately retained intermediate allocations.
* `resetStats()` resets counters while preserving storage, parameters and state. After warmup, check that the compilation count stays zero. For optional device timestamps, use a profiled command encoder or [runGPUGraphWithReport](https://luma.gl/next/docs/packages/graph/api/gpu-graph-compilation.md).

## Supported work[​](#supported-work "Direct link to Supported work")

Use dense, non-aliased GPU vectors with one or more chunks, scalar parameters, whole textures, expressions, fullscreen draws, immutable uploads, vector copies, fixed loops and the portable sequence, gather, segment map, extent and interleave operations. WebGPU also supports persistent compaction, grouped aggregation, reduction, multiply-add and dot product when their layouts support rebinding. Each operation must support rebinding. CPU callbacks, CPU results, subresource views, aliased or interleaved buffers, conditional scopes and custom lowerings require the ordinary execution path. A rejected instantiation never silently switches to per-frame compilation.

For a complete example, run `yarn vite examples/v10/gpu-graph-studio` and open `/orbits.html` on the printed server. [Particle orbits](https://github.com/visgl/luma.gl/blob/master/examples/v10/gpu-graph-studio/src/orbits.ts) updates the angular position of each particle, then draws the state in the same submission.

## Reusing render nodes[​](#reusing-render-nodes "Direct link to Reusing render nodes")

Set `reusable: true` in the existing `gpuRender` configuration only when the node factory and the compiled render passes can be reused for a fixed layout. The default is false. Read changing vector inputs through the supplied views at encode time. A compatible `rebind()` updates the graph imports. A captured application resource, such as a fixed offscreen target, stays attached to the specialization.

Keep captured resources live through submission and until the specialization is released. On resize, release persistent executables and clear idle entries before replacing captured targets. Leave the option off if the factory must acquire a different framebuffer every frame. The graph will report the blocking operation ID. CPU callbacks create separate regions, so a layout change downstream can leave the upstream region warm.

The [frame benchmark](https://github.com/visgl/luma.gl/blob/master/modules/graph/test/api/graph/gpu-frame-benchmark.spec.ts) uses one compiled scatterplot draw and verifies pixels while alternating the source buffer on WebGPU and WebGL 2.

## Reproduce the performance comparison[​](#reproduce-the-performance-comparison "Direct link to Reproduce the performance comparison")

Run `yarn test-browser-benchmarks modules/graph/test/api/graph/gpu-executable-benchmark.spec.ts` on a WebGPU device. The benchmark compares handwritten WebGPU, uncached and cached `run()`, persistent execution and persistent execution with fusion enabled. It covers one and two operations, a 20-operation chain, 100 independent outputs, four chunks and alternating input buffers. It verifies outputs outside the timing interval.

The benchmark reports setup and instantiation separately. Median and p95 measure per-submission host time in batches after three warmup batches. The queue drains between batches. Small differences near the browser clock resolution are inconclusive. Use the companion `gpu-expression-reuse-benchmark.spec.ts` for preparation, encoding and optional GPU timestamps. A shorter submission time alone does not establish a GPU speedup.
