// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {type Framebuffer, Texture} from '@luma.gl/core/api';
import {ClipSpace, ComparisonSplitter, OrbitControls} from '@luma.gl/engine/api';
import {glassMaterialPlugin, type GlassMaterialProps} from '@luma.gl/engine/materials';
import type {GlassSettings} from './glass-inline-example';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import {bindInlineOrbitControls} from './inline-orbit-controls';

/** Camera uniforms shared by the background and both glass passes. */
const camera = {
  name: 'camera',
  uniformTypes: {eye: 'vec3<f32>', aspect: 'f32', up: 'vec3<f32>'}
} as const;

/** Reconstructs a perspective ray from the normalized clip-space position. */
const CAMERA_SHADER = /* wgsl */ `
struct CameraUniforms {
  eye: vec3f,
  aspect: f32,
  up: vec3f
};
@group(0) @binding(auto) var<uniform> camera: CameraUniforms;

// Both passes look at the origin through the same perspective camera.
fn getViewRay(position: vec2f) -> vec3f {
  let forward = -normalize(camera.eye);
  let right = normalize(cross(forward, camera.up));
  return normalize(forward + 0.4 * (right * position.x * camera.aspect + camera.up * position.y));
}
`;

/** Wraps a striped light box around the camera to keep high-contrast edges in view. */
const BACKDROP_SHADER = /* wgsl */ `
${CAMERA_SHADER}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let ray = getViewRay(inputs.position);
  let longitude = atan2(ray.x, -ray.z);
  let height = ray.y / length(ray.xz);
  let panel = longitude * 6.0 + height * 1.5;
  let bands = sin(panel * 4.0);
  let width = max(fwidth(bands), 0.001);
  let light = smoothstep(0.7 - width, 0.7 + width, bands);
  let background = vec3f(0.025, 0.055, 0.11) + 0.08 * (1.0 - abs(ray.y));
#if DISPERSION
  let color = vec3f(1);
#else
  let color = mix(vec3f(0.04, 0.84, 1.0), vec3f(1.0, 0.52, 0.13), smoothstep(-0.6, 0.6, sin(panel)));
#endif
  let rail = 1.0 - smoothstep(0.04, 0.09, abs(sin(height * 14.0)));
  return vec4f(mix(mix(background, color, light), vec3f(0.94, 0.97, 1), rail), 1);
}
`;

/** Shades the near surface of a unit sphere using the captured scene color. */
const GLASS_SHADER = /* wgsl */ `
${CAMERA_SHADER}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  // Intersect the camera ray with a unit sphere at the origin. Keep derivatives
  // available at the silhouette by evaluating the material before masking misses.
  let ray = getViewRay(inputs.position);
  let closest = camera.eye - dot(camera.eye, ray) * ray;
  let discriminant = 1.0 - dot(closest, closest);
  let surface = closest - sqrt(max(discriminant, 0.0)) * ray;
  let glass = glassMaterial_getColor(
    normalize(surface), surface, vec4f(1), camera.eye, inputs.Position
  );
  let edge = max(fwidth(discriminant) * 0.5, 0.0001);
  let coverage = smoothstep(-edge, edge, discriminant);
  let background = textureLoad(glassSceneColorTexture, vec2i(inputs.Position.xy), 0);
  // Transmission already contains the sampled background. Show it directly
  // to isolate the optical effect from alpha blending and layer ordering.
  return vec4f(mix(background.rgb, glass.rgb, coverage), 1);
}
`;

/** Captures a backdrop and draws two glass surfaces with a shared view and complementary scissors. */
export function createGlassRenderer({
  device,
  canvas,
  requestDraw,
  initialSettings
}: InlineGPUExampleRendererContext<GlassSettings>): InlineGPUExampleRenderer<GlassSettings> {
  const dispersion = initialSettings.effect === 'dispersion';
  let scene: Framebuffer | undefined;
  const backdrop = new ClipSpace(device, {
    source: BACKDROP_SHADER,
    modules: [camera],
    defines: {DISPERSION: dispersion ? 1 : 0}
  });
  const glassProps = {
    source: GLASS_SHADER,
    modules: [camera],
    plugins: [glassMaterialPlugin],
    parameters: {depthWriteEnabled: false}
  };
  const reference = new ClipSpace(device, glassProps);
  const adjustable = new ClipSpace(device, glassProps);
  const orbit = new OrbitControls(canvas, {
    yaw: 0.08,
    pitch: 0.1,
    distance: 3.15,
    minDistance: 1.8,
    maxDistance: 6,
    minPitch: -0.85,
    maxPitch: 0.85,
    wheelZoomRequiresModifier: true
  });
  const releaseOrbit = bindInlineOrbitControls(canvas, orbit, requestDraw);
  let split = 0.5;
  const splitter = new ComparisonSplitter({
    canvas,
    container: canvas.parentElement ?? undefined,
    value: split,
    label: dispersion ? 'Compare chromatic dispersion' : 'Compare refraction',
    formatValueText: value => Math.round((1 - value) * 100) + '% adjustable glass',
    /** Redraw both views without moving the camera. */
    onChange(value) {
      split = value;
      requestDraw();
    }
  });

  return {
    /** Capture the scene once, then use the same texture for both halves. */
    draw({effect, value}, framebuffer, aspect) {
      splitter.updateLayout();
      const {width, height} = framebuffer;
      const view = {eye: orbit.getEyePosition(), up: orbit.getUpDirection(), aspect};
      if (scene?.width !== width || scene.height !== height) {
        scene?.destroy();
        const sceneColor = device.createTexture({
          owner: backdrop,
          width,
          height,
          format: 'rgba8unorm',
          usage: Texture.SAMPLE | Texture.RENDER,
          sampler: {minFilter: 'linear', magFilter: 'linear'}
        });
        scene = device.createFramebuffer({width, height, colorAttachments: [sceneColor]});
        sceneColor.transferOwnershipTo(scene);
      }
      backdrop.shaderInputs.setProps({camera: view});
      backdrop.predraw(device.commandEncoder);
      const capture = device.beginRenderPass({framebuffer: scene});
      backdrop.draw(capture);
      capture.end();

      const shared: GlassMaterialProps = {
        sceneColorTexture: scene.colorAttachments[0].texture,
        viewportSize: [width, height],
        indexOfRefraction: 1.5,
        thickness: 1.6,
        refractionStrength: 1,
        dispersion: 0,
        iridescenceStrength: 0
      };
      reference.shaderInputs.setProps({camera: view, glassMaterial: {...shared, [effect]: 0}});
      adjustable.shaderInputs.setProps({camera: view, glassMaterial: {...shared, [effect]: value}});
      reference.predraw(device.commandEncoder);
      adjustable.predraw(device.commandEncoder);
      const pass = device.beginRenderPass({framebuffer, clearDepth: 1});
      const divider = Math.round(width * split);
      if (divider > 0) {
        pass.setParameters({scissorRect: [0, 0, divider, height]});
        reference.draw(pass);
      }
      if (divider < width) {
        pass.setParameters({scissorRect: [divider, 0, width - divider, height]});
        adjustable.draw(pass);
      }
      pass.end();
    },
    /** Release local input handlers, models and the owned scene texture. */
    destroy() {
      splitter.destroy();
      releaseOrbit();
      reference.destroy();
      adjustable.destroy();
      backdrop.destroy();
      scene?.destroy();
    }
  };
}
