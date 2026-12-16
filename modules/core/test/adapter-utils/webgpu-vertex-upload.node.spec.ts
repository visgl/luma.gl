// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  getWebGPUVertexUploadLayout,
  prepareWebGPUVertexUpload
} from '@luma.gl/core/webgpu/vertex-upload';
import {expect, it} from 'vitest';

it('widens normalized RGB rows from a strided source view and sets alpha to one', () => {
  const input = new Uint8Array([99, 55, 12, 34, 56, 88, 78, 90, 123, 99]).subarray(1, 9);
  const source = {format: 'unorm8x3-webgl', byteStride: 4, byteOffset: 1} as const;
  const layout = {format: 'unorm8x4', byteStride: 4, byteOffset: 0};
  expect(getWebGPUVertexUploadLayout(source)).toEqual({layout, requiresRepack: true});
  const result = prepareWebGPUVertexUpload(input, source);
  expect(result.layout).toEqual(layout);
  expect(result.vertexCount).toBe(2);
  expect([...result.data]).toEqual([12, 34, 56, 255, 78, 90, 123, 255]);
  expect([...input]).toEqual([55, 12, 34, 56, 88, 78, 90, 123]);
});

it('uses signed normalized maximum or integer one for the widened W component', () => {
  const input = new Int16Array([-10, 20, 30]);
  const normalized = prepareWebGPUVertexUpload(input, {
    format: 'snorm16x3-webgl',
    byteStride: 6,
    byteOffset: 0
  });
  const integer = prepareWebGPUVertexUpload(input, {
    format: 'sint16x3-webgl',
    byteStride: 6,
    byteOffset: 0
  });
  expect(normalized.layout).toEqual({format: 'snorm16x4', byteStride: 8, byteOffset: 0});
  expect([...new Int16Array(normalized.data.buffer)]).toEqual([-10, 20, 30, 32767]);
  expect(integer.layout.format).toBe('sint16x4');
  expect([...new Int16Array(integer.data.buffer)]).toEqual([-10, 20, 30, 1]);
});

it('pads small scalars to portable x2 formats and supports partial source views', () => {
  const source = {format: 'uint8', byteStride: 1, byteOffset: 0} as const;
  const input = new Uint8Array([1, 2, 3, 4]).subarray(1);
  const result = prepareWebGPUVertexUpload(input, source, 2);
  expect(result.layout).toEqual({format: 'uint8x2', byteStride: 4, byteOffset: 0});
  expect([...result.data]).toEqual([2, 0, 0, 0, 3, 0, 0, 0]);
  expect(() => prepareWebGPUVertexUpload(input, source, 4)).toThrow('available complete rows');
});

it('repacks an unaligned offset without changing the format', () => {
  const result = prepareWebGPUVertexUpload(new Uint8Array([0, 1, 2, 0, 0, 3, 4]), {
    format: 'uint8x2',
    byteStride: 4,
    byteOffset: 1
  });
  expect(result.layout).toEqual({format: 'uint8x2', byteStride: 4, byteOffset: 0});
  expect([...result.data]).toEqual([1, 2, 0, 0, 3, 4, 0, 0]);
});

it('reuses aligned storage and pads a missing final row tail without changing the layout', () => {
  const source = {format: 'unorm8x2', byteStride: 4, byteOffset: 0} as const;
  const input = new Uint8Array([1, 2, 0, 0, 3, 4, 0, 0]);
  const aligned = prepareWebGPUVertexUpload(input, source);
  expect(aligned.data.buffer).toBe(input.buffer);
  expect(aligned.layout).toBe(source);
  expect(getWebGPUVertexUploadLayout(source).requiresRepack).toBe(false);
  const truncated = prepareWebGPUVertexUpload(input.subarray(0, 6), source);
  expect(truncated.layout).toBe(source);
  expect(truncated.data.buffer).not.toBe(input.buffer);
  expect([...truncated.data]).toEqual([...input]);
  expect(prepareWebGPUVertexUpload(input, source, 0).data.byteLength).toBe(0);
});

it('preserves signed and unsigned packed layouts', () => {
  const signed = {format: 'snorm10-10-10-2', byteStride: 4, byteOffset: 0} as const;
  const unsigned = {...signed, format: 'unorm10-10-10-2'} as const;
  const input = new Uint32Array([0x12345678]);
  expect(getWebGPUVertexUploadLayout(unsigned)).toEqual({layout: unsigned, requiresRepack: false});
  expect(getWebGPUVertexUploadLayout(signed)).toEqual({layout: signed, requiresRepack: false});
  expect(prepareWebGPUVertexUpload(input, unsigned).data.buffer).toBe(input.buffer);
  expect(prepareWebGPUVertexUpload(input, signed).data.buffer).toBe(input.buffer);
});

it('realigns signed packed rows without changing their bits', () => {
  const source = {format: 'snorm10-10-10-2', byteStride: 5, byteOffset: 1} as const;
  const input = Uint8Array.of(0, 255, 1, 192, 128, 0, 32, 255, 0, 255);
  const upload = prepareWebGPUVertexUpload(input, source);
  expect(upload.layout).toEqual({...source, byteStride: 4, byteOffset: 0});
  expect([...upload.data]).toEqual([255, 1, 192, 128, 32, 255, 0, 255]);
});
