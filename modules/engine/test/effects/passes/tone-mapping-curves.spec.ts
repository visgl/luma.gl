// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {EffectRenderer} from '@luma.gl/engine/api';
import {TONE_MAPPING_CURVE, toneMappingEffect} from '@luma.gl/engine/effects';
import {fromHalfFloat, toHalfFloat} from '@luma.gl/shaders/modules';

type Color = [number, number, number];

// CPU references with the same constants as the shaders.
function toneMapAces(color: Color): Color {
  return color.map(value =>
    Math.min(
      Math.max((value * (2.51 * value + 0.03)) / (value * (2.43 * value + 0.59) + 0.14), 0),
      1
    )
  ) as Color;
}

function multiplyMatrix(columns: [Color, Color, Color], color: Color): Color {
  return [0, 1, 2].map(
    row => columns[0][row] * color[0] + columns[1][row] * color[1] + columns[2][row] * color[2]
  ) as Color;
}

function toneMapAgx(color: Color): Color {
  const srgbToRec2020: [Color, Color, Color] = [
    [0.6274, 0.0691, 0.0164],
    [0.3293, 0.9195, 0.088],
    [0.0433, 0.0113, 0.8956]
  ];
  const rec2020ToSrgb: [Color, Color, Color] = [
    [1.6605, -0.1246, -0.0182],
    [-0.5876, 1.1329, -0.1006],
    [-0.0728, -0.0083, 1.1187]
  ];
  const inset: [Color, Color, Color] = [
    [0.856627153315983, 0.137318972929847, 0.11189821299995],
    [0.0951212405381588, 0.761241990602591, 0.0767994186031903],
    [0.0482516061458583, 0.101439036467562, 0.811302368396859]
  ];
  const outset: [Color, Color, Color] = [
    [1.1271005818144368, -0.1413297634984383, -0.14132976349843826],
    [-0.11060664309660323, 1.157823702216272, -0.11060664309660294],
    [-0.016493938717834573, -0.016493938717834257, 1.2519364065950405]
  ];
  const minimumEv = -12.47393;
  const maximumEv = 4.026069;
  let mapped = multiplyMatrix(inset, multiplyMatrix(srgbToRec2020, color));
  mapped = mapped.map(value => {
    const x = Math.min(
      Math.max((Math.log2(Math.max(value, 1e-10)) - minimumEv) / (maximumEv - minimumEv), 0),
      1
    );
    const x2 = x * x;
    const x4 = x2 * x2;
    return (
      15.5 * x4 * x2 -
      40.14 * x4 * x +
      31.96 * x4 -
      6.868 * x2 * x +
      0.4298 * x2 +
      0.1191 * x -
      0.00232
    );
  }) as Color;
  mapped = multiplyMatrix(outset, mapped).map(value => Math.max(value, 0) ** 2.2) as Color;
  return multiplyMatrix(rec2020ToSrgb, mapped).map(value =>
    Math.min(Math.max(value, 0), 1)
  ) as Color;
}

function toneMapKhronosPbrNeutral(color: Color): Color {
  const startCompression = 0.76;
  const darkestChannel = Math.min(...color);
  const offset =
    darkestChannel < 0.08 ? darkestChannel - 6.25 * darkestChannel * darkestChannel : 0.04;
  const shifted = color.map(value => value - offset) as Color;
  const peak = Math.max(...shifted);
  if (peak < startCompression) {
    return shifted;
  }
  const compressionRange = 1 - startCompression;
  const compressedPeak =
    1 - (compressionRange * compressionRange) / (peak + compressionRange - startCompression);
  const desaturation = 1 - 1 / (0.15 * (peak - compressedPeak) + 1);
  return shifted.map(
    value => value * (compressedPeak / peak) * (1 - desaturation) + compressedPeak * desaturation
  ) as Color;
}

const INPUT_COLORS: Color[] = [
  [3, 1, 0.25],
  [0.5, 0.25, 0.125]
];

const CURVES = [
  {name: 'default (ACES)', curve: undefined, reference: toneMapAces},
  {name: 'ACES', curve: TONE_MAPPING_CURVE.ACES, reference: toneMapAces},
  {name: 'AgX', curve: TONE_MAPPING_CURVE.AGX, reference: toneMapAgx},
  {
    name: 'Khronos PBR Neutral',
    curve: TONE_MAPPING_CURVE.KHRONOS_PBR_NEUTRAL,
    reference: toneMapKhronosPbrNeutral
  }
] as const;

it.each([
  {backend: 'WebGL', getDevice: getWebGLTestDevice},
  {backend: 'WebGPU', getDevice: getWebGPUTestDevice}
])('toneMapping curves match CPU references on $backend', async ({getDevice}, context) => {
  const device = await getDevice();
  if (!device || !device.getTextureFormatCapabilities('rgba16float').render) {
    return context.skip();
  }

  const canvas = device.getCanvasContext();
  const originalSize = canvas.getDrawingBufferSize();
  // A half-float chain keeps scene values above one until the tone-mapping pass.
  const renderer = new EffectRenderer(device, {
    effects: [toneMappingEffect],
    colorFormat: 'rgba16float'
  });
  try {
    canvas.setDrawingBufferSize(1, 1);
    renderer.resize([1, 1]);
    for (const inputColor of INPUT_COLORS) {
      const sourceTexture = device.createTexture({
        width: 1,
        height: 1,
        format: 'rgba16float',
        data: new Uint16Array([...inputColor, 0.5].map(toHalfFloat))
      });
      try {
        for (const {name, curve, reference} of CURVES) {
          const result = renderer.renderToTexture({
            sourceTexture,
            uniforms: {toneMapping: curve === undefined ? {} : {curve}}
          });
          if (!result) throw new Error('Expected an effect output texture');
          const readback = device.createBuffer({
            byteLength: result.computeMemoryLayout().byteLength,
            usage: Buffer.COPY_DST | Buffer.MAP_READ
          });
          try {
            device.submit();
            result.readBuffer({width: 1, height: 1}, readback);
            const bytes = await readback.readAsync();
            const pixel = Array.from(
              new Uint16Array(bytes.buffer, bytes.byteOffset, 4),
              fromHalfFloat
            );
            const expected = reference(inputColor);
            for (let channel = 0; channel < 3; channel++) {
              expect(
                Math.abs(pixel[channel] - expected[channel]),
                `${name} channel ${channel} for input ${inputColor.join(', ')}`
              ).toBeLessThanOrEqual(0.004);
            }
            expect(pixel[3], `${name} preserves alpha`).toBe(0.5);
          } finally {
            readback.destroy();
          }
        }
      } finally {
        sourceTexture.destroy();
      }
    }
  } finally {
    renderer.destroy();
    canvas.setDrawingBufferSize(...originalSize);
  }
});
