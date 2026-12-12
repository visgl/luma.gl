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
  uniformTypes: {aspect: 'f32', center: 'vec2<f32>', offset: 'vec2<f32>', showMask: 'f32'}
} as const;

/** Fragment stages for writing, testing and outlining circular masks. */
const SHAPES = /* wgsl */ `
struct ShapeUniforms {
  aspect: f32,
  center: vec2f,
  offset: vec2f,
  showMask: f32
};
@group(0) @binding(auto) var<uniform> shapes: ShapeUniforms;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let point = inputs.position * vec2f(shapes.aspect, 1);
  let radius = 0.65;
  let circle = length(point - shapes.center) - radius;
  let selection = length(point - shapes.offset) - radius;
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

/** Convert client coordinates to the same aspect-corrected space as the shader. */
function getPointer(canvas: HTMLCanvasElement, event: PointerEvent): [number, number] {
  const {left, top, width, height} = canvas.getBoundingClientRect();
  return [(2 * (event.clientX - left) - width) / height, 1 - (2 * (event.clientY - top)) / height];
}

/** Select the nearest visible mask and preserve the grab offset inside it. */
function beginMaskDrag(canvas: HTMLCanvasElement, event: PointerEvent, settings: StencilSettings) {
  const [horizontal, vertical] = getPointer(canvas, event);
  const {centers} = settings.getMasks();
  const distances = centers.map(([left, top]) => Math.hypot(left - horizontal, top - vertical));
  const index = settings.bits && distances[1] < distances[0] ? 1 : 0;
  const inside = distances[index] <= 0.65;
  const [left, top] = centers[index];
  const offsetX = inside ? left - horizontal : 0;
  const offsetY = inside ? top - vertical : 0;
  canvas.setPointerCapture(event.pointerId);
  canvas.style.cursor = 'grabbing';
  settings.move(index, horizontal + offsetX, vertical + offsetY);
  return {index, offsetX, offsetY};
}

/** Apply keyboard input against the latest mask positions. */
function handleMaskKey(event: KeyboardEvent, settings: StencilSettings) {
  const {centers, active} = settings.getMasks();
  const [horizontal, vertical] = centers[active];
  const stepX = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
  const stepY = Number(event.key === 'ArrowUp') - Number(event.key === 'ArrowDown');
  if (stepX || stepY) {
    settings.move(active, horizontal + 0.05 * stepX, vertical + 0.05 * stepY);
  } else if (event.key === ' ' && settings.bits) {
    if (!event.repeat) {
      settings.move(1 - active, ...centers[1 - active]);
    }
  } else {
    return;
  }
  event.preventDefault();
}

/** Capture two-dimensional gestures only on the canvas and restore styles on teardown. */
function bindMaskControls(canvas: HTMLCanvasElement, settings: StencilSettings): () => void {
  const controller = new AbortController();
  const {signal} = controller;
  const {cursor, touchAction} = canvas.style;
  let drag: ReturnType<typeof beginMaskDrag> | null = null;
  canvas.style.cursor = 'grab';
  canvas.style.touchAction = 'none';
  canvas.addEventListener(
    'pointerdown',
    event => {
      if (event.isPrimary && event.button === 0) drag = beginMaskDrag(canvas, event, settings);
    },
    {signal}
  );
  canvas.addEventListener(
    'pointermove',
    event => {
      if (!drag || !canvas.hasPointerCapture(event.pointerId)) return;
      const [horizontal, vertical] = getPointer(canvas, event);
      settings.move(drag.index, horizontal + drag.offsetX, vertical + drag.offsetY);
    },
    {signal}
  );
  canvas.addEventListener(
    'lostpointercapture',
    () => {
      drag = null;
      canvas.style.cursor = 'grab';
    },
    {signal}
  );
  canvas.addEventListener('keydown', event => handleMaskKey(event, settings), {signal});
  return () => {
    controller.abort();
    canvas.style.cursor = cursor;
    canvas.style.touchAction = touchAction;
  };
}

/** Write one or two circular masks, test them, then draw guide outlines in color only. */
export function createStencilRenderer({
  device,
  canvas,
  initialSettings
}: InlineGPUExampleRendererContext<StencilSettings>): InlineGPUExampleRenderer<StencilSettings> {
  const {bits} = initialSettings;

  const models: ClipSpace[] = [];
  try {
    const circle = createShape(device, models, bits, 0x01);
    const selection = bits ? createShape(device, models, bits, 0x80) : undefined;
    const content = createShape(device, models, bits, 0);
    const outlines = createShape(device, models, bits, 0, true);

    const unbind = bindMaskControls(canvas, initialSettings);
    return {
      /** Write the masks, draw accepted fragments and outline the circles. */
      draw(settings, framebuffer, aspect) {
        const {
          centers: [center, offset],
          showMask,
          readMask,
          reference
        } = settings;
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
        unbind();
        destroyShapes(models);
      }
    };
  } catch (error) {
    destroyShapes(models);
    throw error;
  }
}
