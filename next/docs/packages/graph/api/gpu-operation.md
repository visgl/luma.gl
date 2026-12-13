# Graph operation definitions and contracts

A `GPUGraphStep` describes logical work. Its contract identifies graph values it reads and writes and how vector output dimensions are determined. A supplied lowering turns the operation into command-graph passes. Contracts do not execute work or own GPU storage.

Operations can [define their own results](https://luma.gl/next/docs/packages/graph/api/gpu-graph-values.md#operation-defined-results), so applications declare external inputs and state rather than every intermediate. If you are new to graph execution, start with [Getting started](https://luma.gl/next/docs/packages/graph/api/getting-started.md).

Built-in [upload/copy](https://luma.gl/next/docs/packages/graph/api/gpu-transfer-operations.md) and [compaction](https://luma.gl/next/docs/packages/graph/api/gpu-compaction-operation.md) operations already provide these contracts and their backend lowerings.

## Backend-specific lowerings[​](#backend-specific-lowerings "Direct link to Backend-specific lowerings")

Keep the definition a plain object. For configurable operations, `graph.add(operation, props)` calls `operation.configure(props)` once to capture a semantic step. Its TypeScript signature determines the arguments accepted by `graph.add`. The method runs before device selection, so it should only capture the configuration. Fixed-port definitions can omit it.

A lowering translates the step into commands for the selected device. For fixed ports, define `lowerWebGPU(context, bindings, id)` and optionally `lowerWebGL(context, bindings, id)` directly on the operation. Type the complete object with `satisfies GPUGraphOperation`. Omit `lowerWebGL` when the operation needs compute. Each function receives the lowering context, logical port bindings and occurrence ID.

Import implementations directly in the operation module. A shared implementation works for buffer copies because both devices can encode the same buffer command. A WebGL arithmetic expression instead emits a render pass with transform feedback. The compiler tracks hazards, ownership and command order in both cases. Keeping imports on each definition lets bundlers discard unused operations. A dual-backend definition can retain both of its implementations.

## Compiler operations[​](#compiler-operations "Direct link to Compiler operations")

`gpuRender` contributes ordered render passes on WebGPU and WebGL 2. Use `createInvocation()` to encode these passes alongside other commands before submission. WebGL draws execute during encoding.

To draw a computed vector, list its name in `vectors` on `gpuRender`. The second argument to `createNodes(resources, vectors)` contains the resolved views. For example, `vectors.colors.data[0]` is the first chunk of the named `colors` output. Declare it as a vertex input on the render node. Use one draw per chunk for partitioned inputs. The graph keeps the buffer alive through the pass. Compile with `{outputs: []}` when the draw is the only observable result.

For fixed attachments in an animation, compile the render passes once with `new GPUGraphCompiler(device).compile(graph).graph.compile()`. Call `compiled.encode(encoder, {parameters: undefined})` for each frame. Destroy the compiled commands when replacing the attachments or resizing. This keeps the pass renderers and temporary textures alive between frames.

### Compose a multisampled frame[​](#compose-a-multisampled-frame "Direct link to Compose a multisampled frame")

Inside the existing `createNodes` callback, create a multisampled color view and a depth view with matching extents and sample counts. Keep a single-sample color view for the resolved image. The following sequence uses WebGPU.

1. Return a scene node whose `attachments` contain the color view and `depthStencilAttachment`. Clear both at the start of the frame.
2. For an overlay, reuse the same views. Return `clearColor: false` and `clearDepth: false` from `getRenderPassProps` to preserve the previous pass. Set `resolveTargets` to an array containing the single-sample view on this last multisampled pass.
3. Supply the resolved view through `GPURenderInputs` to the postprocess draw. Use a separate target for presentation. For a single-sample frame, sample the scene color directly and omit the resolve.

Each attachment selects one layer and one mip level. The planner rejects duplicate attachments and overlapping shader reads of writable attachments. WebGPU passes can sample a depth or stencil aspect when `getRenderPassProps` marks that aspect read-only on each encoding. Separate subresources remain available. Reusing the same ordered color and depth views lets different passes share one framebuffer. Each pass retains its own clear values and resolve targets. When a frame import switches to a new default view, the graph releases the old framebuffer. The caller retains ownership of the texture and its default view.

The following operations require WebGPU. WebGL 2 has no lowering for them. See the [backend support table](https://luma.gl/next/docs/packages/graph/api.md#backend-support) for the complete API list.

* `gpuMultiplyAdd` supports float32 broadcast.
* `gpuDotProduct` supports float32 reduction.
* `gpuGroupAggregate` supports dense unsigned keys.
* `gpuReduce` supports numeric reductions.
* `gpuSparseMatVec` supports CSR matrices.
* `gpuScalarArithmetic` supports scalar arithmetic.
* `gpuScalarCompare` supports scalar comparisons.
* `gpuScalarLiteral` supports scalar constants.
* `gpuCommand` supports explicit command producers.

## Define a WebGPU operation[​](#define-a-webgpu-operation "Direct link to Define a WebGPU operation")

A `GPUGraphOperation` describes reusable scalar and vector ports and supplies a WebGPU lowering. The example uses the existing compaction primitive to implement stable selection. Each use can bind a different input, mask, output and count.

```
import {type GPUGraphOperation} from '@luma.gl/graph/api';

import {GPUCompaction} from '@luma.gl/graph/gpu-primitives';



const rows = {type: 'vector', format: 'uint32'} as const;

const selectRows = {

  type: 'select-rows',

  inputs: {input: rows, flags: rows},

  outputs: {

    output: {...rows, capacityLike: 'input'},

    count: {type: 'scalar', format: 'uint32'}

  },

  lowerWebGPU(context, ports, id) {

    context.graph.add(new GPUCompaction({

      id,

      input: context.resolveVector<'uint32'>(ports.input),

      flags: context.resolveVector<'uint32'>(ports.flags),

      output: context.resolveVector<'uint32'>(ports.output),

      count: context.resolveScalar<'uint32'>(ports.count).view

    }));

  }

} as const satisfies GPUGraphOperation;



graph.add(selectRows, {input: 'ids', flags: 'visible', output: 'selected', count: 'length'});
```

The compiler derives the occurrence's read/write contract from the ports. It allocates the output with the input's capacity and chunk partition. The GPU writes the valid row count during execution. Use `id` for scratch and command names so unrolled iterations can allocate distinct resources.

To group uses of the same definition, create a scope and add operations with their named bindings. Adding the scope preserves the group ID and its children for inspection.

```
const refinement = graph.createScope({id: 'refinement'}).add(selectRows, {

  input: 'ids',

  flags: 'nextMask',

  output: 'refined',

  count: 'refinedLength'

});

graph.add(refinement);
```

In an `if` or `loop` body, use the same `scope.add(definition, props)` signature. For configuration-dependent operations, use `configure` to capture a semantic step.

```
import {gpuExpression, type GPUGraphOperation} from '@luma.gl/graph/api';



const doubleValues = {

  type: 'double-values',

  configure({input, output}: {input: string; output: string}) {

    return gpuExpression.configure({output, expression: input + ' * 2'});

  }

} satisfies GPUGraphOperation;



graph.add(doubleValues, {input: 'values', output: 'doubled'});
```

## Contract types[​](#contract-types "Direct link to Contract types")

```
import {GPUGraph, type GPUGraphStep, type GPUGraphOperationContract, type GPUGraphOperationLowering} from '@luma.gl/graph/api';



class CopyRows implements GPUGraphStep {

  readonly type = 'copy-rows';

  readonly contract: GPUGraphOperationContract;



  constructor(

    readonly id: string,

    readonly input: string,

    readonly output: string

  ) {

    this.contract = {

      outputs: {[output]: {type: 'vector', format: 'uint32x2'}},

      values: [

        {value: input, access: 'read'},

        {value: output, access: 'write', shape: {like: input}}

      ]

    };

  }

}
```

A reference may be a scalar, vector, or texture declaration, or its string name. Both forms resolve through the graph's declaration namespace. Typed references must have the declared kind and format. They are not physical buffers or command-graph views.

| Access       | Meaning                                                   |
| ------------ | --------------------------------------------------------- |
| `read`       | Uses an existing value.                                   |
| `write`      | Produces or replaces a value.                             |
| `read-write` | Requires initialized storage and updates that same value. |

List every logical read and write. Reusable-program planning uses these declarations to check producer order, discover scalar results, allocate vector outputs, and accept output targets. Add producers before consumers; contracts do not implicitly reorder operations. Operation-defined results have one writer and cannot also be inputs or state. Use `addState()` for initialized mutable vector storage supplied on each execution. Existing explicit declarations can retain their older read-before-replacement behavior, but new operations should distinguish produced results from state. Output targets cannot replace inputs or state. Actual command-node resource uses remain required: they describe physical accesses and are what the command graph uses for scheduling and hazards. A produced result must be initialized by its producer before consumers read it: write every element they need, or add an explicit initialization pass before partial updates or atomics. Transient storage may contain an earlier result; a `write` contract does not promise zero-filled memory. Use initialized state for values that depend on previous contents.

`metadata` remains optional diagnostic information. It does not substitute for a contract. Contracts are readonly descriptions; do not mutate them after compilation.

## Vector output shapes[​](#vector-output-shapes "Direct link to Vector output shapes")

Shapes apply only to writable vector values:

| Shape                                  | Behavior                                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `{like: input}`                        | Inherits row count and exact chunk boundaries, including empty chunks, from a declared vector read. |
| `{length: count}`                      | Uses a fixed row count; a declared output partition is retained when present.                       |
| `{length: count, chunkLengths: [...]}` | Uses an explicit fixed partition whose lengths sum to `count`.                                      |
| Omitted                                | Uses the output declaration or supplied output storage.                                             |

The output declaration supplies its format independently of its shape. A custom operation can therefore produce `uint32x2`, for example, without the planner assuming float32 storage. Fixed length and chunk constraints on declarations are enforced, and input chunks are never implicitly repacked to satisfy an output shape.

Shapes do not express GPU-computed output lengths, arbitrary shape callbacks, or relationships among every input. Operation-specific type/layout validation still belongs to the operation and its lowering. Expressions retain their existing type inference and matching-chunk rules.

For reusable programs, `read-write` vector values require execution bindings. A distinct output target cannot replace their initialized storage. This contract does not introduce implicit state initialization or permit self-referential expression outputs.

## Supply lowerings[​](#supply-lowerings "Direct link to Supply lowerings")

Extensions add to the built-in lowerings:

```
const copyRowsLowering: GPUGraphOperationLowering<void, CopyRows> = {

  type: 'copy-rows',

  lower: (operation, context) => {

    const source = context.resolveVector(operation.input);

    const destination = context.resolveVector(operation.output);

    if (source.format !== 'uint32x2') throw new Error('CopyRows expects uint32x2');



    source.data.forEach((chunk, index) => {

      if (chunk.length === 0) return;

      const output = destination.data[index];

      context.graph.addCopyPass({

        id: `${operation.id}-${index}`,

        resources: [

          {buffer: chunk, usage: 'copy-source'},

          {buffer: output, usage: 'copy-destination'}

        ],

        compile: () => ({

          encode: ({commandEncoder, getBuffer}) => {

            commandEncoder.copyBufferToBuffer({

              sourceBuffer: getBuffer(chunk),

              sourceOffset: chunk.byteOffset,

              destinationBuffer: getBuffer(output),

              destinationOffset: output.byteOffset,

              size: chunk.length * 8 // Packed uint32x2 rows.

            });

          }

        })

      });

    });

  }

};



const graph = new GPUGraph();

graph.addInput('input', {type: 'vector', format: 'uint32x2'});

graph.add(new CopyRows('copy', 'input', 'output'));



const compiledGraph = graph.compile(device, {lowerings: [copyRowsLowering], outputs: ['output']});

try {

  const results = await compiledGraph.run({inputs: {input: inputVector}});

  try {

    // Submit downstream GPU consumers of results.output here.

  } finally {

    results.output.destroy();

  }

} finally {

  compiledGraph.destroy();

}
```

Here `inputVector` is an existing packed `GPUVector<'uint32x2'>`. The example requires WebGPU buffers with copy-source/copy-destination usage and aligned ranges. Lowerers describe command passes; the callbacks encode work later. Neither stage may privately submit or read back data. Logical result buffers can share physical storage after their last operation, so use `getBuffer()` during encoding and do not retain intermediate buffers beyond the declared uses. Private scratch should use command-graph transient declarations.

Lowering resolvers accept declaration objects or string names; for example, `context.resolveVector('input')` resolves the declared vector to its execution view.

The same readonly descriptor array can be supplied to `new GPUGraphCompiler(device, lowerings)`. Compose extension sets with ordinary array spread: `[...applicationLowerings, copyRowsLowering]`. There is no registration step or shared global state. The compiler snapshots and freezes the array and each descriptor. Later changes to the source array or descriptors do not affect it. The compiler rejects duplicate types in its registered defaults and extensions. An operation with its own lowering takes precedence over an extension with the same name. These operation-owned implementations do not appear in `compiler.lowerings`. Inspect the stage's `lowering.decisions` to see what ran. Lowering callbacks should avoid capturing mutable configuration. Method callbacks retain their receiver; freezing the set and callback identities does not freeze callback-owned closures or class instance state.

Use custom lowerings to add device-specific functionality.

## Capabilities and compatibility[​](#capabilities-and-compatibility "Direct link to Capabilities and compatibility")

`requiredFeatures` may list core `DeviceFeature` names. Compilation/execution preparation rejects a missing feature before lowering that operation. This does not replace specialized limit checks or make an operation portable to another backend automatically.

Existing scalar literals, scalar arithmetic, vector MADD, dot products, SpMV, and expressions now publish contracts. Dot product demonstrates an existing algorithm whose scalar result can feed an expression without a class-specific producer check in the planner. Their kernels and evaluator APIs are unchanged.

Contracts remain optional for compatibility with existing command producers and unmigrated operations. Such operations do not gain automatic reusable-output planning merely by being accepted by the command compiler. See [graph textures](https://luma.gl/next/docs/packages/graph/api/gpu-graph-textures.md) for supported WebGPU texture bindings.

Each compilation reads an operation's contract once and shares it across declaration resolution, validation, and lowering. A new compilation captures the contract again. An output descriptor that inherits dimensions from an input still resolves against the bindings for each invocation.

On WebGPU, `graph.compile(device, {lowerings})` checks that each semantic operation has an implementation and that the device supports its required features. Compilation can report a missing lowering before the application supplies its first input. Buffer sizes, texture views, and other binding-dependent requirements are checked at execution.
