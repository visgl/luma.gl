// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {dataTypeDecoder, vertexFormatDecoder, type VertexFormat} from '../../shadertypes/index';

/** Physical layout of one attribute within a CPU source or GPU upload. */
export type VertexUploadLayout = {
  /** Format of the stored components, including normalization. */
  format: VertexFormat;
  /** Distance in bytes between successive attribute rows. */
  byteStride: number;
  /** Byte offset to the first attribute row, relative to the supplied view. */
  byteOffset: number;
};

/** Planned WebGPU layout for an attribute, independent of any source bytes. */
export type WebGPUVertexUploadLayout = {
  /** Format, stride, and offset to use for the upload. */
  layout: VertexUploadLayout;
  /** Whether rows must be copied into a dedicated attribute buffer. */
  requiresRepack: boolean;
};

/** CPU upload bytes and the matching WebGPU vertex layout. */
export type WebGPUVertexUpload = {
  /** Upload payload with a byte length divisible by four. May be a view of the source storage. */
  data: Uint8Array;
  /** Layout to use when binding the returned bytes. */
  layout: VertexUploadLayout;
  /** Number of complete source rows included in the upload. */
  vertexCount: number;
};

/** Determines the portable WebGPU layout without reading or allocating upload bytes. */
export function getWebGPUVertexUploadLayout(source: VertexUploadLayout): WebGPUVertexUploadLayout {
  const {format, byteStride, byteOffset} = source;
  if (format === 'snorm10-10-10-2') {
    throw new Error('snorm10-10-10-2 is not a portable WebGPU vertex format');
  }
  const info = vertexFormatDecoder.getVertexFormatInfo(format);
  if (
    !Number.isSafeInteger(byteStride) ||
    byteStride < info.byteLength ||
    !Number.isSafeInteger(byteOffset) ||
    byteOffset < 0
  ) {
    throw new Error('Invalid vertex upload stride or offset');
  }

  const type = dataTypeDecoder.getDataTypeInfo(info.type);
  // Use x2 for small scalars on adapters without native small scalar vertex formats.
  const uploadFormat = info.webglOnly
    ? vertexFormatDecoder.makeVertexFormat(type.signedType, 4, type.normalized)
    : info.components === 1 && type.byteLength < 4
      ? vertexFormatDecoder.makeVertexFormat(type.signedType, 2, type.normalized)
      : format;

  const requiresRepack =
    uploadFormat !== format ||
    byteStride % 4 !== 0 ||
    byteOffset % Math.min(info.byteLength, 4) !== 0 ||
    byteOffset + info.byteLength > byteStride;
  if (!requiresRepack) return {layout: source, requiresRepack};

  return {
    requiresRepack,
    layout: {
      format: uploadFormat,
      byteStride: alignToFour(vertexFormatDecoder.getVertexFormatInfo(uploadFormat).byteLength),
      byteOffset: 0
    }
  };
}

/**
 * Prepares a single CPU vertex attribute for WebGPU. Offsets are relative to the input view.
 * Repacking preserves stored components, fills a widened XYZ row's W with one in the
 * source encoding, and zero-fills other added bytes. The optional count caps the upload
 * to complete rows. The source is never modified.
 */
export function prepareWebGPUVertexUpload(
  data: ArrayBufferView,
  source: VertexUploadLayout,
  vertexCount?: number
): WebGPUVertexUpload {
  const {layout, requiresRepack} = getWebGPUVertexUploadLayout(source);
  const info = vertexFormatDecoder.getVertexFormatInfo(source.format);
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const available = Math.max(
    0,
    1 + Math.floor((bytes.byteLength - source.byteOffset - info.byteLength) / source.byteStride)
  );
  const count = vertexCount ?? available;
  if (!Number.isSafeInteger(count) || count < 0 || count > available) {
    throw new Error('Vertex upload count exceeds the available complete rows');
  }
  if (!count) return {data: bytes.subarray(0, 0), layout, vertexCount: 0};

  if (!requiresRepack) {
    const byteLength = alignToFour(
      source.byteOffset + (count - 1) * source.byteStride + info.byteLength
    );
    if (byteLength <= bytes.byteLength) {
      return {data: bytes.subarray(0, byteLength), layout, vertexCount: count};
    }
    const padded = new Uint8Array(byteLength);
    padded.set(bytes);
    return {data: padded, layout, vertexCount: count};
  }

  const packed = new Uint8Array(count * layout.byteStride);
  const outputView = new DataView(packed.buffer);
  const type = dataTypeDecoder.getDataTypeInfo(info.type);
  const missingW = type.normalized ? 2 ** (type.byteLength * 8 - Number(type.signed)) - 1 : 1;
  for (let row = 0; row < count; row++) {
    const sourceOffset = source.byteOffset + row * source.byteStride;
    const destinationOffset = row * layout.byteStride;
    for (let byte = 0; byte < info.byteLength; byte++) {
      packed[destinationOffset + byte] = bytes[sourceOffset + byte];
    }
    if (info.webglOnly) {
      const alphaOffset = destinationOffset + info.byteLength;
      if (type.byteLength === 1) {
        outputView.setUint8(alphaOffset, missingW);
      } else {
        outputView.setUint16(alphaOffset, missingW, true);
      }
    }
  }
  return {data: packed, layout, vertexCount: count};
}

/** Rounds an upload byte count up to WebGPU's four-byte alignment. */
function alignToFour(byteLength: number): number {
  return Math.ceil(byteLength / 4) * 4;
}
