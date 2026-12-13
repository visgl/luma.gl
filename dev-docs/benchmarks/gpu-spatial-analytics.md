# Spatial analytics from Arrow batches to a map

A polygon edit changes which locations appear on the map and in each regional count. The [WebGPU fixture](../../modules/graph/test/geospatial/spatial-analytics-fixture.ts) keeps three Arrow batches separate, projects each once and uses one visibility mask per batch for both results. It composes existing command graphs on one caller encoder. The fixture tracks changes explicitly.

## Reproduce

```sh
yarn test-headless gpu-spatial-analytics.spec.ts gpu-point-spatial-filter.spec.ts
yarn test-browser-benchmarks --silent=false gpu-spatial-analytics-benchmark.spec.ts
```

The [locations](../../modules/graph/test/geospatial/zone-locations.csv) are the 418 public-domain reference coordinates from IANA tzdb 2026f `zone.tab`, converted to decimal degrees in file order. The region is the first component of the zone name. Counts describe the sample locations, with no population weighting. The benchmark repeats each of the 97, 177 and 144 row partitions 64 times (26,752 rows), assigning distinct row IDs. Repeated coordinates increase overdraw. The replacement mirrors the second partition in longitude.

## Costs and ownership

- A new Arrow batch triggers explicit interleaving of coordinates to float32 pairs, null and range checks, and upload of positions, validity, application IDs and dictionary indices. This costs 20 bytes per row, or 535,040 bytes for the full source and 226,560 for a middle replacement. Setup also writes dense row indices (4 bytes per row), ring offsets (12 bytes per batch) and draw metadata.
- The projection is a linear equirectangular transform. The polygon has two rectangular rings. An edit uploads 64 bytes of vertices and 16 bytes of bounds per affected batch. The filter uses the full scan. A separate test checks grid refinement against the same edge and hole rules.
- The selection intersects polygon membership with source and projection validity. A DataFrame borrows the region and visibility buffers to count rows. The fixed comparison against zero retains its upload buffer at compile time. Each selected batch still copies eight bytes into transient control storage. Tests assert this cost and zero buffer and texture allocations during encoding. A single dispatch sums partial counts by dictionary index. Compaction emits stable local row indices and writes the draw instance count. Gather uses this count to produce application IDs. Each draw reads projected points by row index and snaps them to pixel centers using the target’s eight-byte dimensions uniform.
- The job submits once. A target change replays only the draws. The [correctness tests](../../modules/graph/test/geospatial/gpu-spatial-analytics.spec.ts) compare every mask, live ID, instance count, group count and pixel with CPU expectations after submission. Rejected layout changes leave the previous job usable.

## Queue-complete wall time

Three local sessions on Headless Chromium 151, Apple Metal 3. Each cell shows p50 / p95 in milliseconds using nearest rank. See [all samples](./gpu-spatial-analytics.json).

| Work per update | Session 1 | Session 2 | Session 3 |
| --- | --- | --- | --- |
| Prepare Arrow and rebuild | 21.7 / 25.1 | 20.7 / 22.5 | 20.3 / 23.3 |
| Rebuild from Arrow | 11.4 / 13.6 | 11.0 / 12.2 | 10.9 / 12.1 |
| Recompute all resident stages | 1.8 / 2.2 | 1.9 / 2.2 | 1.9 / 2.2 |
| Edit polygon | 1.8 / 2.0 | 1.8 / 2.0 | 1.8 / 2.0 |
| Replace middle batch | 1.7 / 1.9 | 1.7 / 2.0 | 1.7 / 2.0 |
| Change render target | 0.9 / 1.3 | 0.9 / 1.2 | 0.9 / 1.1 |

Keeping the job resident saves most of the time here. Changing only the render target consistently cuts median latency by about half relative to full resident computation. Skipping projection or replacing one batch saves at most 0.2 ms at the median. The polygon edit tied full resident computation in session 1. This workload offers weak evidence for a latency benefit from finer-grained invalidation.

The [benchmark](../../modules/graph/test/geospatial/gpu-spatial-analytics-benchmark.spec.ts) waits for the queue before starting and through completion of each sample. Each session discards four warm-up rounds and records 40 rounds. Order reverses every two rounds, balancing the two inputs and 256² and 512² targets. The benchmark checks final masks, draw commands and totals against a rebuilt job outside each timed round.

The first measurement starts with parsed CSV fields. The second subtracts Arrow construction from that same observation. Both rebuild the job on a warm device with existing targets. The full resident computation reruns projection, selection, grouping and drawing on uploaded inputs. File I/O, CSV parsing, device startup, validation readbacks and disposal are excluded. These are wall times including CPU work and synchronization. They do not isolate shader time or establish a lead over another framework.

These measurements use immutable, fixed-length batches. Timing is opt-in and there is no latency gate.

## Changing batch layouts

Call the fixture’s `resize(sources)` before `run` when lengths or batch counts change. Replacements stage new allocations and the reduction before releasing the old layout. A failed allocation leaves the previous job usable. Same-length slots keep their storage, and unchanged Arrow objects keep their projected data. Shrinking the list still refreshes the totals when every remaining slot is clean.

Each reduction pass binds up to `maxStorageBuffersPerShaderStage - 1` partial histograms. The first overwrites the result and subsequent passes accumulate into it in order. This bounds the number of bindings per pass. Storage for individual batches still grows with the number of resident rows. The resize and multi-pass tests are correctness checks outside the timing runs.
