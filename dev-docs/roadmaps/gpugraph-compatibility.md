# WebGPU module interoperability

Use a single graph when a downstream operation can consume a producer’s result as a graph value. For example, a point-cloud radius filter produces one mask element per point. Stable compaction consumes the mask and an application ID column, preserving the original row order even when IDs repeat.

```ts
import {GPUGraph, gpuCompact} from '@luma.gl/graph/api';
import {gpuPointCloudRadiusFilter} from '@luma.gl/graph/gpu-pointcloud';

const graph = new GPUGraph();
graph.addInput('points', {type: 'vector', format: 'float32x3'});
graph.addInput('ids', {type: 'vector', format: 'uint32'});
graph.add(gpuPointCloudRadiusFilter, {
  positions: 'points', radius: 1, minimumNeighbors: 1, counts: 'neighbors', mask: 'flags'
});
graph.add(gpuCompact, {input: 'ids', flags: 'flags', output: 'selected', count: 'count'});
const compiled = graph.compile(device, {outputs: ['selected', 'count']});
const executable = compiled.instantiate({inputs: {points, ids}});
try {
  executable.execute();
  executable.rebind({inputs: {points: nextPoints, ids: nextIds}});
  executable.execute();
  // Consume only the prefix specified by count. Both results stay on the GPU.
} finally {
  executable.destroy();
  compiled.destroy();
}
```

## Tested boundaries

A Yes applies to the exact pipeline and layout listed. Untested means no claim about that execution mode. These are WebGPU fixtures. There is no implied WebGL fallback.

<!-- compatibility -->
| WebGPU workflow | Tested layout | Ordinary run | Cached run | Caller encoding | Persistent rebind | Rejection |
| --- | --- | --- | --- | --- | --- | --- |
| Point cloud radius → stable compaction | One float32x3 cloud, inclusive radius, empty selection | Yes | Yes | Yes | Yes | Wrong row count, aliased target |
| Face normals → vertex normals → expression → stable compaction | Packed triangles, incidence offsets, isolated vertex | Yes | Yes | Yes | Yes | Wrong row count, aliased target |
| Raster threshold → stable compaction | 2 × 2 pixels with validity, nodata and a resident cutoff | Yes | Yes | Yes | Yes | Wrong row count, aliased target |
| Raster range → stable compaction | Literal bounds reused by the caller after graph construction | Yes | Yes | Yes | Yes | Wrong row count, aliased target |
| Volume threshold → stable compaction | 2 × 1 × 2 voxels with validity, nodata and a resident cutoff | Yes | Yes | Yes | Yes | Wrong row count, aliased target |
| Trace window → time-series envelope → expression → stable compaction | Eight spans, four bins, changing range and validity | Yes | Yes | Yes | Yes | Wrong row count, aliased target |
| Parquet PLAIN BOOLEAN → dataframe filter → stable compaction | Two packed pages, three and two rows | Untested | Untested | Yes | Untested | Short second page |
| Point radius → grouped counts + compaction → gather → indirect draw | Six points, one invalid, repeated labels and a shrinking instance count | Untested | Untested | Yes | Untested | Invalid gather count view |
| Crossfilter → trace window → envelope + compacted detail gather | Eight spans, two bins, changing brush and independent sample validity | Untested | Untested | Yes | Untested | Invalid gather count view |
| Arrow → projection → polygon → regional counts + indirect map | Three uneven batches, a hole, batch replacement and target resize | Untested | Untested | Yes | Untested | Changed batch layout |
<!-- compatibility -->

## From a selection to a consumer

The [consumer tests](../../modules/graph/test/api/graph/gpu-selection-consumers.spec.ts) keep original row positions separate from application identifiers. In the point workflow, a source-aligned mask drives group counts and stable compaction. The count lives in the indirect draw's instance field. Gather reads it before loading indices, so a stale but valid row number in unused capacity cannot fetch a label. The draw uses the same count. The test checks every pixel, including the frame with zero instances.

