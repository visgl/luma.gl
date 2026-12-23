// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {globeClouds, type CloudProps, type GlobeCloudProps} from '@luma.gl/shaders';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {makeShaderModuleRenderer} from './render-shader-module';

/** Globe-centered direction toward a sun behind the viewed hemisphere. */
const NIGHT_SUN: [number, number, number] = [0, 0, -1];
/** Globe-centered direction toward a sun above the viewed hemisphere. */
const DAY_SUN: [number, number, number] = [0, 0, 1];
/** Dense overcast shell, so every pixel's ray accumulates visible cloud. */
const OVERCAST: CloudProps = {cover: 1, altitude: 2000, thickness: 2000, density: 0.002};
/** Ambient-only lighting: radiance is the ambient color times alpha, independent of sun glints. */
const AMBIENT_ONLY: CloudProps = {
  ...OVERCAST,
  sunColor: [0, 0, 0],
  ambientColor: [1, 1, 1],
  nightAmbientColor: [0.1, 0.1, 0.1]
};

for (const backend of ['webgpu', 'webgl'] as const) {
  test(`globe clouds night strength fades night-side darkening on ${backend}`, async context => {
    const device = await getTestDevice(backend);
    if (!device || !device.isTextureFormatRenderable('rgba32float')) return context.skip();
    const renderer = makeShaderModuleRenderer(device, [globeClouds], WGSL, GLSL);
    /** Renders the six-pixel strip with the given cloud and globe cloud props. */
    const render = (cloudProps: CloudProps, globeCloudProps: GlobeCloudProps = {}) => {
      renderer.model.shaderInputs.setProps({clouds: cloudProps, globeClouds: globeCloudProps});
      return renderer.read();
    };
    try {
      // Default night strength keeps the sun-angle darkening: night side gets only night ambient.
      const night = await render({...AMBIENT_ONLY, sunDirection: NIGHT_SUN});
      for (let pixel = 0; pixel < 6; pixel++) {
        const alpha = night[pixel * 4 + 3];
        expect(alpha).toBeGreaterThan(0.1);
        expect(night[pixel * 4]).toBeCloseTo(0.1 * alpha, 5);
      }
      expect(await render({...AMBIENT_ONLY, sunDirection: NIGHT_SUN}, {night: 1})).toEqual(night);

      // night: 0 lights the night side exactly as full daylight does.
      const faded = await render({...AMBIENT_ONLY, sunDirection: NIGHT_SUN}, {night: 0});
      const day = await render({...AMBIENT_ONLY, sunDirection: DAY_SUN}, {night: 1});
      for (let pixel = 0; pixel < 6; pixel++) {
        const alpha = faded[pixel * 4 + 3];
        expect(alpha).toBe(night[pixel * 4 + 3]);
        expect(faded[pixel * 4]).toBeCloseTo(alpha, 5);
        expect(faded[pixel * 4]).toBeCloseTo(day[pixel * 4], 5);
      }

      // A partial strength lands between, and the sunlit side ignores the night strength.
      const half = await render({...AMBIENT_ONLY, sunDirection: NIGHT_SUN}, {night: 0.5});
      expect(half[0]).toBeCloseTo(0.55 * half[3], 5);
      const litDefault = await render({...OVERCAST, sunDirection: DAY_SUN}, {night: 1});
      const litFaded = await render({...OVERCAST, sunDirection: DAY_SUN}, {night: 0});
      expect(litFaded).toEqual(litDefault);
    } finally {
      renderer.destroy();
    }
  });
}

/** Rays from 0.5 radii above the north pole straight down through the cloud shell. */
const WGSL = `@fragment fn fragmentMain(@builtin(position) fragment: vec4f) -> @location(0) vec4f {
  let camera = vec3f(fragment.x * 0.002, 0.0, 1.5);
  return globeClouds_getColor(camera, vec3f(0.0, 0.0, -1.0));
}`;
const GLSL = `void main() {
  vec3 camera = vec3(gl_FragCoord.x * 0.002, 0.0, 1.5);
  fragmentColor = globeClouds_getColor(camera, vec3(0.0, 0.0, -1.0));
}`;
