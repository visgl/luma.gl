// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import type {TextureFormat} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {
  destroyMipmapResourcesWebGPU,
  getMipmapPath2D
} from '../../../../src/webgpu/adapter/helpers/generate-mipmaps-webgpu';
import type {WebGPUDevice} from '../../../../src/webgpu/adapter/webgpu-device';

type CompareFormat = 'rgba8unorm' | 'rgba16float';

const RENDER_USAGE = Texture.SAMPLE | Texture.RENDER | Texture.COPY_DST | Texture.COPY_SRC;
// No RENDER usage: if the compute path is not selected, the render path cannot write the levels.
const COMPUTE_USAGE = Texture.SAMPLE | Texture.STORAGE | Texture.COPY_DST | Texture.COPY_SRC;
/**
 * Largest accepted difference between the two paths. The render path rounds each level to the
 * texture format before it makes the next level. The compute path makes up to four levels from
 * one source level without that rounding. Thus the paths can differ by a few 8-bit steps at the
 * deeper levels (2/255 on the CI software GPU). A read of a wrong texel gives a much larger
 * difference at the first levels of random data.
 */
const MAXIMUM_DIFFERENCE = 3 / 255;

it('generateMipmapsWebGPU selects the 2D compute path only for supported textures', async context => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    context.skip();
    return;
  }

  const getPath = (
    format: TextureFormat,
    width: number,
    height: number,
    usage: number,
    dimension = '2d'
  ) => getMipmapPath2D(device, {format, width, height, dimension, props: {usage}} as Texture);

  expect(getPath('rgba8unorm', 64, 64, COMPUTE_USAGE), 'power-of-two storage texture').toBe(
    'compute'
  );
  expect(getPath('rgba8unorm', 128, 32, COMPUTE_USAGE), 'non-square power of two').toBe('compute');
  expect(getPath('rgba16float', 64, 64, COMPUTE_USAGE), 'half float').toBe('compute');
  expect(getPath('rgba8unorm', 64, 64, RENDER_USAGE), 'no storage usage').toBe('render');
  expect(getPath('rgba8unorm', 48, 48, COMPUTE_USAGE), 'not a power of two').toBe('render');
  expect(getPath('rgba8unorm', 64, 5, COMPUTE_USAGE), 'odd height').toBe('render');
  expect(getPath('rgba8unorm-srgb', 64, 64, COMPUTE_USAGE), 'sRGB cannot store').toBe('render');
  expect(getPath('bgra8unorm', 64, 64, COMPUTE_USAGE), 'bgra8unorm').toBe('render');
  expect(getPath('rgba8uint', 64, 64, COMPUTE_USAGE), 'integer formats do not filter').toBe(
    'render'
  );
  expect(getPath('rgba8unorm', 64, 64, COMPUTE_USAGE, '2d-array'), '2d-array').toBe('render');
});

it('generateMipmapsWebGPU compute path matches the render path within 3/255', async context => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    context.skip();
    return;
  }

  const cases: Array<{format: CompareFormat; width: number; height: number}> = [
    {format: 'rgba8unorm', width: 4, height: 4},
    {format: 'rgba8unorm', width: 128, height: 32},
    {format: 'rgba8unorm', width: 1024, height: 1024},
    {format: 'rgba16float', width: 256, height: 256},
    {format: 'rgba16float', width: 32, height: 512}
  ];

  for (const {format, width, height} of cases) {
    const data = createRandomTextureData(format, width, height);
    const renderTexture = createTestTexture(device, format, width, height, RENDER_USAGE, data);
    const computeTexture = createTestTexture(device, format, width, height, COMPUTE_USAGE, data);
    const label = `${format} ${width}x${height}`;
    try {
      expect(getMipmapPath2D(device, renderTexture), `${label} render path`).toBe('render');
      expect(getMipmapPath2D(device, computeTexture), `${label} compute path`).toBe('compute');

      device.generateMipmapsWebGPU(renderTexture);
      device.generateMipmapsWebGPU(computeTexture);

      for (let mipLevel = 1; mipLevel < renderTexture.mipLevels; ++mipLevel) {
        const renderLevel = await readMipLevel(renderTexture, mipLevel);
        const computeLevel = await readMipLevel(computeTexture, mipLevel);
        expect(
          getMaximumDifference(renderLevel, computeLevel),
          `${label} mip level ${mipLevel}`
        ).toBeLessThanOrEqual(MAXIMUM_DIFFERENCE + 1e-6);
      }
    } finally {
      renderTexture.destroy();
      computeTexture.destroy();
    }
  }
});

