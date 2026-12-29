export type DocsTab<TabId extends string> = {id: TabId; label: string; href: string};

export type DocsTabGroup<TabId extends string> = {
  id: string;
  label: string;
  tabs: readonly DocsTab<TabId>[];
};

/** Documentation identifiers for the high-level experimental modules. */
export type ExperimentalDocsTabId =
  | 'overview'
  | 'scene-renderer'
  | 'deferred-scene-renderer'
  | 'pbr-environment'
  | 'gpu-project'
  | 'geospatial'
  | 'gpu-dggs'
  | 'gpu-raster'
  | 'gpu-raster-concepts'
  | 'gpu-raster-operations'
  | 'gpu-graph'
  | 'gpu-graph-operations'
  | 'gpu-graph-topology'
  | 'gpu-graph-traversal'
  | 'gpu-graph-connectivity'
  | 'gpu-graph-metrics'
  | 'gpu-graph-layouts'
  | 'gpu-dataframe'
  | 'gpu-dataframe-operations'
  | 'gpu-dataframe-expressions'
  | 'gpu-dataframe-aggregation'
  | 'gpu-dataframe-sorting'
  | 'gpu-dataframe-indexes-joins'
  | 'gpu-sql'
  | 'gpu-crossfilter'
  | 'gpu-trace'
  | 'gpu-trace-algorithms'
  | 'trace-scene'
  | 'trace-interaction'
  | 'trace-picking'
  | 'trace-temporal-index'
  | 'trace-aggregation'
  | 'trace-critical-path'
  | 'trace-comparison'
  | 'trace-anomaly-scoring'
  | 'g-buffer'
  | 'deferred-lighting'
  | 'clustered-lighting'
  | 'mls-mpm-fluid-simulation'
  | 'spectral-ocean-simulation'
  | 'volumetric-fire-simulation'
  | 'shadow-map-renderer'
  | 'spectral-caustics-renderer'
  | 'glass-material'
  | 'reflective-material'
  | 'a-buffer-renderer'
  | 'wboit-renderer';

/** Documentation identifiers for GPU Core and its operation references. */
export type GPUCoreDocsTabId =
  | 'overview'
  | 'tutorial'
  | 'recipes'
  | 'concepts'
  | 'resources'
  | 'command-graph'
  | 'incremental-execution'
  | 'texture-history'
  | 'scan'
  | 'segmented-scan'
  | 'scatter'
  | 'gather'
  | 'galloping-search'
  | 'compaction'
  | 'flag-offsets'
  | 'segment-offsets'
  | 'segmented-layout'
  | 'mask'
  | 'visibility-workflow'
  | 'bucket-partition'
  | 'virtual-geometry'
  | 'hierarchy-layout'
  | 'graph-traversal'
  | 'ancestor-projection'
  | 'sort'
  | 'segmented-sort'
  | 'transpose'
  | 'fft1d'
  | 'fft2d'
  | 'convolution'
  | 'reduction'
  | 'segmented-reduction'
  | 'run-length-encode'
  | 'elementwise'
  | 'matvec'
  | 'matmul'
  | 'histogram'
  | 'grid-binning'
  | 'grid-aggregation'
  | 'grid-index'
  | 'grid-index-query'
  | 'point-spatial-filter'
  | 'bvh'
  | 'segmented-bvh'
  | 'bvh-query'
  | 'spatial-benchmark'
  | 'scene'
  | 'scene-adapters'
  | 'scene-draw-generation'
  | 'scene-resource-groups'
  | 'group-aggregation'
  | 'hash-index'
  | 'batch-hash-index'
  | 'hash-join'
  | 'batch-hash-join'
  | 'index-picking'
  | 'readback-ring'
  | 'draw-command-buffer';

