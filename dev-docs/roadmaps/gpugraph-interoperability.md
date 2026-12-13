# Making GPU graph modules work together

A composition succeeds when a downstream operation consumes the upstream result correctly, under an explicit ownership contract, at a known execution cost. Keep the existing `graph.add`, `compile`, `instantiate`, `rebind` and command contribution APIs. This plan uses existing graph values and optional modules. A new public authoring model, fusion and a shader language are outside scope.

## Start with evidence

A trace window can feed grouped duration sums and a time-series envelope. The logical graph worked with `run()` on the [comparison stack](https://github.com/visgl/luma.gl/pull/4325), while `instantiate()` rejected the trace window. A single operation without a replay contract cost the entire job its persistent path.

This cycle qualifies the trace window, time buckets and envelope for reuse. The [browser test](../../modules/graph/test/gpu-trace/gpu-trace-scene.spec.ts) switches physical window inputs across multiple chunks and checks every result on both execution paths. The [benchmark](../../modules/graph/test/api/graph/gpu-competitive-benchmark.spec.ts) compares one shared selection with two independent selections over 65,536 rows. Sharing removes a 262,144-byte mask and one dispatch. Both variants retain the result on device until verification.

This evidence covers specific operations and shapes. Track each handoff independently on five axes.

| Question | Evidence required |
| --- | --- |
| Does the value mean the same thing? | Format, units, source IDs versus row positions, ordering, validity and empty-result rules |
| Can the consumer use the layout? | Offset, stride, chunk boundaries, capacity, active count, usage and alignment |
| Who owns the data? | Borrowed source, graph scratch or retained output, with a tested last use and failure path |
| Who schedules the work? | Caller encoding, executor submission, CPU dependency and exact bytes crossing the device boundary |
| What survives a change? | Parameter update, resource replacement, shape specialization, selective invalidation or full rebuild |

## Proposed sequence

Each row is a reviewable change with a useful stop point. Establish the first two before scaling across domains. The later vertical workflows can proceed independently once their listed dependencies exist.

### 1. Publish a compatibility matrix from executable tests

Start with the trace case above, point-cloud radius mask to compaction, and Parquet page decode to a dataframe filter. Add test fixtures alongside the relevant modules and a generated developer table. Record producer, consumer, backend, supported logical and physical layouts, execution modes, hidden copies and blockers. Use separate columns for ordinary invocation, caller encoding, cached replay and persistent rebinding. Leave untested cells explicitly unknown.

**Exit criterion.** A failing edge names the operation, binding and reason. A checked-in positive example and intentional rejection cover each of the first three pairs. A CPU result or forced submission stays visible even where values are correct.

### 2. Qualify reusable command contributions

Review built-ins that adapt command nodes to semantic values. Require declared reads, writes, shape and usage. Inspect closures for captured physical buffers and mutable configuration. Resolve resources at encoding. Keep arbitrary callbacks conservative. Add a shared fixture that alternates A → B → A bindings with different data and fresh output targets, then exercises an incompatible layout and destruction after failure.

**Exit criterion.** Outputs agree with a fresh execution for all three runs. Compatible replay performs no command compilation or allocation. Invalid replacements fail before encoding and leave the previous executable usable. Extend the trace case to time-series range and validity replacement. Never mark a module wholesale as reusable.

### 3. Standardize selection, identity and population counts

Document existing conventions in the core graph package and provide explicit adapters only where two producers genuinely disagree. A row mask must declare chunk alignment. A compacted list must identify its source row space. A stable application ID may be sparse or repeated. A fixed-capacity vector carrying a GPU count must never expose an uninitialized tail. Keep validity independent from selection. Start with point-cloud radius selection → compaction → grouped statistics and crossfilter → trace envelope.

**Exit criterion.** Empty chunks, all-selected, none-selected, nulls, duplicate IDs and a shrinking count pass CPU differential checks. Poison unused capacity. No host count read or implicit concatenation occurs on the resident path. If existing values cannot express a case, document it for focused API review.

### 4. Build the spatial analytics workflow

Use supported Parquet pages or Arrow batches → coordinate projection → polygon filtering → grouped dataframe result. Keep file metadata and the Arrow adapter at their existing boundaries. Share one source-aligned selection between two consumers. Apply the first three tranches to preserve chunk ownership and source IDs. Change only the polygon, then one input batch, then the target.

**Exit criterion.** Compare all IDs and counts with a CPU reference including holes, boundary points, nulls and uneven chunks. Record cold file-to-answer and warm resident latency separately. A polygon edit must leave page decode untouched, and a target replacement must leave source analysis untouched. Report any unavoidable packing by operation and byte count.

### 5. Bridge similarity search to graph algorithms

Use exact neighbors first. Convert valid neighbor IDs to dense vertices, define duplicate, tie, direction and self-edge rules, build adjacency offsets and run PageRank. Preserve a reverse map to original IDs. Reuse existing scan, sort and sparse primitives. Add IVF-Flat only after the exact path is verified.

**Exit criterion.** Check edges, offsets, isolated vertices, rank normalization, residual and convergence status against an independent reference. Changing the rank tolerance must reuse adjacency. Changing the search filter may invalidate edges. Measure recall separately from rank quality and charge index construction to cold runs.

### 6. Extend to grids and iterative state

Run two independent probes. Connect raster thresholding → tile components → region statistics, then a sparse solve → residual history → time-series summaries. Preserve sparse labels and tile boundaries until an explicit conversion is needed. Keep solver stopping conditions and any host synchronization visible.

**Exit criterion.** Compare partitions up to label permutation, verify seams and bound memory under tile eviction. Compare residuals at equal tolerance and report incomplete solves. Record scratch growth over repeated steps and confirm disposal returns owned allocations to baseline.

### Continuous verification

Run deterministic correctness and command-counter checks in normal CI. Reserve repeated timings for controlled hardware. Track a browser on integrated and discrete GPUs and a mobile device. Include adapter, browser, revision, input seed, setup, cold completion, warm p50/p95, queue span, copied and read-back bytes, peak scratch, compilation, dispatch and submission counts. Use identical output contracts for direct WebGPU and relevant specialist controls.

**Exit criterion.** Publish the matrix, runnable workloads and unfavorable results together. Reject new unexplained host reads, copies and recompilations. Investigate latency changes against measured noise before imposing timing gates.

## Decision rule

Prefer an existing view when the data already matches. Use an explicit, measurable GPU adapter when a conversion is intrinsic. Preserve caller-owned encoding across compatible steps. If a module requires a host decision, expose the dependency and its size. Discuss any public API extension only after at least two real workflows demonstrate the same missing capability.
