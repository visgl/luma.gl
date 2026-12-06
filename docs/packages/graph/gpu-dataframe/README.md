
import {ExperimentalDocsTabs} from '@site/src/components/docs/experimental-docs-tabs';
import {GPUExampleCard} from '@site/src/components/docs/gpu-example-card';
import {GPUDataAnalysisExample} from '@site/src/examples';

# @luma.gl/graph/gpu-dataframe

<ExperimentalDocsTabs active="gpu-dataframe" />

## Overview

`@luma.gl/graph/gpu-dataframe` compiles dataframe-style expressions, filters, aggregations, ordering,
and joins into a caller-owned `GPUCommandGraph`. It consumes Arrow-independent `GPUTable` and
`GPUVector` storage while preserving source chunks and GPU-resident outputs.

## When to use it

Use GPU Dataframe when columnar data is already on the GPU or when its results will feed GPU rendering or
additional analysis. It is designed for explicit, repeatable plans rather than ad hoc CPU queries or
implicit downloads.

## Run a filter

This example takes ownership of an uploaded table and its validity buffers.
The compiled graph uses that storage through execution and readback.

```ts
import {GPUDataFrame, column, literal} from '@luma.gl/graph/gpu-dataframe';

using dataframe = new GPUDataFrame({...uploaded, ownership: 'owned'});
const query = dataframe.query()
  .filter(column('duration').greaterThan(literal(10)))
  .select(['duration']);

using graph = query.createGraph({device});
const result = graph.getContribution('query', query);
using compiled = graph.compile();

using encoder = device.createCommandEncoder();
compiled.encode(encoder, {parameters: {}});
device.submit(encoder.finish());
await consumeTrips(result.rowIndices, result.selectedCounts);
```

`consumeTrips` is application code that finishes using the selected rows before the
scope exits. You can also pass the result views to another GPU operation in the same
graph and avoid CPU readback.

## Dataframes, plans, and graphs

| Object | What it does | Lifetime |
| --- | --- | --- |
| `GPUDataFrame` | Exposes a GPU table, validity masks, and dictionaries. | An owned frame destroys its storage. A borrowed frame relies on the caller. |
| Query plan | Describes filters, projections, and other operations. Start with `dataframe.query()`. | Planning uses CPU metadata. Each fluent operation returns a new plan. |
| Graph builder | Records GPU work. Create it from the plan or add the plan to an existing graph. | The builder owns its contributions until compilation. |
| Compiled graph | Encodes the scheduled work, with optional new parameters per execution. | It owns its working allocations and borrows the input storage. |

Keep input owners alive through the last execution and readback. Dispose the
compiled graph before those owners. Use `dataframe.select(columns)` to create a
borrowed dataframe view immediately. Use `dataframe.query().select(columns)`
to choose which columns an executable query publishes.

See the [filter and join walkthrough](gpu-dataframe-operations.md#ownership-fallback-and-intentional-limits)
or the [expression guide](gpu-dataframe-expressions.md) for reusable plans.

## Try the interactive example

<GPUExampleCard
  demonstrates={['derived columns', 'filtering', 'grouped aggregation', 'sorting']}
  input="Chunked Arrow-independent GPU table columns"
  gpuOutput="Masks, derived columns, grouped summaries, and ordered row IDs"
  cpuReadback="Bounded table and chart results only"
  execution="Compiled queries re-encode against changed controls"
  compatibility="WebGPU"
  fullPageHref="/examples/experimental/gpu-data-analysis"
  sourceHref="https://github.com/visgl/luma.gl/tree/master/examples/experimental/gpu-data-analysis"
  inspectorHref="/examples/experimental/gpu-data-analysis?panel=graph"
/>

<GPUDataAnalysisExample embedded />

## Operations and API index

| Family | Operations |
| --- | --- |
| Data and expressions | `GPUDataFrame`, `GPUDataFrameQuery`, `GPUExpression`, `CompiledGPUDataFrameQuery`, filters, nullable derived columns |
| Aggregation | `GPUDataFrameGroupByQuery`, `GPUDataFrameGroupedAggregationQuery`, `GPUDataFrameAggregationQuery`, `GPUDataFrameHistogramQuery`, `CompiledGPUDataFrameGroupedAggregation`, `CompiledGPUDataFrameAggregation`, `CompiledGPUDataFrameHistogram` |
| Ordering | `GPUDataFrameSortQuery`, `GPUDataFrameGlobalSortQuery`, `CompiledGPUDataFrameSort`, `CompiledGPUDataFrameGlobalSort` |
| Indexes and joins | `GPUDataFrameLookupQuery`, `GPUDataFrameJoinQuery`, `CompiledGPUDataFrameLookup`, `CompiledGPUDataFrameJoin` |
| Integration | retained outputs for rendering, GPU Crossfilter, telemetry, and bounded readback |

See the [operations reference](gpu-dataframe-operations.md) for detailed execution and ownership contracts.

## Limits and compatibility

- GPU Dataframe is experimental and WebGPU-only.
- Source batch boundaries are preserved unless global behavior is requested explicitly.
- Join uniqueness, output capacity, null behavior, and overflow are explicit contracts.
- Submission, synchronization, readback, and fallback remain application-owned.

## Related modules

- [GPU Core](/docs/packages/graph/gpu-primitives) supplies scheduling and primitives.
- [GPU Crossfilter](../gpu-crossfilter/README.md) composes linked interactive selections.
- [`@luma.gl/graph/api`](/docs/packages/graph/api/gpu-data) defines primitive GPU storage,
  while [`@luma.gl/graph/api`](/docs/packages/graph/api/tables) defines
  record batches and tables.