export const EXPERIMENTAL_DOCS_TAB_GROUPS: readonly DocsTabGroup<ExperimentalDocsTabId>[] = [
  {
    id: 'experimental-overview',
    label: 'Experimental overview',
    tabs: [{id: 'overview', label: 'Overview', href: '/docs/packages/graph'}]
  },
  {
    id: 'scene-rendering',
    label: 'Scene rendering',
    tabs: [
      {id: 'scene-renderer', label: 'Scene Renderer', href: '/docs/packages/anari/api/scene-renderer'},
      {id: 'deferred-scene-renderer', label: 'Deferred Scenes', href: '/docs/packages/anari/api/deferred-scene-renderer'},
      {id: 'pbr-environment', label: 'PBR Environments', href: '/docs/packages/anari/api/pbr-environment'}
    ]
  },
  {
    id: 'gpu-project',
    label: 'GPU Project',
    tabs: [
      {id: 'gpu-project', label: 'Projection', href: '/docs/packages/graph/gpu-project'},
      {id: 'geospatial', label: 'Geospatial Kernels', href: '/docs/packages/graph/gpu-geospatial'},
      {id: 'gpu-dggs', label: 'DGGS', href: '/docs/packages/graph/gpu-dggs'}
    ]
  },
  {
    id: 'gpu-raster',
    label: 'GPU Raster',
    tabs: [
      {id: 'gpu-raster', label: 'Overview', href: '/docs/packages/graph/gpu-raster'},
      {id: 'gpu-raster-concepts', label: 'Concepts', href: '/docs/packages/graph/gpu-raster/concepts'},
      {id: 'gpu-raster-operations', label: 'Operations', href: '/docs/packages/graph/gpu-raster/operations'}
    ]
  },
  {
    id: 'gpu-graph',
    label: 'GPU Graph Algorithms',
    tabs: [
      {id: 'gpu-graph', label: 'Overview', href: '/docs/packages/graph/gpu-graph-algorithms'},
      {id: 'gpu-graph-operations', label: 'Operations', href: '/docs/packages/graph/gpu-graph-algorithms/gpu-graph-operations'},
      {id: 'gpu-graph-topology', label: 'Topology', href: '/docs/packages/graph/gpu-graph-algorithms/gpu-graph-topology'},
      {id: 'gpu-graph-traversal', label: 'Traversal', href: '/docs/packages/graph/gpu-graph-algorithms/gpu-graph-traversal'},
      {id: 'gpu-graph-connectivity', label: 'Connectivity', href: '/docs/packages/graph/gpu-graph-algorithms/gpu-graph-connectivity'},
      {id: 'gpu-graph-metrics', label: 'Metrics', href: '/docs/packages/graph/gpu-graph-algorithms/gpu-graph-metrics'},
      {id: 'gpu-graph-layouts', label: 'Layouts', href: '/docs/packages/graph/gpu-graph-algorithms/gpu-graph-layouts'}
    ]
  },
  {
    id: 'gpu-dataframe',
    label: 'GPU Dataframe',
    tabs: [
      {id: 'gpu-dataframe', label: 'Overview', href: '/docs/packages/graph/gpu-dataframe'},
      {id: 'gpu-dataframe-operations', label: 'Operations', href: '/docs/packages/graph/gpu-dataframe/gpu-dataframe-operations'},
      {id: 'gpu-dataframe-expressions', label: 'Expressions', href: '/docs/packages/graph/gpu-dataframe/gpu-dataframe-expressions'},
      {id: 'gpu-dataframe-aggregation', label: 'Aggregation', href: '/docs/packages/graph/gpu-dataframe/gpu-dataframe-aggregation'},
      {id: 'gpu-dataframe-sorting', label: 'Sorting', href: '/docs/packages/graph/gpu-dataframe/gpu-dataframe-sorting'},
      {id: 'gpu-dataframe-indexes-joins', label: 'Indexes & Joins', href: '/docs/packages/graph/gpu-dataframe/gpu-dataframe-indexes-joins'},
      {id: 'gpu-sql', label: 'SQL', href: '/docs/packages/graph/gpu-sql/query-api'}
    ]
  },
  {
    id: 'gpu-crossfilter',
    label: 'GPU Crossfilter',
    tabs: [{id: 'gpu-crossfilter', label: 'Overview', href: '/docs/packages/graph/gpu-crossfilter'}]
  },
  {
    id: 'gpu-trace-scene',
    label: 'GPU Trace scene and interaction',
    tabs: [
      {id: 'gpu-trace', label: 'Overview', href: '/docs/packages/graph/gpu-trace'},
      {id: 'gpu-trace-algorithms', label: 'Algorithms', href: '/docs/packages/graph/gpu-trace/gpu-trace-algorithms'},
      {id: 'trace-scene', label: 'Scene', href: '/docs/packages/graph/gpu-trace/scene'},
      {id: 'trace-interaction', label: 'Interaction', href: '/docs/packages/graph/gpu-trace/interaction'},
      {id: 'trace-picking', label: 'Picking', href: '/docs/packages/graph/gpu-trace/picking'}
    ]
  },
  {
    id: 'gpu-trace-analysis',
    label: 'GPU Trace analysis',
    tabs: [
      {id: 'trace-temporal-index', label: 'Time Index', href: '/docs/packages/graph/gpu-trace/temporal-index'},
      {id: 'trace-aggregation', label: 'Aggregation', href: '/docs/packages/graph/gpu-trace/aggregation'},
      {id: 'trace-critical-path', label: 'Critical Path', href: '/docs/packages/graph/gpu-trace/critical-path'},
      {id: 'trace-comparison', label: 'Comparison', href: '/docs/packages/graph/gpu-trace/comparison'},
      {id: 'trace-anomaly-scoring', label: 'Anomalies', href: '/docs/packages/graph/gpu-trace/anomaly-scoring'}
    ]
  },
  {
    id: 'lighting-and-shadows',
    label: 'Lighting and shadows',
    tabs: [
      {id: 'g-buffer', label: 'GBuffer', href: '/docs/packages/anari/api/g-buffer'},
      {id: 'deferred-lighting', label: 'Deferred Lighting', href: '/docs/packages/anari/api/deferred-lighting'},
      {id: 'clustered-lighting', label: 'Clustered Lighting', href: '/docs/packages/anari/api/clustered-lighting'},
      {id: 'shadow-map-renderer', label: 'Shadow Maps', href: '/docs/packages/anari/api/shadow-map-renderer'}
    ]
  },
  {
    id: 'materials-and-transparency',
    label: 'Materials and transparency',
    tabs: [
      {id: 'spectral-caustics-renderer', label: 'Spectral Caustics', href: '/docs/packages/anari/api/spectral-caustics-renderer'},
      {id: 'glass-material', label: 'Glass', href: '/docs/packages/engine/materials/glass-material'},
      {id: 'reflective-material', label: 'Reflective', href: '/docs/packages/engine/materials/reflective-material'},
      {id: 'a-buffer-renderer', label: 'A-Buffer', href: '/docs/packages/anari/api/a-buffer-renderer'},
      {id: 'wboit-renderer', label: 'WBOIT', href: '/docs/packages/anari/api/wboit-renderer'}
    ]
  },
  {
    id: 'simulation',
    label: 'Simulation',
    tabs: [
      {id: 'mls-mpm-fluid-simulation', label: 'MLS-MPM Fluid', href: '/docs/packages/graph/gpu-simulation/mls-mpm-fluid-simulation'},
      {id: 'spectral-ocean-simulation', label: 'Spectral Ocean', href: '/docs/packages/graph/gpu-simulation/spectral-ocean-simulation'},
      {id: 'volumetric-fire-simulation', label: 'Volumetric Fire', href: '/docs/packages/graph/gpu-simulation/volumetric-fire-simulation'}
    ]
  }
];

