// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// SPDX-FileComment: Independently implemented for WebGPU; inspired by NVIDIA RAPIDS cuDF.

import type {GPUTypeMap} from '../api/tables/gpu-schema';
import type {GPUGraphDataView, GPUGraphVectorView} from '../api/graph/commands/gpu-command-graph';
import {createTransientView, getViewElementOffset} from '../api/graph/utils/graph-data-view-utils';
import {
  addGPUAnalyticsComputePass,
  getGPUAnalyticsInvocationIndexSource,
  getGPUAnalyticsShaderType,
  getGPUSortNumericKeyExpression,
  LU_ANALYTICS_WORKGROUP_SIZE,
  type GPUAnalyticsScalarFormat
} from './gpu-analytics-compiler-utils';
import type {GPUDataFrameQueryExtensionContext} from './gpu-query-compiler';
import type {GPUDataFrameNormalizedSortOptions} from './gpu-sort-query';

const PACKED_TOP_ROW_MINIMUM_COUNT = 65536;

type GlobalOutput = {
  rows: GPUGraphDataView<'uint32'>;
  count: GPUGraphDataView<'uint32'>;
};

/** Keeps explicit sort algorithms, nullable keys, and small inputs on existing sort paths. */
export function canSelectGPUTopRow<Selection extends GPUTypeMap>(
  context: GPUDataFrameQueryExtensionContext<Selection>,
  column: keyof Selection & string,
  options: GPUDataFrameNormalizedSortOptions
): boolean {
  return (
    options.limit === 1 &&
    !options.offset &&
    options.algorithm === 'auto' &&
    context.table.numRows >= PACKED_TOP_ROW_MINIMUM_COUNT &&
    context.graph.device.features.has('atomic-vec2u-min-max') &&
    !context.table.schema.fields.find(field => field.name === column)?.nullable
  );
}

