// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Texture, type Device, type SamplerProps} from '@luma.gl/core/api';
import {ClipSpace, ComparisonSplitter, OrbitControls} from '@luma.gl/engine/api';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import {bindInlineOrbitControls} from './inline-orbit-controls';
import type {SamplingSettings} from './sampling-inline-example';

/** Shared perspective camera and horizontal split in clip space. */
const view = {
  name: 'view',
  uniformTypes: {eye: 'vec3<f32>', aspect: 'f32', up: 'vec3<f32>', split: 'f32', scale: 'f32'}
} as const;

/** Intersect the camera ray with the ground and evaluate both samplers before selecting a color. */
const SOURCE = /* wgsl */ `
struct ViewUniforms { eye: vec3f, aspect: f32, up: vec3f, split: f32, scale: f32 };
@group(0) @binding(auto) var<uniform> view: ViewUniforms;
@group(0) @binding(auto) var reference: texture_2d<f32>;
@group(0) @binding(auto) var referenceSampler: sampler;
@group(0) @binding(auto) var filtered: texture_2d<f32>;
@group(0) @binding(auto) var filteredSampler: sampler;
@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let forward = -normalize(view.eye);
  let right = normalize(cross(forward,view.up));
  let ray = forward + 0.45 * (right * inputs.position.x * view.aspect + view.up * inputs.position.y);
  let point = view.eye + ray * (view.eye.y / max(-ray.y, 0.0001));
  let uv = point.xz * view.scale;
  let leftColor = textureSample(reference,referenceSampler,uv);
  let rightColor = textureSample(filtered,filteredSampler,uv);
  let color = select(leftColor, rightColor, inputs.position.x >= view.split);
  return mix(vec4f(0.04,0.09,0.16,1),color,smoothstep(0.0,0.025,-ray.y));
}
`;

/** Vary exactly one sampler property while holding the source texels constant. */
function getSampler(study: SamplingSettings['study'], right: boolean): SamplerProps {
  return {
    addressModeU: 'repeat',
    addressModeV: 'repeat',
    magFilter: study === 'magnification' && !right ? 'nearest' : 'linear',
    minFilter: 'linear',
    mipmapFilter: 'linear',
    lodMaxClamp: study === 'mipmaps' && !right ? 0 : 6,
    maxAnisotropy: study === 'anisotropy' && right ? 16 : 1
  };
}

/** Generate exact box-filtered mips of an eight-by-eight checkerboard. */
function uploadPattern(texture: Texture, study: SamplingSettings['study']) {
  for (let mipLevel = 0; mipLevel < texture.mipLevels; mipLevel++) {
    const width = texture.width >> mipLevel;
    const pixels = new Uint8Array(width * width * 4);
    for (let row = 0; row < width; row++) {
      for (let column = 0; column < width; column++) {
        const horizontal = Math.floor((column * 8) / width);
        const vertical = Math.floor((row * 8) / width);
        const light = study === 'anisotropy' ? horizontal % 2 : (horizontal + vertical) % 2;
        pixels.set(
          width < 8 ? [128, 110, 84, 255] : light ? [244, 195, 104, 255] : [12, 25, 64, 255],
          (row * width + column) * 4
        );
      }
    }
    texture.writeData(pixels, {mipLevel, width, height: width});
  }
}

/** Allocate the two small textures with their own immutable samplers. */
function createPattern(device: Device, study: SamplingSettings['study'], right: boolean): Texture {
  const size = study === 'magnification' ? 8 : 64;
  const texture = device.createTexture({
    width: size,
    height: size,
    format: 'rgba8unorm',
    mipLevels: study === 'magnification' ? 1 : 7,
    usage: Texture.SAMPLE | Texture.COPY_DST,
    sampler: getSampler(study, right)
  });
  try {
    uploadPattern(texture, study);
    return texture;
  } catch (error) {
    texture.destroy();
    throw error;
  }
}

/** Release initialized resources in reverse order, including on setup failures. */
function releaseSamplingResources(cleanup: (() => void)[]) {
  while (cleanup.length) cleanup.pop()?.();
}

/** Draw matching textures through two samplers using one orbit camera and one render pass. */
export function createSamplingRenderer({
  device,
  canvas,
  requestDraw,
  initialSettings: {study}
}: InlineGPUExampleRendererContext<SamplingSettings>): InlineGPUExampleRenderer<SamplingSettings> {
  const cleanup: (() => void)[] = [];
  try {
    const reference = createPattern(device, study, false);
    cleanup.push(() => reference.destroy());
    const filtered = createPattern(device, study, true);
    cleanup.push(() => filtered.destroy());
    const model = new ClipSpace(device, {
      source: SOURCE,
      modules: [view],
      bindings: {reference, filtered}
    });
    cleanup.push(() => model.destroy());
    const orbit = new OrbitControls(canvas, {
      yaw: study === 'anisotropy' ? 0.02 : 0.28,
      pitch: study === 'magnification' ? 1.24 : study === 'mipmaps' ? 0.48 : 0.13,
      distance: study === 'magnification' ? 1 : 3,
      minDistance: 0.5,
      maxDistance: 8,
      minPitch: 0.08,
      maxPitch: 1.55,
      wheelZoomRequiresModifier: true
    });
    cleanup.push(bindInlineOrbitControls(canvas, orbit, requestDraw));
    let split = 0.5;
    const divider = new ComparisonSplitter({
      canvas,
      container: canvas.parentElement ?? undefined,
      value: split,
      label: 'Compare texture filters',
      formatValueText: value => Math.round((1 - value) * 100) + '% right sampler',
      onChange(value) {
        split = value;
        requestDraw();
      }
    });
    cleanup.push(() => divider.destroy());
    return {
      /** Preserve identical implicit derivatives across the split. */
      draw({scale}, framebuffer, aspect) {
        divider.updateLayout();
        model.shaderInputs.setProps({
          view: {
            eye: orbit.getEyePosition(),
            up: orbit.getUpDirection(),
            aspect,
            split: split * 2 - 1,
            scale
          }
        });
        model.predraw(device.commandEncoder);
        const pass = device.beginRenderPass({framebuffer});
        model.draw(pass);
        pass.end();
      },
      /** Remove controls and release the model and both textures. */
      destroy() {
        releaseSamplingResources(cleanup);
      }
    };
  } catch (error) {
    releaseSamplingResources(cleanup);
    throw error;
  }
}
