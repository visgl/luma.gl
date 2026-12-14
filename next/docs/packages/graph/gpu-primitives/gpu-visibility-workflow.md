# GPUVisibilityWorkflow

[Galloping Search](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-galloping-search.md)[Compaction](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-compaction.md)[Segmented Layout](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-segmented-layout.md)[Masks](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-mask.md)[Visibility](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-visibility-workflow.md)[Virtual Geometry](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-virtual-geometry-selection.md)

## Overview[​](#overview "Direct link to Overview")

`GPUVisibilityWorkflow` is a renderer-independent command-graph fragment that intersects source-aligned visibility masks, stably compacts visible source IDs, and publishes the visible count. The count can point directly at an indirect draw command, so neither filtering nor drawing requires CPU readback.

## At a glance

| Question                 | Answer                                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Problem**              | Turn visibility decisions into one mask, stable ID list, and draw-ready count.                                                      |
| **Reads / writes**       | Reads predicate masks and optional source IDs; writes mask, packed IDs, and count.                                                  |
| **Ownership**            | Inputs, outputs, and count are caller-owned; identity, scan, and compaction scratch are internal.                                   |
| **Output contract**      | Bounded stable IDs; only the GPU-written count prefix is valid.                                                                     |
| **Expected work**        | Mask intersection, optional identity generation, hierarchical scan, and stable scatter.                                             |
| **Chunks**               | Source-aligned masks and IDs align by logical row; atomic and vector views and independent output capacity topologies may be mixed. |
| **Conditions / budgets** | Contributed nodes may share a branch condition; no custom resumable plan is exposed.                                                |
| **Neighborhood**         | time, bounds, LOD, and selection masks → GPUVisibilityWorkflow → indirect consumer.                                                 |

**Cost**All candidate rows are masked and compacted; bound candidates before this workflow when possible.

**Common mistake**Do not rebuild source IDs on the CPU when canonical GPU identity is already available.

## Share a row selection[​](#share-a-row-selection "Direct link to Share a row selection")

Use `GPURowSelection` from `@luma.gl/graph/api` when you already have a source-aligned mask. Grouped counts can read the mask while a gather and an indirect draw share the same GPU count. This example assumes packed uint32 views for the mask, row positions, application IDs and selected IDs.

```
import {DrawCommandBuffer, GPURenderInputs, GPURowSelection} from '@luma.gl/graph/api';



const commands = new DrawCommandBuffer(device, {

  type: 'draw',

  commands: [{vertexCount: 6, instanceCount: 0}]

});

const command = commands.importToGraph(graph).getCommand(0);

const selection = new GPURowSelection({

  mask,

  indices: rowPositions,

  count: command.instanceCount

});

graph.add(selection);

graph.add(selection.gather({source: applicationIds, output: selectedIds}));



const inputs = new GPURenderInputs({

  indirect: command,

  storage: {

    rows: {source: selection.indices, access: 'read'},

    ids: {source: selectedIds, access: 'read'}

  }

});
```

