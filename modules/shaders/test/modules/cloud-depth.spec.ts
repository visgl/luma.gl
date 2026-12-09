// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {clouds} from '@luma.gl/shaders';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {makeShaderModuleRenderer} from './render-shader-module';

for (const backend of ['webgpu', 'webgl'] as const) {
  test(`cloud clipping before, inside and beyond the slab on ${backend}`, async context => {
    const device = await getTestDevice(backend);
    if (!device || !device.isTextureFormatRenderable('rgba32float')) return context.skip();
    const renderer = makeShaderModuleRenderer(device, [clouds], WGSL, GLSL);
    try {
      renderer.model.shaderInputs.setProps({
        clouds: {cover: 1, altitude: 1000, thickness: 1000, density: 0.001}
      });
      const pixels = await renderer.read();
      expect(pixels.slice(0, 4)).toEqual([0, 0, 0, 0]);
      expect(pixels[7]).toBeGreaterThan(0);
      expect(pixels[7]).toBeLessThan(pixels[11]);
      expect(pixels.slice(8, 12)).toEqual(pixels.slice(12, 16)); // Full legacy march.
      expect(pixels[19]).toBeGreaterThan(0); // Horizontal ray inside the slab.
      expect(pixels[20]).toBeGreaterThan(0.85); // Dense face with clear sky toward the sun.
      expect(pixels[21]).toBeLessThan(pixels[20]); // Dense cloud toward the sun.
    } finally {
      renderer.destroy();
    }
  });
}
const WGSL = `@fragment fn fragmentMain(@builtin(position) fragment: vec4f) -> @location(0) vec4f {
  let camera = vec3f(0.0);
  let ray = vec3f(0.0, 0.0, 1.0);
  if (fragment.x > 5.0) {
    return vec4f(clouds_getLighting(1.0, 0.0, 1.0, 0.0).r, clouds_getLighting(1.0, 1.0, 1.0, 0.0).r, 0.0, 1.0);
  }
  if (fragment.x > 4.0) { return clouds_getColorToDistance(vec3f(0.0, 0.0, 1500.0), vec3f(1.0, 0.0, 0.0), 500.0); }
  if (fragment.x > 3.0) { return clouds_getColor(camera, ray); }
  return clouds_getColorToDistance(camera, ray, fragment.x * 1000.0);
}`;
const GLSL = `void main() {
  vec3 camera = vec3(0.0);
  vec3 ray = vec3(0.0, 0.0, 1.0);
  if (gl_FragCoord.x > 5.0) {
    fragmentColor = vec4(clouds_getLighting(1.0, 0.0, 1.0, 0.0).r, clouds_getLighting(1.0, 1.0, 1.0, 0.0).r, 0.0, 1.0);
  } else if (gl_FragCoord.x > 4.0) {
    fragmentColor = clouds_getColorToDistance(vec3(0.0, 0.0, 1500.0), vec3(1.0, 0.0, 0.0), 500.0);
  } else if (gl_FragCoord.x > 3.0) {
    fragmentColor = clouds_getColor(camera, ray);
  } else {
    fragmentColor = clouds_getColorToDistance(camera, ray, gl_FragCoord.x * 1000.0);
  }
}`;