it('generateMipmapsWebGPU keeps the render path for sizes that are not a power of two', async context => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    context.skip();
    return;
  }

  for (const [width, height] of [
    [6, 5],
    [100, 60]
  ]) {
    const data = createRandomTextureData('rgba8unorm', width, height);
    const referenceTexture = createTestTexture(
      device,
      'rgba8unorm',
      width,
      height,
      RENDER_USAGE,
      data
    );
    const storageTexture = createTestTexture(
      device,
      'rgba8unorm',
      width,
      height,
      RENDER_USAGE | Texture.STORAGE,
      data
    );
    const label = `rgba8unorm ${width}x${height}`;
    try {
      expect(getMipmapPath2D(device, storageTexture), `${label} falls back`).toBe('render');

      device.generateMipmapsWebGPU(referenceTexture);
      device.generateMipmapsWebGPU(storageTexture);

      for (let mipLevel = 1; mipLevel < referenceTexture.mipLevels; ++mipLevel) {
        expect(
          getMaximumDifference(
            await readMipLevel(referenceTexture, mipLevel),
            await readMipLevel(storageTexture, mipLevel)
          ),
          `${label} mip level ${mipLevel}`
        ).toBe(0);
      }
    } finally {
      referenceTexture.destroy();
      storageTexture.destroy();
    }
  }
});

it('WebGPUDevice#destroy destroys the cached mipmap resources', async context => {
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    context.skip();
    return;
  }
  let device: WebGPUDevice;
  try {
    device = await webgpuAdapter.create({createCanvasContext: {width: 1, height: 1}});
  } catch {
    context.skip();
    return;
  }
  const getResourceCount = () =>
    device.statsManager.getStats('Resource Counts').get('Resources Active').count;

  const data = createRandomTextureData('rgba8unorm', 64, 64);
  const renderTexture = createTestTexture(device, 'rgba8unorm', 64, 64, RENDER_USAGE, data);
  const computeTexture = createTestTexture(device, 'rgba8unorm', 64, 64, COMPUTE_USAGE, data);
  const countBeforeMipmaps = getResourceCount();
  device.generateMipmapsWebGPU(renderTexture);
  device.generateMipmapsWebGPU(computeTexture);
  // Render path: pipeline, 2 shaders, sampler, layer buffer. Compute path: pipeline, shader.
  expect(getResourceCount() - countBeforeMipmaps, 'cached resources').toBeGreaterThanOrEqual(7);
  renderTexture.destroy();
  computeTexture.destroy();
  const countBeforeDestroy = getResourceCount();

  device.destroy();
  const countAfterDestroy = getResourceCount();
  expect(countBeforeDestroy - countAfterDestroy, 'destroyed resources').toBeGreaterThanOrEqual(7);
  destroyMipmapResourcesWebGPU(device);
  expect(getResourceCount(), 'the device left no cached resource').toBe(countAfterDestroy);
});

function createTestTexture(
  device: WebGPUDevice,
  format: CompareFormat,
  width: number,
  height: number,
  usage: number,
  data: Uint8Array | Uint16Array
): Texture {
  const texture = device.createTexture({
    format,
    width,
    height,
    mipLevels: device.getMipLevelCount(width, height),
    usage
  });
  texture.writeData(data, {width, height});
  return texture;
}

/**
 * Random texels. Half floats are made from bits: values in [2^-14, 1).
 * Only the high bits of the generator are used. Its low bits repeat after a short period, which
 * would give equal rows.
 */
function createRandomTextureData(
  format: CompareFormat,
  width: number,
  height: number
): Uint8Array | Uint16Array {
  let seed = width * 7919 + height;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed;
  };
  const texelCount = width * height * 4;
  if (format === 'rgba8unorm') {
    return Uint8Array.from({length: texelCount}, () => random() >>> 24);
  }
  return Uint16Array.from({length: texelCount}, () => {
    const exponent = 1 + ((random() >>> 16) % 14);
    const mantissa = random() >>> 22;
    return (exponent << 10) | mantissa;
  });
}

/** Reads one mip level as normalized floats without row padding. */
async function readMipLevel(texture: Texture, mipLevel: number): Promise<Float32Array> {
  const width = Math.max(1, texture.width >> mipLevel);
  const height = Math.max(1, texture.height >> mipLevel);
  const layout = texture.computeMemoryLayout({mipLevel, width, height});
  const readBuffer = texture.device.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({mipLevel, width, height}, readBuffer);
    const bytes = new Uint8Array(await readBuffer.readAsync(0, layout.byteLength));
    const values = new Float32Array(width * height * 4);
    for (let row = 0; row < height; ++row) {
      for (let column = 0; column < width * 4; ++column) {
        const index = row * width * 4 + column;
        if (texture.format === 'rgba8unorm') {
          values[index] = bytes[row * layout.bytesPerRow + column] / 255;
        } else {
          const byteOffset = row * layout.bytesPerRow + column * 2;
          values[index] = decodeHalfFloat(bytes[byteOffset] | (bytes[byteOffset + 1] << 8));
        }
      }
    }
    return values;
  } finally {
    readBuffer.destroy();
  }
}

function decodeHalfFloat(bits: number): number {
  const exponent = (bits >> 10) & 0x1f;
  const mantissa = bits & 0x3ff;
  const sign = bits & 0x8000 ? -1 : 1;
  if (exponent === 0) {
    return sign * 2 ** -14 * (mantissa / 1024);
  }
  return sign * 2 ** (exponent - 15) * (1 + mantissa / 1024);
}

function getMaximumDifference(left: Float32Array, right: Float32Array): number {
  let maximumDifference = 0;
  for (let index = 0; index < left.length; ++index) {
    maximumDifference = Math.max(maximumDifference, Math.abs(left[index] - right[index]));
  }
  return maximumDifference;
}