Use these inputs with [Model.createRenderExecutable](https://luma.gl/next/docs/packages/engine/api/model.md#render-inside-a-graph). For a caller-owned pass, bind the physical output buffers and call `model.drawCommand(pass, commands, 0)` after encoding the compute work.

* A nonzero mask word selects one source row. The result stores zero-based positions in source order. An optional resident `identity` sequence must contain exactly 0 through the source length minus one. The default generates these positions on the GPU.
* `selection.capacity` is the number of allocated index rows. It must cover the source. Only the first `selection.count` rows are live. A shrinking result leaves the tail unspecified. An empty selection draws zero instances. Keep `firstInstance` at zero when using the instance index directly to address the compacted prefix.
* `selection.gather({source, output})` returns a graph operation. The source must have one entry per source row. Application IDs can repeat. Give each gather a distinct `id` when gathering multiple columns.
* A vector selection uses global positions across chunks. For independent draw batches, create one selection per batch and give each a separate command record and local row domain. No automatic concatenation occurs.
* All views are borrowed. Keep the buffers and commands alive through submission and destroy the command owner after the last use. Use separate buffers for the mask, index output and count. A standalone count is one packed uint32.

## Concepts[​](#concepts "Direct link to Concepts")

A predicate answers one visibility question per source row; the workflow combines those answers into one canonical mask and materializes the accepted identities. Stable compaction preserves source order, and the GPU-resident count defines the valid prefix of the output. Renderers consume that fixed contract without knowing whether rows were rejected by time, bounds, LOD, selection, or a combination of them.

Use the workflow when several renderers or examples should share the same fixed visibility plumbing. Time-window filtering in a timeline, frustum culling in a 3D view, LOD selection for map tiles, and linked-selection filtering can all produce masks independently and receive the same stable IDs plus indirect count. This keeps renderer-specific shaders focused on producing predicates and consuming identities.

Use `GPUMask` and `GPUCompaction` directly when an application needs different boolean semantics, custom outputs, or only one of those stages. The workflow intentionally does not accept arbitrary WGSL callbacks: fixed predicate-mask contracts remain easier to compose, validate, and reuse.

```
import {GPUVisibilityWorkflow} from '@luma.gl/graph/api';



const count = graph.importGPUData(

  'visible-object-count',

  drawCommands.getInstanceCountData(0)

);



graph.add(new GPUVisibilityWorkflow({

  id: 'visible-objects',

  predicates: [

    {kind: 'time-range', mask: timeRangeMask},

    {kind: 'bounds', mask: boundsMask},

    {kind: 'lod', mask: lodMask},

    {kind: 'selection', mask: selectionMask}

  ],

  outputMask: visibleMask,

  output: visibleIds,

  count

}));
```

The workflow owns mask intersection, identity generation, scan, stable scatter, and count publication. Applications remain responsible for producing predicate masks. This fixed contract lets a time filter, frustum test, LOD rule, or selection kernel share the same downstream workflow without embedding renderer state or application WGSL in the API.

## Predicates[​](#predicates "Direct link to Predicates")

Each predicate has a semantic `kind` and a packed `uint32` mask. A zero rejects the corresponding source row; any nonzero value accepts it. All predicates are intersected. The supported semantic roles are:

* `'time-range'`
* `'bounds'`
* `'lod'`
* `'selection'`

A producer that fuses several tests into one mask can provide an array of kinds, such as `{kind: ['time-range', 'bounds', 'lod'], mask}`. Kinds describe the fixed contract for diagnostics and workflow composition; they do not inject shader callbacks.

When `outputMask` is provided, the workflow writes the canonical composed mask as `0` or `1`. This allows hierarchy projection or another algorithm to consume the exact visibility decision.

## Stable identity and output[​](#stable-identity-and-output "Direct link to Stable identity and output")

By default, the workflow generates consecutive source IDs beginning at zero. Set `firstSourceIndex` when the input represents a slice of a larger stable identity space:

```
graph.add(new GPUVisibilityWorkflow({

  predicates: [{kind: 'selection', mask: groupMask}],

  output: groupVisibleIds,

  count: groupInstanceCount,

  firstSourceIndex: group.firstRow

}));
```

Alternatively, supply `sourceIds` to compact an explicit ID vector. `sourceIds` and `firstSourceIndex` are mutually exclusive. Selected IDs preserve source order.

`count` is one packed `uint32` row. It may be ordinary storage or a borrowed `DrawCommandBuffer` count field. Updating predicate data and encoding the compiled graph again updates the output IDs and count without recompiling the graph.

## Chunked vectors[​](#chunked-vectors "Direct link to Chunked vectors")

Predicates, source IDs, output masks, and outputs may each be atomic `GPUGraphDataView<'uint32'>` values or `GPUGraphVectorView<'uint32'>` values. Source-aligned masks and IDs must have equal logical length, while their atomic/vector boundaries may differ. Output only needs enough logical capacity and may use an independent topology. The workflow aligns rows by logical position, preserves caller-owned chunk boundaries, generates IDs in global order, and reports one vector-wide count; it never concatenates or repacks buffers.

Output capacity must cover every source row. All views must belong to the target graph, and generated IDs must fit in `uint32`.

## Current consumers[​](#current-consumers "Direct link to Current consumers")

The hierarchical trace viewer combines time-range, viewport, LOD, and focused-selection masks, then routes the workflow's stable IDs and counts into grouped indirect draws. The frustum-culling example supplies a bounds mask and consumes the same output contract for indexed indirect rendering. Neither consumer owns scan or compaction plumbing.

Application-defined WGSL predicate callbacks remain deferred until these fixed mask contracts demonstrate which extension points are necessary.

## Size follow-up work on the GPU[​](#size-follow-up-work-on-the-gpu "Direct link to Size follow-up work on the GPU")

On WebGPU, pass the optional `dispatch` property to `GPUVisibilityWorkflow` or `GPUCompaction` to generate one indirect dispatch alongside the count. For example, import a dedicated `DispatchCommandBuffer` record into the same command graph.

```
const record = graph.importGPUData('visible-work', dispatchCommands.getCommandData(0));

graph.add(new GPUVisibilityWorkflow({

  predicates, output, count, dispatch: {record, rowsPerWorkgroup: 64}

}));

graph.add({

  command: 'dispatchIndirect',

  id: 'process-visible',

  buffer: record.buffer,

  byteOffset: record.byteOffset,

  source,

  bindings

});
```

The final scatter writes `[ceil(count / 64), 1, 1]`. An empty selection writes zero workgroups, including when reusing a previously populated record. No additional pass or CPU count read is needed. Bind the count in the consumer and guard excess lanes in the last group. The maximum input length divided by the chosen rows per group, rounded up, must fit the device's one-dimensional dispatch limit. Use a dedicated buffer with `STORAGE` and `INDIRECT` usage for the dispatch record. Sharing it with a predicate, source IDs, output, mask, or count could overwrite data needed on replay.
