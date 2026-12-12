// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Dataset used to render the captured frame. */
export type AtlasMode = 'taxi' | 'lidar';
/** GPU texture format used for scene readback. */
export type SceneColorFormat = 'rgba8unorm' | 'rgba16float';

/** Image and pixel statistics for a visual smoke test. */
export type SpatialAtlasVisualSmokeFrame = {
  mode: AtlasMode;
  width: number;
  height: number;
  hash: number;
  uniquePixelCount: number;
  foregroundPixelCount: number;
  pngDataUrl: string;
};

/** Remove row padding and summarize the rendered scene as an image and pixel counts. */
export function makeVisualSmokeFrame(
  source: Uint8Array,
  bytesPerRow: number,
  bytesPerPixel: number,
  width: number,
  height: number,
  format: SceneColorFormat,
  mode: AtlasMode
): SpatialAtlasVisualSmokeFrame {
  const sourceView = new DataView(source.buffer, source.byteOffset, source.byteLength);
  const pixels = new Uint8ClampedArray(width * height * 4);
  const pixelCounts = new Map<number, number>();
  let mostCommonPixelCount = 0;
  let hash = 0x811c9dc5;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sourceOffset = y * bytesPerRow + x * bytesPerPixel;
      const targetOffset = (y * width + x) * 4;
      const red = encodeVisualSmokeColor(readSceneChannel(sourceView, sourceOffset, 0, format));
      const green = encodeVisualSmokeColor(readSceneChannel(sourceView, sourceOffset, 1, format));
      const blue = encodeVisualSmokeColor(readSceneChannel(sourceView, sourceOffset, 2, format));
      const alpha = Math.round(
        Math.max(0, Math.min(1, readSceneChannel(sourceView, sourceOffset, 3, format))) * 255
      );
      pixels[targetOffset] = red;
      pixels[targetOffset + 1] = green;
      pixels[targetOffset + 2] = blue;
      pixels[targetOffset + 3] = alpha;
      const pixelKey = (red | (green << 8) | (blue << 16) | (alpha << 24)) >>> 0;
      const pixelCount = (pixelCounts.get(pixelKey) ?? 0) + 1;
      pixelCounts.set(pixelKey, pixelCount);
      mostCommonPixelCount = Math.max(mostCommonPixelCount, pixelCount);
      hash = Math.imul(hash ^ red, 0x01000193);
      hash = Math.imul(hash ^ green, 0x01000193);
      hash = Math.imul(hash ^ blue, 0x01000193);
      hash = Math.imul(hash ^ alpha, 0x01000193);
    }
  }

  const sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = width;
  sourceCanvas.height = height;
  const sourceContext = sourceCanvas.getContext('2d');
  if (!sourceContext) throw new Error('Could not create the visual smoke source canvas');
  sourceContext.putImageData(new ImageData(pixels, width, height), 0, 0);
  const previewWidth = Math.min(720, width);
  const previewHeight = Math.max(1, Math.round((height * previewWidth) / width));
  const previewCanvas = document.createElement('canvas');
  previewCanvas.width = previewWidth;
  previewCanvas.height = previewHeight;
  const previewContext = previewCanvas.getContext('2d');
  if (!previewContext) throw new Error('Could not create the visual smoke preview canvas');
  previewContext.drawImage(sourceCanvas, 0, 0, previewWidth, previewHeight);

  return {
    mode,
    width,
    height,
    hash: hash >>> 0,
    uniquePixelCount: pixelCounts.size,
    foregroundPixelCount: width * height - mostCommonPixelCount,
    pngDataUrl: previewCanvas.toDataURL('image/png')
  };
}

/** Read one normalized or half-precision channel from the scene texture. */
function readSceneChannel(
  source: DataView,
  pixelOffset: number,
  channel: number,
  format: SceneColorFormat
): number {
  if (format === 'rgba8unorm') return source.getUint8(pixelOffset + channel) / 255;
  return decodeFloat16(source.getUint16(pixelOffset + channel * 2, true));
}

/** Decode a half-precision channel into a JavaScript number. */
function decodeFloat16(bits: number): number {
  const sign = bits & 0x8000 ? -1 : 1;
  const exponent = (bits >>> 10) & 0x1f;
  const fraction = bits & 0x03ff;
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024);
  if (exponent === 0x1f) return fraction ? Number.NaN : sign * Number.POSITIVE_INFINITY;
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
}

/** Convert a scene channel to an eight-bit image component. */
function encodeVisualSmokeColor(value: number): number {
  const linear = Number.isFinite(value) ? Math.max(0, value) : 0;
  const toneMapped = linear / (1 + linear);
  return Math.round(Math.max(0, Math.min(1, toneMapped ** (1 / 2.2))) * 255);
}
