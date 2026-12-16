// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {ClipSpace} from '@luma.gl/engine/api';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import type {PassSettings} from './pass-inline-example';

/** Discard outside each shape so it only writes depth where its color is visible. */
const SHAPES = /* wgsl */ `
struct Fragment { @location(0) color: vec4f, @builtin(frag_depth) depth: f32 };
@fragment fn fragmentMain(input: FragmentInputs) -> Fragment {
  let point = input.position * vec2f(4.0/3.0, 1);
#if CIRCLE
  let radius = length(point + vec2f(0.32, 0));
  if (radius > 0.64) {discard;}
  return Fragment(vec4f(0.04,0.68 - 0.3 * radius,0.96,1), 0.25);
#else
  if (abs(point.x-0.32)+abs(point.y)>0.8) {discard;}
  return Fragment(vec4f(1,0.53+0.22*point.y,0.08,1),0.75);
#endif
}`;

/** Clear or load each attachment independently in the second pass. */
export function createPassRenderer({
  device
}: InlineGPUExampleRendererContext<PassSettings>): InlineGPUExampleRenderer<PassSettings> {
  const props = {
    source: SHAPES,
    parameters: {depthCompare: 'less' as const, depthWriteEnabled: true}
  };
  const circle = new ClipSpace(device, {...props, defines: {CIRCLE: 1}});
  try {
    const diamond = new ClipSpace(device, {...props, defines: {CIRCLE: 0}});
    return {
      /** Always start with a fresh first pass. */
      draw({second, color, depth}, framebuffer) {
        circle.predraw(device.commandEncoder);
        const first = device.beginRenderPass({
          framebuffer,
          clearColor: [0.03, 0.06, 0.12, 1],
          clearDepth: 1
        });
        circle.draw(first);
        first.end();
        if (!second) return;
        diamond.predraw(device.commandEncoder);
        const next = device.beginRenderPass({
          framebuffer,
          clearColor: color ? false : [0.03, 0.06, 0.12, 1],
          clearDepth: depth ? false : 1
        });
        diamond.draw(next);
        next.end();
      },
      /** Release both models. */
      destroy() {
        circle.destroy();
        diamond.destroy();
      }
    };
  } catch (error) {
    circle.destroy();
    throw error;
  }
}
