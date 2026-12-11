
import {GPUOperationContract} from '@site/src/components/docs/gpu-operation-contract';

# GPU Graph control flow

## Overview

Use `graph.if(predicate, body)` to guard a sequence of operations and
`graph.loop(options, body)` to repeat one. A body receives a `GPUGraphScope` with
the same `add`, `if`, and `loop` methods as the graph. Return the scope to capture
its steps. Each control-flow method returns the enclosing graph or scope for chaining.

```ts
const graph = new GPUGraph();
const active = graph.compiler.scalar('active', 'uint32');
const ready = graph.compiler.scalar('ready', 'uint32');
const keepGoing = {id: 'active', source: 'gpu' as const, value: active};
const hasUpdate = {id: 'ready', source: 'gpu' as const, value: ready};

graph
  .add(gpuScalarLiteral, {output: active, value: 1})
  .add(gpuScalarLiteral, {output: ready, value: 1})
  .loop({id: 'solve', predicate: keepGoing, maximumIterations: 20}, scope =>
    scope.if(hasUpdate, branch =>
      branch.add(gpuScalarLiteral, {output: active, value: 0})
    )
  );
```

The branch clears `active` when `ready` is nonzero, so the next iteration stops.
The body callbacks run once when you add the control flow. During execution, the GPU
evaluates the predicates and runs the captured steps. Use named resources from the
enclosing graph inside any nested scope.

### Build a body separately

Use `graph.createScope()` to assemble a detached scope. Pass it to `if()` or `loop()`
directly, or add it to the graph as a named group. Each use captures the steps present at
that moment. Additional calls to `body.add()` affect subsequent captures. Create the
scope from the same graph that will use it.

```ts
const body = graph.createScope({id: 'update'}).add(gpuScalarLiteral, {
  output: active,
  value: 0
});

graph.if(hasUpdate, body, {id: 'apply-if-ready'});
graph.loop({id: 'repeat-update', predicate: keepGoing, maximumIterations: 4}, body);
```

<GPUOperationContract operation="gpu-control-flow-operation" />

## Predicates and iteration bounds

A `GPUGraphPredicate` references a logical `uint32` scalar. Zero is false and any
nonzero value is true. An optional `expression` describes the condition in reports.

```ts
const active = graph.compiler.scalar('active', 'uint32');
const keepGoing = {
  id: 'residual-above-tolerance',
  source: 'gpu' as const,
  value: active,
  expression: 'residualSquared > toleranceSquared'
};
```

Every loop requires a positive `maximumIterations`. Use `minimumIterations` for
iterations that must execute before the predicate is tested. Omit the predicate
to execute the bounded body a fixed number of times. For a convergence loop, update
the predicate's scalar inside the body so the next iteration can see the new result.

## Expressions and fullscreen passes

| WebGPU operation | Fixed-count loop | Conditional or zero-minimum predicated loop |
| --- | --- | --- |
| Vector expression | Infer the result shape from the inputs | Supply an initialized vector target |
| Scalar expression | Available to later operations | Use a vector target or an explicit scalar operation instead |
| Fullscreen draw | Infer the color attachment from its descriptor | Supply an initialized color target |
| Arbitrary copies | Supported | No general GPU predicate for copy commands |
| CPU callback | Unsupported | Unsupported |

This matrix applies to the reusable WebGPU `GPUGraph`. Keep CPU callbacks and CPU
bindings outside control flow. `GPUSimpleGraph` does not implement these scopes.

### Carry state through fixed iterations

A fixed loop always executes at least once. Write a fresh intermediate, then copy it
into mutable state for the next iteration. The following loop multiplies every position
by eight and retains the original chunk layout.

```ts
import {GPUGraph, gpuCopy, gpuExpression} from '@luma.gl/graph/api';

const graph = new GPUGraph();
graph.addState('positions', {type: 'vector', format: 'float32x2'});
graph.loop({id: 'integrate', maximumIterations: 3}, body =>
  body.add(gpuExpression, {output: 'next', expression: 'positions * 2'})
      .add(gpuCopy, {input: 'next', target: 'positions'})
);
const compiled = graph.compile(device, {outputs: []});
try {
  await compiled.run({state: {positions: initialPositions}});
} finally {
  compiled.destroy();
}
```

### Preserve a result when the branch is skipped

Select the guarded result and pass its initialized destination on every run. With
`enabled: 0`, the application sees the original destination values. A nonzero flag
writes doubled values. The source and destination must use distinct storage.

```ts
import {GPUGraph, gpuExpression} from '@luma.gl/graph/api';

const graph = new GPUGraph();
const flag = graph.addInput('enabled', {type: 'scalar', format: 'uint32'});
graph.addInput('values', {type: 'vector', format: 'float32'});
graph.if({id: 'update', source: 'gpu', value: flag}, body =>
  body.add(gpuExpression, {output: 'result', expression: 'values * 2'})
);
const compiled = graph.compile(device, {
  outputs: {result: {type: 'vector', format: 'float32'}}
});
try {
  await compiled.run({inputs: {values, enabled: 0}, outputTargets: {result: destinationVector}});
} finally {
  compiled.destroy();
}
```

For a guarded [fullscreen pass](./gpu-fullscreen-draw-operation.md#conditional-rendering)
use the same target pattern with a renderable texture. The generated shader discards
fragments when any enclosing predicate is false. A loop with `minimumIterations: 1`
initializes its output before testing the guard unless an outer branch can skip the loop.

## Lowering and inspection

On WebGPU, fixed-count loops expand into a bounded sequence of commands. For an
`if` or a loop with a predicate, the compiler gates eligible compute commands with
GPU-written indirect arguments. Each gated command needs exact dispatch geometry.
See [WebGPU runtime control](/docs/packages/graph/gpu-primitives/webgpu-runtime-control)
for the execution contract.

The graph's operation tree retains the branch or loop and its captured children. The
lowering report links any expanded command nodes to that semantic path. Set an
explicit `id` on important branches and loops so reports identify them by name.
