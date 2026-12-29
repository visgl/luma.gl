// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {EffectRenderer} from '@luma.gl/engine/api';
import {hdrAutoExposure} from '@luma.gl/engine/effects';
import {fromHalfFloat, toHalfFloat} from '@luma.gl/shaders/modules';

/** Default `keyValue` of `hdrAutoExposureAdapt`. */
const KEY_VALUE = 0.48;
/** Frames at 60 Hz. With the default speeds, the analytic gap after 600 frames is below 1e-6. */
const FRAME_COUNT = 600;
/** Largest accepted relative error of the adapted exposure (about 0.004 EV). */
const RELATIVE_TOLERANCE = 0.003;

/** Uniform gray scenes. The target exposure is `KEY_VALUE / luminance`. */
const SCENES = [
  {name: 'brightens toward the target', luminance: 0.25, targetExposure: KEY_VALUE / 0.25},
  {name: 'darkens toward the target', luminance: 1, targetExposure: KEY_VALUE}
] as const;

it.each(SCENES)('hdrAutoExposure $name without a dead band', async ({
  luminance,
  targetExposure
}, context) => {
  // The `core` device has no optional features, so a filtered read of r32float would fail here.
  const device = await getWebGPUTestDevice('core');
  if (!device) return context.skip();

  const size = 16;
  const canvas = device.getCanvasContext();
  const originalSize = canvas.getDrawingBufferSize();
  const halfLuminance = toHalfFloat(luminance);
  const sourceTexture = device.createTexture({
    width: size,
    height: size,
    format: 'rgba16float',
    data: new Uint16Array(size * size * 4).fill(halfLuminance)
  });
  const renderer = new EffectRenderer(device, {
    effects: [{effect: hdrAutoExposure, options: {initialExposure: 1}}],
    colorFormat: 'rgba16float'
  });
  try {
    canvas.setDrawingBufferSize(size, size);
    renderer.resize([size, size]);
    let result = null;
    for (let frame = 0; frame < FRAME_COUNT; frame++) {
      result = renderer.renderToTexture({
        sourceTexture,
        uniforms: {hdrAutoExposureAdapt: {deltaTime: 1 / 60}}
      });
      device.submit();
    }
    if (!result) throw new Error('Expected an effect output texture');

    const readback = device.createBuffer({
      byteLength: result.computeMemoryLayout({width: 1, height: 1}).byteLength,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    try {
      result.readBuffer({width: 1, height: 1}, readback);
      const bytes = await readback.readAsync();
      const outputLuminance = fromHalfFloat(new Uint16Array(bytes.buffer, bytes.byteOffset, 1)[0]);
      const exposure = outputLuminance / fromHalfFloat(halfLuminance);
      expect(
        Math.abs(exposure / targetExposure - 1),
        `adapted exposure ${exposure} reaches the target ${targetExposure}`
      ).toBeLessThanOrEqual(RELATIVE_TOLERANCE);
    } finally {
      readback.destroy();
    }
  } finally {
    renderer.destroy();
    sourceTexture.destroy();
    canvas.setDrawingBufferSize(...originalSize);
  }
});
