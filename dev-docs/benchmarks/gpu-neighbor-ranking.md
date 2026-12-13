# From nearest neighbors to PageRank

The [WebGPU integration test](../../modules/graph/test/api/graph/gpu-neighbor-ranking.spec.ts) ranks eight embeddings without reading candidate counts or edge lists between stages. It checks the effect of approximate search on a downstream result.

```sh
yarn test-headless --no-coverage --silent=false gpu-neighbor-ranking.spec.ts
```

## Identity and direction

Rows have unique, sparse unsigned IDs including 4,000,000,000. The input ID vector doubles as the reverse mapping from vertex number to application ID. Equal coordinates represent different vertices. Search sorts by squared distance then stable ID. Each row requests three results so that removing a self-match still leaves up to two outgoing edges. Candidate filtering leaves the set of query vertices intact. An invalid embedding has no incident edges.

GPUHashIndex maps each stable ID to its source row. GPUHashIndexQuery translates the query-major slots. A single dispatch skips self and missing entries, preserves order and initializes all unused endpoints to `0xffffffff`. Topology counts these as invalid edges and excludes them from both compressed directions. Tests compare offsets, edge IDs and adjacency per vertex independently of insertion order.

## What the test measures

The fixture runs exact search and two-list IVF-Flat with expansion disabled. The first submission builds the ID dictionary and, for IVF, the index. Filter edits reuse both while the dataset stays fixed. Restoring the initial filter must take fewer dispatches than the first submission and match the same CPU reference. Each filter submission includes search, mapping, both adjacency directions, 12 PageRank iterations and an L1 residual check. The comparison uses a double-precision CPU scatter implementation with damping 0.85 and uniform dangling mass. Only the final comparison runs again when the tolerance changes. It reports convergence at the fixed budget and does not terminate iterations early.

| All eligible candidates | Directed neighbor recall | L1 distance from exact reference ranks |
| --- | ---: | ---: |
| Exact | 14/14 | < 0.00001 |
| Both lists | 14/14 | < 0.00001 |
| One list | 13/14 | 0.4243 |

On this deliberately small fixture, dropping one edge changes the rank distribution substantially. The one-list path also checks against a CPU search restricted to the assigned list and ranks computed from the resulting edges. This separates search approximation from ranking errors. The fixture cycles through unrestricted, restricted, empty and restored candidates. Timings, throughput, duplicate application IDs and incremental index updates are outside its scope.