const GPU_CORE_DOCS_TABS: Record<GPUCoreDocsTabId, DocsTab<GPUCoreDocsTabId>> = {
  overview: {id: 'overview', label: 'Overview', href: '/docs/packages/graph/gpu-primitives'},
  tutorial: {id: 'tutorial', label: 'Tutorial', href: '/docs/packages/graph/api/tutorial'},
  recipes: {id: 'recipes', label: 'Cookbook', href: '/docs/packages/graph/api/recipes'},
  concepts: {id: 'concepts', label: 'Concepts', href: '/docs/packages/graph/api/concepts'},
  resources: {id: 'resources', label: 'Buffers and textures', href: '/docs/packages/graph/gpu-primitives/resources'},
  'command-graph': {id: 'command-graph', label: 'Command Graph', href: '/docs/packages/graph/api/gpu-command-graph'},
  'incremental-execution': {id: 'incremental-execution', label: 'Incremental Execution', href: '/docs/packages/graph/gpu-primitives/gpu-incremental-execution'},
  'texture-history': {id: 'texture-history', label: 'Texture History', href: '/docs/packages/graph/gpu-primitives/gpu-texture-history'},
  scan: {id: 'scan', label: 'Scan', href: '/docs/packages/graph/gpu-primitives/gpu-scan'},
  'segmented-scan': {id: 'segmented-scan', label: 'Segmented Scan', href: '/docs/packages/graph/gpu-primitives/gpu-segmented-scan'},
  scatter: {id: 'scatter', label: 'Scatter', href: '/docs/packages/graph/gpu-primitives/gpu-scatter'},
  gather: {id: 'gather', label: 'Gather', href: '/docs/packages/graph/gpu-primitives/gpu-gather'},
  'galloping-search': {id: 'galloping-search', label: 'Galloping Search', href: '/docs/packages/graph/gpu-primitives/gpu-galloping-search'},
  compaction: {id: 'compaction', label: 'Compaction', href: '/docs/packages/graph/gpu-primitives/gpu-compaction'},
  'flag-offsets': {id: 'flag-offsets', label: 'Flag Offsets', href: '/docs/packages/graph/gpu-primitives/gpu-flag-offsets'},
  'segment-offsets': {id: 'segment-offsets', label: 'Segment Offsets', href: '/docs/packages/graph/gpu-primitives/gpu-segment-offsets'},
  'segmented-layout': {id: 'segmented-layout', label: 'Segmented Layout', href: '/docs/packages/graph/gpu-primitives/gpu-segmented-layout'},
  mask: {id: 'mask', label: 'Masks', href: '/docs/packages/graph/gpu-primitives/gpu-mask'},
  'visibility-workflow': {id: 'visibility-workflow', label: 'Visibility', href: '/docs/packages/graph/gpu-primitives/gpu-visibility-workflow'},
  'bucket-partition': {id: 'bucket-partition', label: 'Bucket Partition', href: '/docs/packages/graph/gpu-primitives/gpu-bucket-partition'},
  'virtual-geometry': {id: 'virtual-geometry', label: 'Virtual Geometry', href: '/docs/packages/graph/gpu-primitives/gpu-virtual-geometry-selection'},
  'hierarchy-layout': {id: 'hierarchy-layout', label: 'Hierarchy', href: '/docs/packages/graph/gpu-primitives/gpu-hierarchy-layout'},
  'graph-traversal': {id: 'graph-traversal', label: 'Traversal', href: '/docs/packages/graph/gpu-primitives/gpu-graph-traversal'},
  'ancestor-projection': {id: 'ancestor-projection', label: 'Ancestors', href: '/docs/packages/graph/gpu-primitives/gpu-ancestor-projection'},
  sort: {id: 'sort', label: 'Sort', href: '/docs/packages/graph/gpu-primitives/gpu-sort'},
  'segmented-sort': {id: 'segmented-sort', label: 'Segmented Sort', href: '/docs/packages/graph/gpu-primitives/gpu-segmented-sort'},
  transpose: {id: 'transpose', label: 'Transpose', href: '/docs/packages/graph/gpu-primitives/gpu-transpose'},
  fft1d: {id: 'fft1d', label: 'FFT 1D', href: '/docs/packages/graph/gpu-primitives/gpu-fft1d'},
  fft2d: {id: 'fft2d', label: 'FFT 2D', href: '/docs/packages/graph/gpu-primitives/gpu-fft2d'},
  convolution: {id: 'convolution', label: 'Convolution', href: '/docs/packages/graph/gpu-primitives/gpu-convolution'},
  reduction: {id: 'reduction', label: 'Reduction', href: '/docs/packages/graph/gpu-primitives/gpu-reduction'},
  'segmented-reduction': {id: 'segmented-reduction', label: 'Segmented Reduction', href: '/docs/packages/graph/gpu-primitives/gpu-segmented-reduction'},
  'run-length-encode': {id: 'run-length-encode', label: 'RLE and Unique', href: '/docs/packages/graph/gpu-primitives/gpu-run-length-encode'},
  elementwise: {id: 'elementwise', label: 'Elementwise', href: '/docs/packages/graph/gpu-primitives/gpu-elementwise'},
  matvec: {id: 'matvec', label: 'MatVec', href: '/docs/packages/graph/gpu-primitives/gpu-matvec'},
  matmul: {id: 'matmul', label: 'MatMul', href: '/docs/packages/graph/gpu-primitives/gpu-matmul'},
  histogram: {id: 'histogram', label: 'Histogram', href: '/docs/packages/graph/gpu-primitives/gpu-histogram'},
  'group-aggregation': {id: 'group-aggregation', label: 'Group Aggregation', href: '/docs/packages/graph/gpu-primitives/gpu-group-aggregation'},
  'grid-binning': {id: 'grid-binning', label: 'Grid Binning', href: '/docs/packages/graph/gpu-primitives/gpu-grid-binning'},
  'grid-aggregation': {id: 'grid-aggregation', label: 'Grid Aggregation', href: '/docs/packages/graph/gpu-primitives/gpu-grid-aggregation'},
  'grid-index': {id: 'grid-index', label: 'Grid Index', href: '/docs/packages/graph/gpu-primitives/gpu-grid-index'},
  'grid-index-query': {id: 'grid-index-query', label: 'Grid Query', href: '/docs/packages/graph/gpu-primitives/gpu-grid-index-query'},
  'point-spatial-filter': {id: 'point-spatial-filter', label: 'Point Filter', href: '/docs/packages/graph/gpu-primitives/gpu-point-spatial-filter'},
  bvh: {id: 'bvh', label: 'BVH', href: '/docs/packages/graph/gpu-spatial-index/gpu-bvh'},
  'segmented-bvh': {id: 'segmented-bvh', label: 'Segmented BVH', href: '/docs/packages/graph/gpu-spatial-index/gpu-segmented-bvh'},
  'bvh-query': {id: 'bvh-query', label: 'BVH Query', href: '/docs/packages/graph/gpu-spatial-index/gpu-bvh-query'},
  'spatial-benchmark': {id: 'spatial-benchmark', label: 'Spatial Benchmark', href: '/docs/packages/graph/gpu-spatial-index/gpu-spatial-query-benchmark'},
  scene: {id: 'scene', label: 'Scene', href: '/docs/packages/graph/gpu-scene/scene-api'},
  'scene-adapters': {id: 'scene-adapters', label: 'Scene Adapters', href: '/docs/packages/graph/gpu-scene/gpu-scene-adapters'},
  'scene-draw-generation': {id: 'scene-draw-generation', label: 'Scene Draws', href: '/docs/packages/graph/gpu-scene/gpu-scene-draw-generation'},
  'scene-resource-groups': {id: 'scene-resource-groups', label: 'Scene Groups', href: '/docs/packages/graph/gpu-scene/gpu-scene-resource-groups'},
  'index-picking': {id: 'index-picking', label: 'Picking', href: '/docs/packages/graph/gpu-scene/gpu-index-picking-target'},
  'hash-index': {id: 'hash-index', label: 'Hash Index', href: '/docs/packages/graph/gpu-primitives/gpu-hash-index'},
  'batch-hash-index': {id: 'batch-hash-index', label: 'Batch Hash Index', href: '/docs/packages/graph/gpu-primitives/gpu-batch-hash-index'},
  'hash-join': {id: 'hash-join', label: 'Hash Join', href: '/docs/packages/graph/gpu-primitives/gpu-hash-join'},
  'batch-hash-join': {id: 'batch-hash-join', label: 'Batch Join', href: '/docs/packages/graph/gpu-primitives/gpu-batch-hash-join'},
  'readback-ring': {id: 'readback-ring', label: 'Readback Ring', href: '/docs/packages/graph/api/gpu-readback-ring'},
  'draw-command-buffer': {id: 'draw-command-buffer', label: 'Indirect Draw', href: '/docs/packages/graph/gpu-primitives/draw-command-buffer'}
};

