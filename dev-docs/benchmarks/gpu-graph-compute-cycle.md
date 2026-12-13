# WebGPU compute and interoperability results

Three independent local runs of [2c840ecadc](https://github.com/visgl/luma.gl/commit/2c840ecadcf8c1bbde9e33ff1ff6b3ebd00811f4), based on [#4325](https://github.com/visgl/luma.gl/pull/4325), on December 12, 2026. Headless Chromium 151 reported Apple metal-3. Power mode was uncontrolled. [Run summaries](./gpu-graph-compute-cycle.json) include the adapter, features, browser, setup, first execution, distributions and available counters for every case. [Earlier comparison](./gpu-graph-m2.md) provides context for the state copy and streaming work.

## What changed

- **State.** One million float32 rows now take one dispatch, zero transient bytes and zero copies in the eligible graph. The previous graph allocated 4,000,000 transient bytes and copied that amount each frame. The 64-lane raw controls isolate the cost of a copy. The graph still misses the proposed target of p95 within 10% of the in-place control. Its queue spans varied from 0.175 to 0.369 ms. Investigate submission gaps and binding overhead before attributing that difference to shader performance.
- **Streaming.** One changed batch among eight equal batches of 65,536 uint32 rows takes two copies and 524,288 bytes with retained independent destinations. Rebuilding the full publication takes nine copies and 2,359,296 bytes for the same changed batch. Both compile two command graphs per update. The smaller publication removes 78% of the copy traffic and lowers median run p95 by 0.1 ms. It requires the application to preserve destination contents.
- **Trace analysis.** Sharing a window mask across grouped sums and a time-series envelope followed by an expression removes one of seven dispatches and reduces peak live transient bytes from 533,504 to 271,360. Both cases submit once without warm allocation, recompilation or copies. Queue span fell in all three runs. End-to-end p95 was identical in each pair. These inputs were already resident. This result says nothing about file ingestion or every domain combination.
- **Numerical controls.** Exclusive scan matched the raw control at the available p95 resolution. Dense multiplication trailed by 0.1 ms. These controls test one size each. They establish neither peak bandwidth nor numerical robustness.

## Measurements

Milliseconds, median of three run-level statistics. Each run shuffles interleaved cases for 100 measured rounds after five warmup executions including the cold execution. Latency includes submission and a queue drain. The separate ten-execution queue span uses timestamp markers and includes possible starvation between submissions. It is not an isolated kernel timestamp. Browser timer granularity makes small latency ratios unstable.

| Workload | Implementation | p50 | p95 | Queue span per iteration |
| --- | --- | ---: | ---: | ---: |
| particle-update | GPUGraph | 0.4 | 0.6 | 0.2475 |
| particle-update | WebGPU in-place 64 | 0.4 | 0.5 | 0.0711 |
| particle-update | WebGPU in-place 256 | 0.4 | 0.5 | 0.0768 |
| particle-update | WebGPU copy-back 64 | 0.5 | 0.6 | 0.1411 |
| particle-update | Three TSL r187 | 0.4 | 0.5 | 0.1426 |
| streaming | invalidate all | 0.7 | 0.9 | 0.2376 |
| streaming | one dirty batch | 0.4 | 0.6 | 0.1134 |
| streaming | publish dirty slots | 0.3 | 0.5 | 0.068 |
| dense-product | WebGPU tiled 16x16 | 0.3 | 0.4 | 0.0463 |
| dense-product | GPUMatMul | 0.4 | 0.5 | 0.0409 |
| prefix-scan | WebGPU three dispatch scan | 0.3 | 0.4 | 0.0459 |
| prefix-scan | GPUScan | 0.3 | 0.4 | 0.0512 |
| trace-analysis | independent selections | 0.5 | 0.9 | 0.1368 |
| trace-analysis | shared selection | 0.5 | 0.9 | 0.0641 |

## Reproduction

Run `yarn test-browser-benchmarks --silent=false gpu-competitive-benchmark.spec.ts` three times on an idle device. Check for 11 passing tests and 29 results per run with both backends available. Keep each GRAPH_RESULT object, omit the samples field for the summary file and group by workload, API and implementation. Use the median of each group's three latency.p50, latency.p95 and queueSpanPerFrame values.

The [suite](../../modules/graph/test/api/graph/gpu-competitive-benchmark.spec.ts) checks output outside the timed interval. The matrix case multiplies 127 × 129 by 129 × 131 with partial tiles. The exclusive scan covers 65,536 uint32 inputs including wraparound. Both compare every output with a CPU reference. The 65,536-span trace case checks group totals, valid and missing counts and ranges, then rebinds a disjoint window and checks for stale results. See the [interoperability plan](../roadmaps/gpugraph-interoperability.md) for the next workloads.
