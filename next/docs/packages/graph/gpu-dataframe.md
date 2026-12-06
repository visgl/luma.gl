# @luma.gl/graph/gpu-dataframe

[Overview](https://luma.gl/next/docs/packages/graph/gpu-dataframe.md)[Operations](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-operations.md)[Expressions](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-expressions.md)[Aggregation](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-aggregation.md)[Sorting](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-sorting.md)[Indexes & Joins](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-indexes-joins.md)[SQL](https://luma.gl/next/docs/packages/graph/gpu-sql/query-api.md)

## Overview[​](#overview "Direct link to Overview")

`@luma.gl/graph/gpu-dataframe` compiles dataframe-style expressions, filters, aggregations, ordering, and joins into a caller-owned `GPUCommandGraph`. It consumes Arrow-independent `GPUTable` and `GPUVector` storage while preserving source chunks and GPU-resident outputs.

## When to use it[​](#when-to-use-it "Direct link to When to use it")

Use GPU Dataframe when columnar data is already on the GPU or when its results will feed GPU rendering or additional analysis. It is designed for explicit, repeatable plans rather than ad hoc CPU queries or implicit downloads.

## Run a filter[​](#run-a-filter "Direct link to Run a filter")

This example takes ownership of an uploaded table and its validity buffers. The compiled graph uses that storage through execution and readback.

```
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

`consumeTrips` is application code that finishes using the selected rows before the scope exits. You can also pass the result views to another GPU operation in the same graph and avoid CPU readback.

## Dataframes, plans, and graphs[​](#dataframes-plans-and-graphs "Direct link to Dataframes, plans, and graphs")

| Object         | What it does                                                                          | Lifetime                                                                    |
| -------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `GPUDataFrame` | Exposes a GPU table, validity masks, and dictionaries.                                | An owned frame destroys its storage. A borrowed frame relies on the caller. |
| Query plan     | Describes filters, projections, and other operations. Start with `dataframe.query()`. | Planning uses CPU metadata. Each fluent operation returns a new plan.       |
| Graph builder  | Records GPU work. Create it from the plan or add the plan to an existing graph.       | The builder owns its contributions until compilation.                       |
| Compiled graph | Encodes the scheduled work, with optional new parameters per execution.               | It owns its working allocations and borrows the input storage.              |

Keep input owners alive through the last execution and readback. Dispose the compiled graph before those owners. Use `dataframe.select(columns)` to create a borrowed dataframe view immediately. Use `dataframe.query().select(columns)` to choose which columns an executable query publishes.

See the [filter and join walkthrough](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-operations.md#ownership-fallback-and-intentional-limits) or the [expression guide](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-expressions.md) for reusable plans.

## Try the interactive example[​](#try-the-interactive-example "Direct link to Try the interactive example")

* Demonstrates

  derived columns · filtering · grouped aggregation · sorting

* Input

  Chunked Arrow-independent GPU table columns

* GPU output

  Masks, derived columns, grouped summaries, and ordered row IDs

* CPU readback

  Bounded table and chart results only

* Execution

  Compiled queries re-encode against changed controls

* Compatibility

  WebGPU

[Open full page](https://luma.gl/next/examples/experimental/gpu-data-analysis)[View source](https://github.com/visgl/luma.gl/tree/master/examples/experimental/gpu-data-analysis)[Inspect graph](https://luma.gl/next/examples/experimental/gpu-data-analysis?panel=graph)

0.0

<!-- -->

s

Scroll to move the page

## Operations and API index[​](#operations-and-api-index "Direct link to Operations and API index")

| Family               | Operations                                                                                                                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Data and expressions | `GPUDataFrame`, `GPUDataFrameQuery`, `GPUExpression`, `CompiledGPUDataFrameQuery`, filters, nullable derived columns                                                                                                                          |
| Aggregation          | `GPUDataFrameGroupByQuery`, `GPUDataFrameGroupedAggregationQuery`, `GPUDataFrameAggregationQuery`, `GPUDataFrameHistogramQuery`, `CompiledGPUDataFrameGroupedAggregation`, `CompiledGPUDataFrameAggregation`, `CompiledGPUDataFrameHistogram` |
| Ordering             | `GPUDataFrameSortQuery`, `GPUDataFrameGlobalSortQuery`, `CompiledGPUDataFrameSort`, `CompiledGPUDataFrameGlobalSort`                                                                                                                          |
| Indexes and joins    | `GPUDataFrameLookupQuery`, `GPUDataFrameJoinQuery`, `CompiledGPUDataFrameLookup`, `CompiledGPUDataFrameJoin`                                                                                                                                  |
| Integration          | retained outputs for rendering, GPU Crossfilter, telemetry, and bounded readback                                                                                                                                                              |

See the [operations reference](https://luma.gl/next/docs/packages/graph/gpu-dataframe/gpu-dataframe-operations.md) for detailed execution and ownership contracts.

## Limits and compatibility[​](#limits-and-compatibility "Direct link to Limits and compatibility")

* GPU Dataframe is experimental and WebGPU-only.
* Source batch boundaries are preserved unless global behavior is requested explicitly.
* Join uniqueness, output capacity, null behavior, and overflow are explicit contracts.
* Submission, synchronization, readback, and fallback remain application-owned.

## Related modules[​](#related-modules "Direct link to Related modules")

* [GPU Core](https://luma.gl/next/docs/packages/graph/gpu-primitives.md) supplies scheduling and primitives.
* [GPU Crossfilter](https://luma.gl/next/docs/packages/graph/gpu-crossfilter.md) composes linked interactive selections.
* [`@luma.gl/graph/api`](https://luma.gl/next/docs/packages/graph/api/gpu-data.md) defines primitive GPU storage, while [`@luma.gl/graph/api`](https://luma.gl/next/docs/packages/graph/api/tables.md) defines record batches and tables.