function getGPUCoreTabs(
  tabIds: readonly GPUCoreDocsTabId[]
): readonly DocsTab<GPUCoreDocsTabId>[] {
  return tabIds.map(tabId => GPU_CORE_DOCS_TABS[tabId]);
}

export const GPU_CORE_DOCS_TAB_GROUPS: readonly DocsTabGroup<GPUCoreDocsTabId>[] = [
  {id: 'learning', label: 'Learn GPU Core', tabs: getGPUCoreTabs(['overview', 'tutorial', 'recipes', 'concepts'])},
  {id: 'graph-execution', label: 'Graph execution', tabs: getGPUCoreTabs(['command-graph', 'resources', 'incremental-execution', 'texture-history', 'readback-ring', 'draw-command-buffer'])},
  {id: 'data-movement', label: 'Data movement', tabs: getGPUCoreTabs(['scan', 'segmented-scan', 'scatter', 'gather'])},
  {id: 'selection-and-compaction', label: 'Selection and compaction', tabs: getGPUCoreTabs(['galloping-search', 'compaction', 'segmented-layout', 'mask', 'visibility-workflow', 'bucket-partition', 'virtual-geometry'])},
  {id: 'hierarchies-and-traversal', label: 'Hierarchies and traversal', tabs: getGPUCoreTabs(['hierarchy-layout', 'graph-traversal', 'ancestor-projection'])},
  {id: 'sorting-and-transforms', label: 'Sorting and transforms', tabs: getGPUCoreTabs(['sort', 'segmented-sort', 'transpose', 'fft1d', 'fft2d', 'convolution'])},
  {id: 'aggregation', label: 'Aggregation', tabs: getGPUCoreTabs(['reduction', 'segmented-reduction', 'run-length-encode', 'histogram', 'group-aggregation'])},
  {id: 'dense-compute', label: 'Dense compute', tabs: getGPUCoreTabs(['elementwise', 'matvec', 'matmul'])},
  {id: 'spatial-grids', label: 'Spatial grids', tabs: getGPUCoreTabs(['grid-binning', 'grid-aggregation', 'grid-index', 'grid-index-query', 'point-spatial-filter'])},
  {id: 'spatial-hierarchies', label: 'Spatial hierarchies', tabs: getGPUCoreTabs(['bvh', 'segmented-bvh', 'bvh-query', 'spatial-benchmark'])},
  {id: 'gpu-scenes', label: 'GPU scenes', tabs: getGPUCoreTabs(['scene', 'scene-adapters', 'scene-draw-generation', 'scene-resource-groups', 'index-picking'])},
  {id: 'hash-indexes-and-joins', label: 'Hash indexes and joins', tabs: getGPUCoreTabs(['hash-index', 'batch-hash-index', 'hash-join', 'batch-hash-join'])}
];
