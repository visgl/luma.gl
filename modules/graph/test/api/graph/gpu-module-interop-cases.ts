// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Each named workflow must supply a browser fixture that passes the same replay checks. */
export const replayCases = {
  point: [
    'Point cloud radius → stable compaction',
    'One float32x3 cloud, inclusive radius, empty selection'
  ],
  mesh: [
    'Face normals → vertex normals → expression → stable compaction',
    'Packed triangles, incidence offsets, isolated vertex'
  ],
  raster: [
    'Raster threshold → stable compaction',
    '2 × 2 pixels with validity, nodata and a resident cutoff'
  ],
  range: [
    'Raster range → stable compaction',
    'Literal bounds reused by the caller after graph construction'
  ],
  volume: [
    'Volume threshold → stable compaction',
    '2 × 1 × 2 voxels with validity, nodata and a resident cutoff'
  ],
  trace: [
    'Trace window → time-series envelope → expression → stable compaction',
    'Eight spans, four bins, changing range and validity'
  ]
} as const;

export const parquetCase = 'Parquet PLAIN BOOLEAN → dataframe filter → stable compaction';

/** Render only the modes exercised by the associated browser tests. */
export function renderCompatibilityMatrix(): string {
  return [
    '| WebGPU workflow | Tested layout | Ordinary run | Cached run | Caller encoding | Persistent rebind | Rejection |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...Object.values(replayCases).map(
      ([workflow, layout]) =>
        `| ${workflow} | ${layout} | Yes | Yes | Yes | Yes | Wrong row count, aliased target |`
    ),
    `| ${parquetCase} | Two packed pages, three and two rows | Untested | Untested | Yes | Untested | Short second page |`
  ].join('\n');
}
