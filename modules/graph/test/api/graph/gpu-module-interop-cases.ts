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

/** Caller-encoded workflows consuming a live GPU count. */
export const selectionCases = {
  points: [
    'Point radius → grouped counts + compaction → gather → indirect draw',
    'Six points, one invalid, repeated labels and a shrinking instance count'
  ],
  trace: [
    'Crossfilter → trace window → envelope + compacted detail gather',
    'Eight spans, two bins, changing brush and independent sample validity'
  ]
} as const;

/** Complete caller-encoded spatial workflow. */
export const spatialCase = 'Arrow → projection → polygon → regional counts + indirect map';

/** Packed page decode followed by selection. */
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
    `| ${parquetCase} | Two packed pages, three and two rows | Untested | Untested | Yes | Untested | Short second page |`,
    ...Object.values(selectionCases).map(
      ([workflow, layout]) =>
        `| ${workflow} | ${layout} | Untested | Untested | Yes | Untested | Invalid gather count view |`
    ),
    `| ${spatialCase} | Three uneven batches, a hole, batch replacement and target resize | Untested | Untested | Yes | Untested | Changed batch layout |`
  ].join('\n');
}