In the trace workflow a range brush and an interval predicate choose the detail rows. A missing sample still occupies a selected row. Its bin records a missing value and excludes it from the extrema. The test compares row order, valid and missing counts, minima, maxima, first and last values across repeated changes to the brush.

Both pipelines use caller-owned encoding and fixed buffers. Verification reads occur after submission. The [gather tests](../../modules/graph/test/gpu-primitives/gpu-gather-batching.node.spec.ts) reject foreign and incorrectly sized counts.

## How to interpret the results

The [semantic graph tests](../../modules/graph/test/api/graph/gpu-module-interop.spec.ts) change the input buffers and all output targets in an A → B → A sequence. Each runs once cold, twice using the idle cache, then with caller encoding on a persistent executable. Targets are overwritten with sentinel data before execution. The tests check each mask, count and valid ID prefix after submission. They cover zero selected rows, repeated IDs and source order. Selection counts stay on the GPU between operations. A count of zero leaves no readable IDs, even if old bytes remain in the output capacity.

A persistent replay rejects a wrong-length ID column or an output alias of an input. Each rejection must leave the previous binding set usable. The tests check one submission, no warm command compilation and no warm GPU buffer or texture allocations. Reads used by the test oracle happen afterward. These tests do not measure kernel time or require zero internal device copies. Sources and targets remain caller-owned. Dispose of them only after the last use.

The [Parquet test](../../modules/graph/test/gpu-parse/parquet/gpu-parquet-plain-boolean-decoder.spec.ts) uses a caller-owned command graph. The two pages yield two separate batches and mask chunks. Updating the contents of the same input buffer reuses the compiled commands. Compaction consumes both mask chunks alongside one resident ID column. The test copies both mask chunks for verification and reads the count and selected IDs after submission. It checks a shrinking selection, an empty selection and repeated IDs. The graph owns the decoded table. The caller owns the encoded input. A malformed second payload must fail before either page allocates decoded storage.

## Adding an operation

1. Keep the generic command adapter conservative. Review every captured value for mutable options and physical buffer references. Use the internal replay helper only when all external resources resolve during encoding.
2. Add a case to [the registry](../../modules/graph/test/api/graph/gpu-module-interop-cases.ts) and its browser fixture. Give successive bindings different contents and verify every observable result. Exercise both accepted and rejected replacements.
3. Regenerate the table with `node --experimental-strip-types --input-type=module -e "import {renderCompatibilityMatrix} from './modules/graph/test/api/graph/gpu-module-interop-cases.ts'; console.log(renderCompatibilityMatrix())"`. Replace the text between the compatibility markers. The Node test checks it for drift.
4. Run `yarn test-headless --no-coverage gpu-module-interop.spec.ts` and `yarn test-headless --no-coverage gpu-parquet-plain-boolean-decoder.spec.ts`. Check for skipped tests on machines without WebGPU.

See the [interoperability roadmap](./gpugraph-interoperability.md) for larger workflows and remaining boundaries.

## Replay copy accounting

The six cached and persistent workflows above each record one four-byte device copy per execution, including the first ordinary run. Rebinding records zero copies. The [browser regression](../../modules/graph/test/api/graph/gpu-module-interop.spec.ts) creates the caller encoder inside the instrumentation scope so the same counter observes both execution paths. This counts encoder copy commands. Queue writes and shader loads are outside that number.

The [Parquet workflow](../../modules/graph/test/gpu-parse/parquet/gpu-parquet-plain-boolean-decoder.spec.ts) records three copies totaling 28 bytes. Eight bytes supply the DataFrame comparison control. The other 20 bytes copy the two mask chunks into a validation buffer. Reading that buffer after submission is outside the measured scope.

The [spatial workflow](../benchmarks/gpu-spatial-analytics.md) separately checks eight bytes per updated batch and zero copies on a pure shrink.
