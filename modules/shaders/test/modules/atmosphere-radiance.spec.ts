// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {atmosphere} from '@luma.gl/shaders';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {makeShaderModuleRenderer} from './render-shader-module';

for (const backend of ['webgpu', 'webgl'] as const) {
  test(`sky radiance and exposure wrapper on ${backend}`, async context => {
    const device = await getTestDevice(backend);
    if (!device || !device.isTextureFormatRenderable('rgba32float')) return context.skip();
    const renderer = makeShaderModuleRenderer(device, [atmosphere], WGSL, GLSL);
    try {
      renderer.model.shaderInputs.setProps({atmosphere: {exposure: 0.5}});
      const first = await renderer.read();
      renderer.model.shaderInputs.setProps({atmosphere: {exposure: 2}});
      const second = await renderer.read();
      for (const offset of [0, 4]) {
        expect(second[offset]).toBeGreaterThan(0);
        expect(second[offset]).toBeCloseTo(first[offset], 5);
        expect(second[offset + 1]).toBeCloseTo(1 - Math.exp(-2 * second[offset]), 4);
      }
    } finally {
      renderer.destroy();
    }
  });
}
const WGSL = `@fragment fn fragmentMain(@builtin(position) fragment: vec4f) -> @location(0) vec4f {
  let direction = vec3f(0.0, 0.0, select(1.0, -1.0, fragment.x > 1.0));
  let camera = vec3f(0.0, 0.0, 300.0);
  return vec4f(atmosphere_getSkyRadiance(camera, direction).r, atmosphere_getSkyColor(camera, direction).r, 0.0, 1.0);
}`;
const GLSL = `void main() {
  vec3 direction = vec3(0.0, 0.0, gl_FragCoord.x > 1.0 ? -1.0 : 1.0);
  vec3 camera = vec3(0.0, 0.0, 300.0);
  fragmentColor = vec4(atmosphere_getSkyRadiance(camera, direction).r, atmosphere_getSkyColor(camera, direction).r, 0.0, 1.0);
}`;
