// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {ClipSpace} from '@luma.gl/engine/api';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import type {StencilSettings} from './stencil-inline-example';

/** Shared screen-space geometry parameters. */
const shapes = {
  name: 'shapes',
  uniformTypes: {aspect: 'f32', center: 'f32', offset: 'f32', showMask: 'f32'}
} as const;

/** Fragment stages for writing, testing and outlining circular masks. */
const SHAPES = /* wgsl */ `
struct ShapeUniforms {
  aspect: f32,
  center: f32,
  offset: f32,
  showMask: f32
};
@group(0) @binding(auto) var<uniform> shapes: ShapeUniforms;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let point = inputs.position * vec2f(shapes.aspect, 1);
  let radius = 0.65;
  let circle = length(point - vec2f(shapes.center, 0)) - radius;
  let selection = length(point - vec2f(shapes.offset, 0)) - radius;
#if MASK
  if (circle > 0.0) { discard; }
  return vec4f(0);
#else
#if OUTLINES
  let width = 1.3 * fwidth(point.x);
#if BITS
  if (abs(selection) < width) { return vec4f(1, 0.75, 0.18, 1); }
#endif
  if (abs(circle) >= width) { discard; }
  return vec4f(0.31, 0.94, 1, 1);
#else
  // The GPU stencil test alone determines which parts of the content appear.
#if BITS
  let stripe = smoothstep(-0.2, 0.2, sin(32.0 * (point.x + point.y)));
  return vec4f(mix(vec3f(0.82, 0.32, 0.08), vec3f(1, 0.59, 0.16), stripe), 1);
#else
  if (shapes.showMask > 0.5) { return vec4f(0.82, 0.98, 1, 1); }
  if (abs(point.x) > 0.94 || abs(point.y) > 0.43) { discard; }
  return vec4f(0.96, 0.14 + 0.14 * point.y, 0.2, 1);
#endif
#endif
#endif
}
`;

/** Release all shapes, including partially built previews. */
function destroyShapes(models: ClipSpace[]) {
  for (const model of models) model.destroy();
}

/** Create a stencil writer, reader or outline and register it for cleanup. */
function createShape(
  device: Device,
  models: ClipSpace[],
  bits: boolean,
  writeMask: number,
  outlines = false
) {
  const model = new ClipSpace(device, {
    source: SHAPES,
    modules: [shapes],
    defines: {MASK: Number(Boolean(writeMask)), OUTLINES: Number(outlines), BITS: Number(bits)},
    parameters: {
      depthFormat: 'depth24plus-stencil8',
      depthWriteEnabled: false,
      colorMask: writeMask ? 0 : 0xf,
      stencilCompare: writeMask || outlines ? 'always' : 'equal',
      stencilPassOperation: writeMask ? 'replace' : 'keep',
      stencilWriteMask: writeMask
    }
  });
  models.push(model);
  return model;
}

/** Write one or two circular masks, test them, then draw guide outlines in color only. */
export function createStencilRenderer({
  device,
  initialSettings: {bits}
}: InlineGPUExampleRendererContext<StencilSettings>): InlineGPUExampleRenderer<StencilSettings> {
  const models: ClipSpace[] = [];
  try {
    const circle = createShape(device, models, bits, 0x01);
    const selection = bits ? createShape(device, models, bits, 0x80) : undefined;
    const content = createShape(device, models, bits, 0);
    const outlines = createShape(device, models, bits, 0, true);

    return {
      /** Write the masks, draw accepted fragments and outline the circles. */
      draw({offset, showMask, readMask, reference}, framebuffer, aspect) {
        const center = bits ? -0.35 : offset;
        content.setParameters({...content.parameters, stencilReadMask: readMask});
        for (const model of models) {
          model.shaderInputs.setProps({
            shapes: {
              aspect,
              center: model === selection ? offset : center,
              offset,
              showMask: Number(showMask)
            }
          });
          model.predraw(device.commandEncoder);
        }
        const pass = device.beginRenderPass({
          framebuffer,
          clearColor: bits ? [0.04, 0.085, 0.16, 1] : [0.04, 0.22, 0.51, 1],
          clearDepth: 1,
          clearStencil: 0
        });
        pass.setParameters({stencilReference: 0x01});
        circle.draw(pass);
        if (selection) {
          pass.setParameters({stencilReference: 0x80});
          selection.draw(pass);
        }
        pass.setParameters({stencilReference: reference});
        content.draw(pass);
        outlines.draw(pass);
        pass.end();
      },
      /** Release all models owned by this comparison. */
      destroy() {
        destroyShapes(models);
      }
    };
  } catch (error) {
    destroyShapes(models);
    throw error;
  }
}
