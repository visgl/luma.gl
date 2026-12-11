// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {atmosphere} from '@luma.gl/shaders';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {makeShaderModuleRenderer} from './render-shader-module';

/** Surface color passed to `atmosphere_getColor` by both fragment shaders. */
const SURFACE = [0.35, 0.4, 0.25, 0.5];
/** Expected color 15 km toward the sun at exposure 1, so that neither shader language drifts. */
const TOWARD_SUN_15_KM = [0.7506, 0.7511, 0.6768];
/** Transmittance of the 15 km path, which is what a white surface returns with no sunlight. */
const TRANSMITTANCE_15_KM = [0.7182, 0.6425, 0.4839];
/** Transmittance of the 30 km path. */
const TRANSMITTANCE_30_KM = [0.5196, 0.416, 0.2363];

for (const backend of ['webgpu', 'webgl'] as const) {
  test(`aerial perspective stays in display range on ${backend}`, async context => {
    const device = await getTestDevice(backend);
    if (!device || !device.isTextureFormatRenderable('rgba32float')) return context.skip();
    const renderer = makeShaderModuleRenderer(device, [atmosphere], WGSL, GLSL);
    try {
      // Sun 30 degrees up in the north, with the default haze 1 and sunIntensity 20.
      renderer.model.shaderInputs.setProps({atmosphere: {sunDirection: [0, Math.sqrt(0.75), 0.5]}});
      // Pixels: 15 km and 30 km toward the sun, 15 km away from it, 1 m toward it, the sky toward
      // the sun, and a white surface 15 km toward the sun.
      for (const exposure of [3, 1]) {
        renderer.model.shaderInputs.setProps({atmosphere: {exposure}});
        const pixels = await renderer.read();
        const sky = pixels.slice(16, 19);
        for (const offset of [0, 4, 8]) {
          for (let channel = 0; channel < 3; channel++) {
            expect(pixels[offset + channel]).toBeGreaterThan(0);
            expect(pixels[offset + channel]).toBeLessThan(1);
          }
          expect(pixels[offset + 3]).toBeCloseTo(SURFACE[3], 6);
        }
        for (let channel = 0; channel < 3; channel++) {
          // A surface darker than the sky gets closer to the sky with distance and does not pass it.
          expect(pixels[channel]).toBeGreaterThan(SURFACE[channel]);
          expect(pixels[4 + channel]).toBeGreaterThan(pixels[channel]);
          expect(sky[channel]).toBeGreaterThanOrEqual(pixels[4 + channel]);
          expect(pixels[channel]).toBeGreaterThan(pixels[8 + channel]);
          expect(pixels[20 + channel]).toBeGreaterThan(pixels[channel]);
          expect(pixels[20 + channel]).toBeLessThanOrEqual(1);
        }
        expect(pixels[23]).toBeCloseTo(SURFACE[3], 6);
        if (exposure === 1) {
          for (let channel = 0; channel < 3; channel++) {
            expect(pixels[channel]).toBeCloseTo(TOWARD_SUN_15_KM[channel], 2);
          }
        }
        // Near geometry keeps its color.
        for (let channel = 0; channel < 4; channel++) {
          expect(pixels[12 + channel]).toBeCloseTo(SURFACE[channel], 3);
        }
      }

      // With no sunlight there is no scattered light, so the result is color * transmittance at
      // either exposure.
      for (const exposure of [3, 1]) {
        renderer.model.shaderInputs.setProps({atmosphere: {sunIntensity: 0, exposure}});
        const unlit = await renderer.read();
        for (let channel = 0; channel < 3; channel++) {
          expect(unlit[20 + channel]).toBeCloseTo(TRANSMITTANCE_15_KM[channel], 3);
          expect(unlit[channel]).toBeCloseTo(SURFACE[channel] * TRANSMITTANCE_15_KM[channel], 3);
          expect(unlit[4 + channel]).toBeCloseTo(
            SURFACE[channel] * TRANSMITTANCE_30_KM[channel],
            3
          );
          // The direction to the sun does not matter without sunlight.
          expect(unlit[8 + channel]).toBeCloseTo(unlit[channel], 6);
          expect(unlit[12 + channel]).toBeCloseTo(SURFACE[channel], 3);
          expect(unlit[16 + channel]).toBe(0);
        }
        for (const offset of [0, 4, 8, 12, 20]) {
          expect(unlit[offset + 3]).toBeCloseTo(SURFACE[3], 6);
        }
      }

      renderer.model.shaderInputs.setProps({atmosphere: {enabled: 0}});
      const disabled = await renderer.read();
      for (const offset of [0, 4, 8, 12]) {
        for (let channel = 0; channel < 4; channel++) {
          expect(disabled[offset + channel]).toBeCloseTo(SURFACE[channel], 6);
        }
      }
      for (let channel = 0; channel < 3; channel++) {
        expect(disabled[20 + channel]).toBe(1);
      }
    } finally {
      renderer.destroy();
    }
  });
}
/** WGSL fragment shader with one case per pixel. It repeats `SURFACE`. */
const WGSL = `@fragment fn fragmentMain(@builtin(position) fragment: vec4f) -> @location(0) vec4f {
  let camera = vec3f(0.0, 0.0, 285.0);
  let color = vec4f(0.35, 0.4, 0.25, 0.5);
  let north = vec3f(0.0, 1.0, 0.0);
  if (fragment.x > 5.0) { return atmosphere_getColor(vec4f(1.0, 1.0, 1.0, 0.5), camera + north * 15000.0, camera); }
  if (fragment.x > 4.0) { return vec4f(atmosphere_getSkyColor(camera, north), 1.0); }
  if (fragment.x > 3.0) { return atmosphere_getColor(color, camera + north * 1.0, camera); }
  if (fragment.x > 2.0) { return atmosphere_getColor(color, camera - north * 15000.0, camera); }
  if (fragment.x > 1.0) { return atmosphere_getColor(color, camera + north * 30000.0, camera); }
  return atmosphere_getColor(color, camera + north * 15000.0, camera);
}`;
/** GLSL fragment shader with the same cases as `WGSL`. */
const GLSL = `void main() {
  vec3 camera = vec3(0.0, 0.0, 285.0);
  vec4 color = vec4(0.35, 0.4, 0.25, 0.5);
  vec3 north = vec3(0.0, 1.0, 0.0);
  if (gl_FragCoord.x > 5.0) fragmentColor = atmosphere_getColor(vec4(1.0, 1.0, 1.0, 0.5), camera + north * 15000.0, camera);
  else if (gl_FragCoord.x > 4.0) fragmentColor = vec4(atmosphere_getSkyColor(camera, north), 1.0);
  else if (gl_FragCoord.x > 3.0) fragmentColor = atmosphere_getColor(color, camera + north * 1.0, camera);
  else if (gl_FragCoord.x > 2.0) fragmentColor = atmosphere_getColor(color, camera - north * 15000.0, camera);
  else if (gl_FragCoord.x > 1.0) fragmentColor = atmosphere_getColor(color, camera + north * 30000.0, camera);
  else fragmentColor = atmosphere_getColor(color, camera + north * 15000.0, camera);
}`;
