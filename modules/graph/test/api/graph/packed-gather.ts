// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer, ComputePass, Device} from '@luma.gl/core/api';
import {Kernel} from '@luma.gl/graph/api';

/** Options for the RFC prototype. Each table starts with the active row count. */
type PackedGatherOptions = {
  /** Maximum number of index/value pairs, including unused capacity. */
  capacity: number;
  /** Header size including the count and any padding, in 32-bit words. */
  headerWords?: number;
  /** Request typed reads when the WGSL compiler supports them. */
  preferTypedReads?: boolean;
};

/** Create a reusable kernel that borrows both buffers for each dispatch. */
export function createPackedGather(device: Device, options: PackedGatherOptions) {
  const {capacity, headerWords = 1, preferTypedReads = false} = options;
  const size = 4 * headerWords + 8 * capacity;
  const workgroups = Math.ceil(capacity / 64);
  if (
    !Number.isSafeInteger(capacity) ||
    capacity < 0 ||
    !Number.isSafeInteger(headerWords) ||
    headerWords < 1 ||
    size > Math.min(0xffffffff, device.limits.maxStorageBufferBindingSize) ||
    workgroups > device.limits.maxComputeWorkgroupsPerDimension
  ) {
    throw new RangeError('Invalid packed gather layout');
  }
  const typed = preferTypedReads && device.wgslLanguageFeatures.has('buffer_view');
  const kernel = new Kernel(device, {
    source: getGatherSource(typed, headerWords),
    shaderLayout: {
      bindings: [
        {name: 'packed', type: 'read-only-storage', group: 0, location: 0},
        {name: 'result', type: 'storage', group: 0, location: 1}
      ]
    }
  });
  return {
    /** Actual shader selection, including the automatic fallback. */
    typed,
    /** The offset selects the bound range. Shader offsets are relative to that range. */
    dispatch(pass: ComputePass, packed: Buffer, result: Buffer, byteOffset = 0) {
      if (
        !Number.isSafeInteger(byteOffset) ||
        byteOffset < 0 ||
        byteOffset % device.limits.minStorageBufferOffsetAlignment !== 0 ||
        byteOffset > packed.byteLength - size ||
        result.byteLength < 4 * capacity ||
        packed === result
      ) {
        throw new RangeError('Invalid packed gather binding');
      }
      if (!capacity) return;
      kernel.dispatch(pass, {
        bindings: {
          packed: {buffer: packed, offset: byteOffset, size},
          result: {buffer: result, size: 4 * capacity}
        },
        x: workgroups
      });
    },
    /** Release the pipeline resources without destroying the caller's data. */
    destroy: () => kernel.destroy()
  };
}

/** Generate just the declaration and reader for the selected language features. */
function getGatherSource(typed: boolean, headerWords: number): string {
  const reader = typed
    ? `
  let columnBytes = count * 4u;
  let indices = bufferArrayView<array<u32>>(&packed, ${headerWords * 4}u, columnBytes);
  let values = bufferArrayView<array<f32>>(&packed, ${headerWords * 4}u + columnBytes, columnBytes);
  let index = (*indices)[row];
  if (index < count) { result[row] = (*values)[index]; }`
    : `
  let index = packed[${headerWords}u + row];
  if (index < count) { result[row] = bitcast<f32>(packed[${headerWords}u + count + index]); }`;
  return `${typed ? 'requires buffer_view;' : ''}
@group(0) @binding(0) var<storage, read> packed: ${typed ? 'buffer' : 'array<u32>'};
@group(0) @binding(1) var<storage, read_write> result: array<f32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation:vec3u) {
  let row = invocation.x;
  if (row >= arrayLength(&result)) { return; }
  // The output binding is exactly capacity words. Reject oversized headers before
  // multiplying or forming a view. Invalid rows and unused capacity read as zero.
  result[row] = 0.0;
  let count = ${typed ? '*bufferView<u32>(&packed, 0u)' : 'packed[0]'};
  if (count > arrayLength(&result) || row >= count) { return; }
  ${reader}
}`;
}
