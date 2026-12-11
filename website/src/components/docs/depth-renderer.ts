// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {ComparisonSplitter, Model, OrbitControls} from '@luma.gl/engine/api';
import {Matrix4} from '@math.gl/core/matrix';
import type {DepthSettings} from './depth-inline-example';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import {bindInlineOrbitControls} from './inline-orbit-controls';

const camera = {
  name: 'camera',
  uniformTypes: {view: 'mat4x4<f32>', aspect: 'f32', nearPlane: 'f32'}
} as const;

// Project directly to zero-to-one clip space. Computing near / distance by
// subtracting conventional depth from one would already have lost precision.
const SOURCE = /* wgsl */ `
struct CameraUniforms {
  view: mat4x4f,
  aspect: f32,
  nearPlane: f32
};
@group(0) @binding(auto) var<uniform> camera: CameraUniforms;

struct FragmentInputs {
  @builtin(position) position: vec4f,
  @location(0) local: vec2f
};

#if IS_GOLD
const isGold = true;
#else
const isGold = false;
#endif

@vertex
fn vertexMain(@builtin(vertex_index) vertex: u32) -> FragmentInputs {
  let corners = array<vec2f, 4>(vec2f(-1,-1), vec2f(1,-1), vec2f(-1,1), vec2f(1,1));
  let local = corners[vertex];
#if PRECISION_STUDY
  let point = vec3f(local * vec2f(480, 330), select(0.0, 0.05, isGold));
#else
  let side = select(-1.0, 1.0, isGold);
  let point = vec3f(local.x + 0.22 * side, local.y, -local.x * side * 0.64);
#endif
  let eye = camera.view * vec4f(point, 1);
  let distanceToEye = -eye.z;
#if REVERSE_Z
  let depth = camera.nearPlane;
#else
  let depth = distanceToEye - camera.nearPlane;
#endif
  return FragmentInputs(vec4f(eye.xy * vec2f(2.2 / camera.aspect, 2.2), depth, distanceToEye), local);
}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let point = inputs.local;
  let gold = vec3f(1, 0.54, 0.06);
  let blue = vec3f(0.02, 0.48, 0.92);
#if PRECISION_STUDY
#if IS_GOLD
  // A painted chevron pattern floats just above the blue panel.
  if (abs(point.y) > 0.8 || abs(point.x) > 0.9 ||
      fract(3.5 * point.x + abs(point.y)) > 0.6) { discard; }
  return vec4f(gold, 1);
#else
  return vec4f(blue * (0.36 + 0.15 * point.y), 1);
#endif
#else
  let radius = length(point);
  if (radius > 1.0) { discard; }
  let color = select(blue, gold, isGold);
  let rim = smoothstep(0.94, 0.95, radius);
  return vec4f(mix(color * (0.85 + 0.15 * point.y), vec3f(1), rim * 0.85), 1);
#endif
}
`;

/** Draw two scissored passes with independent depth clears on the same canvas. */
export function createDepthRenderer({
  device,
  canvas,
  requestDraw,
  initialSettings
}: InlineGPUExampleRendererContext<DepthSettings>): InlineGPUExampleRenderer<DepthSettings> {
  const {precision} = initialSettings;
  const cleanup: (() => void)[] = [];
  function destroy() {
    while (cleanup.length) cleanup.pop()?.();
  }

  try {
    const distance = precision ? 1000 : 3.35;
    const orbit = new OrbitControls(canvas, {
      yaw: precision ? 0.18 : 0,
      pitch: 0.14,
      distance,
      minDistance: distance * 0.65,
      maxDistance: distance * 2,
      minPitch: -0.8,
      maxPitch: 0.8,
      wheelZoomRequiresModifier: true
    });
    const releaseOrbit = bindInlineOrbitControls(canvas, orbit, requestDraw);
    cleanup.push(releaseOrbit);
    let split = 0.5;
    const splitter = new ComparisonSplitter({
      canvas,
      container: canvas.parentElement ?? undefined,
      value: split,
      label: precision ? 'Compare projections' : 'Compare depth tests',
      formatValueText: value =>
        Math.round((1 - value) * 100) + (precision ? '% reverse-Z' : '% depth tested'),
      onChange(value) {
        split = value;
        requestDraw();
      }
    });
    cleanup.push(() => splitter.destroy());
    const sides = [false, true].map(right => {
      const reverseZ = right && precision;
      const models = [false, true].map(gold => {
        const model = new Model(device, {
          source: SOURCE,
          modules: [camera],
          topology: 'triangle-strip',
          vertexCount: 4,
          defines: {
            PRECISION_STUDY: Number(precision),
            IS_GOLD: Number(gold),
            REVERSE_Z: Number(reverseZ)
          },
          parameters: {
            depthFormat: 'depth32float',
            depthWriteEnabled: true,
            depthCompare: reverseZ ? 'greater-equal' : precision || right ? 'less-equal' : 'always'
          }
        });
        cleanup.push(() => model.destroy());
        return model;
      });
      return {right, reverseZ, models};
    });

    return {
      draw({near, reverseOrder, writeDepth}, framebuffer, aspect) {
        splitter.updateLayout();
        // Keep the painted side of the panel facing the viewer.
        if (precision) orbit.setProps({yaw: Math.max(-1, Math.min(1, orbit.yaw))});
        const view = new Matrix4().lookAt({
          eye: orbit.getEyePosition(),
          center: [0, 0, 0],
          up: orbit.getUpDirection()
        });
        const {width, height} = framebuffer;
        const divider = Math.round(width * split);
        for (const {right, reverseZ, models} of sides) {
          const span = right ? width - divider : divider;
          if (!span) continue;
          for (const model of models) {
            model.setParameters({...model.parameters, depthWriteEnabled: writeDepth});
            model.shaderInputs.setProps({camera: {view, aspect, nearPlane: near}});
            model.predraw(device.commandEncoder);
          }
          const pass = device.beginRenderPass({
            framebuffer,
            clearColor: right && divider > 0 ? false : [0.035, 0.055, 0.1, 1],
            clearDepth: reverseZ ? 0 : 1
          });
          pass.setParameters({scissorRect: [right ? divider : 0, 0, span, height]});
          // Draw paint first so the panel overwrites it wherever depths tie.
          const [blue, gold] = models;
          for (const model of precision || reverseOrder ? [gold, blue] : [blue, gold]) {
            model.draw(pass);
          }
          pass.end();
        }
      },
      destroy
    };
  } catch (error) {
    destroy();
    throw error;
  }
}
