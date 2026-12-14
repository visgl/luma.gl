// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {atmosphere} from '@luma.gl/shaders';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {makeShaderModuleRenderer} from './render-shader-module';

for (const backend of ['webgpu', 'webgl'] as const) {
  test(`daylight and continuity across the geometric horizon on ${backend}`, async context => {
    const device = await getTestDevice(backend);
    if (!device || !device.isTextureFormatRenderable('rgba32float')) return context.skip();
    const renderer = makeShaderModuleRenderer(device, [atmosphere], WGSL, GLSL);
    try {
      renderer.model.shaderInputs.setProps({atmosphere: {sunDirection: [0, Math.sqrt(0.75), 0.5]}});
      const daylight = await renderer.read();
      expect(daylight[10]).toBeGreaterThan(0.4); // Zenith blue at the default exposure.
      renderer.model.shaderInputs.setProps({atmosphere: {exposure: 1}});
      const horizon = await renderer.read();
      for (let channel = 0; channel < 3; channel++) {
        expect(horizon[channel]).toBeGreaterThan(0.3);
        expect(Math.abs(horizon[channel] - horizon[4 + channel])).toBeLessThan(0.065);
      }
    } finally {
      renderer.destroy();
    }
  });
}
const WGSL = `@fragment fn fragmentMain(@builtin(position) fragment: vec4f) -> @location(0) vec4f {
  let angle = radians(select(-0.56, -0.55, fragment.x > 1.0));
  let direction = select(vec3f(cos(angle), 0.0, sin(angle)), vec3f(0.0, 0.0, 1.0), fragment.x > 2.0);
  return vec4f(atmosphere_getSkyColor(vec3f(0.0, 0.0, 300.0), direction), 1.0);
}`;
const GLSL = `void main() {
  float angle = radians(gl_FragCoord.x > 1.0 ? -0.55 : -0.56);
  vec3 direction = gl_FragCoord.x > 2.0 ? vec3(0.0, 0.0, 1.0) : vec3(cos(angle), 0.0, sin(angle));
  fragmentColor = vec4(atmosphere_getSkyColor(vec3(0.0, 0.0, 300.0), direction), 1.0);
}`;