/** Selects the first stable row per batch, or one stable row across the original source batches. */
export function addGPUDataFrameTopRow<Selection extends GPUTypeMap>(
  context: GPUDataFrameQueryExtensionContext<Selection>,
  id: string,
  input: GPUGraphVectorView<GPUAnalyticsScalarFormat>,
  options: GPUDataFrameNormalizedSortOptions,
  global?: GlobalOutput
): void {
  const {graph} = context;
  const createWinner = (winnerId: string) => createTransientView(graph, winnerId, 'uint32x2', 1);
  const globalWinner = global ? createWinner(`${id}-winner`) : undefined;
  const clearWinner = (passId: string, winner: GPUGraphDataView<'uint32x2'>) => {
    addGPUAnalyticsComputePass(graph, {
      id: passId,
      source: /* wgsl */ `
@group(0) @binding(0) var<storage, read_write> winner: vec2<u32>;
${
  global
    ? `@group(0) @binding(1) var<storage, read_write> globalRows: array<u32>;
@group(0) @binding(2) var<storage, read_write> globalCount: array<u32>;`
    : ''
}
@compute @workgroup_size(1)
fn main() {
  winner = vec2<u32>(0u);
  ${
    global
      ? `globalRows[${getViewElementOffset(global.rows)}u] = 0u;
  globalCount[${getViewElementOffset(global.count)}u] = 0u;`
      : ''
  }
}`,
      bindings: {
        winner,
        ...(global ? {globalRows: global.rows, globalCount: global.count} : {})
      },
      resources: [
        {buffer: winner, usage: 'storage-write'},
        ...(global
          ? ([
              {buffer: global.rows, usage: 'storage-write'},
              {buffer: global.count, usage: 'storage-write'}
            ] as const)
          : [])
      ],
      length: 1
    });
  };
  if (globalWinner) clearWinner(`${id}-clear`, globalWinner);

  const batches = [];
  let ordinalOffset = 0;
  for (const [batchIndex, values] of input.data.entries()) {
    const batch = context.table.batches[batchIndex];
    if (values.length > 0) {
      const prefix = `${id}-batch-${batchIndex}`;
      const winner = globalWinner ?? createWinner(`${prefix}-winner`);
      if (!globalWinner) clearWinner(`${prefix}-clear`, winner);
      const selection = context.selectionMask.data[batchIndex];
      const firstOrdinal = globalWinner ? ordinalOffset : 0;
      batches.push({
        prefix,
        selection,
        winner,
        ordinalOffset: firstOrdinal,
        sourceOffset: batch.sourceInfo?.sourceRowIndexOffset ?? ordinalOffset,
        indices: context.rowIndices.data[batchIndex],
        count: context.selectedCounts.data[batchIndex]
      });
      const ascending = options.direction === 'ascending';
      // Ordered finite and infinite float keys leave room at both ends for NaN.
      const nanKey = options.nans === 'first' ? '0xffffffffu' : '0u';
      const key = getGPUSortNumericKeyExpression(values.format);
      addGPUAnalyticsComputePass(graph, {
        id: `${prefix}-reduce`,
        source: /* wgsl */ `
enable atomic_vec2u_min_max;

@group(0) @binding(0) var<storage, read> inputValues: array<${getGPUAnalyticsShaderType(values.format)}>;
@group(0) @binding(1) var<storage, read> selectionMask: array<u32>;
@group(0) @binding(2) var<storage, read_write> winner: atomic<vec2<u32>>;
@compute @workgroup_size(${LU_ANALYTICS_WORKGROUP_SIZE})
fn main(
  @builtin(local_invocation_index) localInvocationIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  ${getGPUAnalyticsInvocationIndexSource(graph, values.length)}
  if (index >= ${values.length}u || selectionMask[${getViewElementOffset(selection)}u + index] == 0u) { return; }
  let value = inputValues[${getViewElementOffset(values)}u + index];
  var key = ${ascending ? `~(${key})` : key};
  ${values.format === 'float32' ? `if ((bitcast<u32>(value) & 0x7fffffffu) > 0x7f800000u) { key = ${nanKey}; }` : ''}
  atomicStoreMax(&winner, vec2<u32>(~(${firstOrdinal}u + index), key));
}`,
        bindings: {inputValues: values, selectionMask: selection, winner},
        resources: [
          {buffer: values, usage: 'storage-read'},
          {buffer: selection, usage: 'storage-read'},
          {buffer: winner, usage: 'storage-read-write'}
        ],
        length: values.length
      });
    }
    ordinalOffset += values.length;
  }

  for (const {prefix, selection, winner, ordinalOffset, sourceOffset, indices, count} of batches) {
    addGPUAnalyticsComputePass(graph, {
      id: `${prefix}-publish`,
      source: /* wgsl */ `
@group(0) @binding(0) var<storage, read> winner: vec2<u32>;
@group(0) @binding(1) var<storage, read_write> selectionMask: array<u32>;
@group(0) @binding(2) var<storage, read_write> outputIndices: array<u32>;
@group(0) @binding(3) var<storage, read_write> selectedCount: array<u32>;
${
  global
    ? `@group(0) @binding(4) var<storage, read_write> globalRows: array<u32>;
@group(0) @binding(5) var<storage, read_write> globalCount: array<u32>;`
    : ''
}
@compute @workgroup_size(${LU_ANALYTICS_WORKGROUP_SIZE})
fn main(
  @builtin(local_invocation_index) localInvocationIndex: u32,
  @builtin(workgroup_id) workgroupId: vec3<u32>
) {
  ${getGPUAnalyticsInvocationIndexSource(graph, selection.length)}
  if (index >= ${selection.length}u) { return; }
  let winnerOrdinal = ~winner.x;
  let ordinal = ${ordinalOffset}u + index;
  let selected = winnerOrdinal == ordinal;
  selectionMask[${getViewElementOffset(selection)}u + index] = u32(selected);
  let localWinner = winnerOrdinal - ${ordinalOffset}u;
  let hasWinner = localWinner < ${selection.length}u;
  outputIndices[${getViewElementOffset(indices)}u + index] =
    select(0u, ${sourceOffset}u + localWinner, hasWinner && index == 0u);
  if (index == 0u) {
    selectedCount[${getViewElementOffset(count)}u] = u32(hasWinner);
  }
  ${
    global
      ? `if (ordinal != 0u) { globalRows[${getViewElementOffset(global.rows)}u + ordinal] = 0u; }
  if (selected) {
    globalRows[${getViewElementOffset(global.rows)}u] = ${sourceOffset}u + index;
    globalCount[${getViewElementOffset(global.count)}u] = 1u;
  }`
      : ''
  }
}`,
      bindings: {
        winner,
        selectionMask: selection,
        outputIndices: indices,
        selectedCount: count,
        ...(global ? {globalRows: global.rows, globalCount: global.count} : {})
      },
      resources: [
        {buffer: winner, usage: 'storage-read'},
        {buffer: selection, usage: 'storage-write'},
        {buffer: indices, usage: 'storage-write'},
        {buffer: count, usage: 'storage-write'},
        ...(global
          ? ([
              {buffer: global.rows, usage: 'storage-write'},
              {buffer: global.count, usage: 'storage-write'}
            ] as const)
          : [])
      ],
      length: selection.length
    });
  }
}
