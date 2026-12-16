// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer} from '@luma.gl/core/api';
import {GPUData, GPUVector, type GPUVectorFormat} from '@luma.gl/graph/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {describe, expect, test, vi} from 'vitest';
import {
  createGPUVectorStyleBuffer,
  getGPUVectorLayerBatches,
  getGPUVectorPickingProvenance,
  getGPUVectorStyleBufferBinding,
  resizeGPUVectorStyleBuffer
} from '../src/layers/gpu-vector-layer-utils';

describe('GPUVector deck layers', () => {
  test('grows aligned style storage when more chunks are appended', () => {
    const device = new NullDevice({});
    device.limits.minUniformBufferOffsetAlignment = 256;
    const alignment = device.limits.minUniformBufferOffsetAlignment;
    const byteStride = Math.ceil(48 / alignment) * alignment;
    const initialBuffer = createGPUVectorStyleBuffer(device, 'batch-style', 48, 2);
    expect(initialBuffer.byteLength).toBe(byteStride * 2);
    expect(resizeGPUVectorStyleBuffer(initialBuffer, 48, 2)).toBe(initialBuffer);
    const resizedBuffer = resizeGPUVectorStyleBuffer(initialBuffer, 48, 3);
    expect(initialBuffer.destroyed).toBe(true);
    expect(resizedBuffer.byteLength).toBe(byteStride * 3);
    expect(getGPUVectorStyleBufferBinding(resizedBuffer, 48, 2)).toEqual({
      buffer: resizedBuffer,
      offset: byteStride * 2,
      size: 48
    });
    resizedBuffer.destroy();
    device.destroy();
  });
  test('preserve physical chunks and global picking provenance', () => {
    const positions = makeChunkedVector('positions', 'float32x2', [2, 3]);
    const radii = makeChunkedVector('radii', 'float32', [2, 3]);
    const batches = getGPUVectorLayerBatches(
      'scatterplot',
      {positions, radii},
      {positions: ['float32x2'], radii: ['float32']}
    );
    expect(batches.map(batch => batch.rowCount)).toEqual([2, 3]);
    expect(getGPUVectorPickingProvenance(positions, 3)).toEqual({
      rowIndex: 3,
      batchIndex: 1,
      batchRowIndex: 1
    });
  });

  test('rejects misaligned semantic vector chunks', () => {
    const sourcePositions = makeChunkedVector('source', 'float32x2', [2, 3]);
    const targetPositions = makeChunkedVector('target', 'float32x2', [1, 4]);
    expect(() =>
      getGPUVectorLayerBatches(
        'gpu-lines',
        {sourcePositions, targetPositions},
        {sourcePositions: ['float32x2'], targetPositions: ['float32x2']}
      )
    ).toThrow('chunk 0 row counts must align');
  });

  test('borrows GPUVector buffers without taking ownership', () => {
    const destroy = vi.fn();
    const positions = makeChunkedVector('positions', 'float32x2', [2], destroy);
    getGPUVectorLayerBatches('borrowed', {positions}, {positions: ['float32x2']});

    expect(destroy).not.toHaveBeenCalled();
  });
});

function makeChunkedVector<FormatT extends GPUVectorFormat>(
  name: string,
  format: FormatT,
  chunkLengths: number[],
  destroy = vi.fn()
): GPUVector<FormatT> {
  const components = format.endsWith('x2')
    ? 2
    : format.endsWith('x3')
      ? 3
      : format.endsWith('x4')
        ? 4
        : 1;
  const bytesPerRow = components * Float32Array.BYTES_PER_ELEMENT;
  const data = chunkLengths.map(
    length =>
      new GPUData<FormatT>({
        buffer: {byteLength: length * bytesPerRow, destroy} as unknown as Buffer,
        bufferOwnership: 'borrow',
        format,
        length,
        byteStride: bytesPerRow,
        rowByteLength: bytesPerRow
      })
  );
  return new GPUVector({type: 'data', name, format, data, ownsData: false});
}
