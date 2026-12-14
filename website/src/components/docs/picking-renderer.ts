// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Texture, type Device, type Framebuffer} from '@luma.gl/core/api';
import {ClipSpace, ComparisonSplitter, Model} from '@luma.gl/engine/api';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';

/** Nine instanced tiles with distinct nonzero RGB identities. Black is reserved for misses. */
const IDS = /* wgsl */ `
struct Tile {@builtin(position) position:vec4f,@location(0) local:vec2f,@location(1) @interpolate(flat) id:vec3f};
@vertex fn vertexMain(@builtin(vertex_index) vertex:u32,@builtin(instance_index) index:u32)->Tile{
  let local=array<vec2f,4>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(1,1))[vertex];
  let center=vec2f(f32(index%3u)-1.0,1.0-f32(index/3u))*0.64;
  let id=vec3f(f32(index%3u+1u)*0.3, f32(index/3u+1u)*0.3, f32((index*5u)%9u)*0.12);
  return Tile(vec4f(center+local*vec2f(0.28,0.27),0,1),local,id);
}
@fragment fn fragmentMain(tile:Tile)->@location(0) vec4f{
  if(length(max(abs(tile.local)-0.75, vec2f(0)))>0.25){discard;}
  return vec4f(tile.id,1);
}`;

/** Both positions are normalized from the top-left of the preview. */
const pickingView = {
  name: 'pickingView',
  uniformTypes: {pointer: 'vec2<f32>', divider: 'f32'}
} as const;

/** Read the pointer ID and highlight in a second pass without a CPU round trip. */
const DISPLAY = /* wgsl */ `
struct PickingView {pointer:vec2f,divider:f32};
@group(0) @binding(auto) var<uniform> pickingView:PickingView;
@group(0) @binding(auto) var identities:texture_2d<f32>;
@fragment fn fragmentMain(input:FragmentInputs)->@location(0) vec4f{
  let size = vec2f(textureDimensions(identities));
  let pointer = vec2i(clamp(pickingView.pointer*size,vec2f(0),size-1.0));
  let pixel = vec2i(input.Position.xy);
  let id = textureLoad(identities,pixel,0).rgb;
  let selected = textureLoad(identities,pointer,0).rgb;
  let highlight = any(id != vec3f(0)) && all(id == selected);
  let uv = input.Position.xy/size;
  var color=select(vec3f(0.04,0.09,0.16),vec3f(0.05,0.7,0.94)*(1.0-0.45*uv.y),any(id!=vec3f(0)));
  if(highlight){color=vec3f(1,0.65,0.09);}
  if(uv.x<pickingView.divider){color=id;}
  let radius=distance(vec2f(pixel),vec2f(pointer));
  if(abs(radius-6.0)<1.5){color=vec3f(1);}
  return vec4f(color,1);
}`;

/** Allocate an unfiltered color attachment for exact texel reads. */
function createIdentityTarget(device: Device, width: number, height: number): Framebuffer {
  const texture = device.createTexture({
    width,
    height,
    format: 'rgba8unorm',
    usage: Texture.SAMPLE | Texture.RENDER
  });
  try {
    const target = device.createFramebuffer({width, height, colorAttachments: [texture]});
    texture.transferOwnershipTo(target);
    return target;
  } catch (error) {
    texture.destroy();
    throw error;
  }
}

/** Read a pointer location or step through adjacent tile centers. */
function bindPicking(
  canvas: HTMLCanvasElement,
  pointer: [number, number],
  requestDraw: () => void
) {
  const controller = new AbortController();
  const {signal} = controller;
  /** Convert CSS pixels to normalized framebuffer coordinates. */
  const locate = (event: PointerEvent) => {
    const bounds = canvas.getBoundingClientRect();
    pointer[0] = (event.clientX - bounds.left) / bounds.width;
    pointer[1] = (event.clientY - bounds.top) / bounds.height;
    requestDraw();
  };
  canvas.addEventListener('pointermove', locate, {signal});
  canvas.addEventListener('pointerdown', locate, {signal});
  canvas.addEventListener(
    'keydown',
    event => {
      const horizontal = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
      const vertical = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
      if (!horizontal && !vertical) return;
      event.preventDefault();
      pointer[0] =
        0.5 + 0.32 * Math.max(-1, Math.min(1, Math.round((pointer[0] - 0.5) / 0.32) + horizontal));
      pointer[1] =
        0.5 + 0.32 * Math.max(-1, Math.min(1, Math.round((pointer[1] - 0.5) / 0.32) + vertical));
      requestDraw();
    },
    {signal}
  );
  return controller;
}

/** Release event handlers, attachments and models on failure and navigation. */
function releasePicking(cleanup: (() => void)[]) {
  while (cleanup.length) cleanup.pop()?.();
}

/** Draw the ID buffer and display a split view with one shared pointer. */
export function createPickingRenderer({
  device,
  canvas,
  requestDraw
}: InlineGPUExampleRendererContext<object>): InlineGPUExampleRenderer<object> {
  const cleanup: (() => void)[] = [];
  let target: Framebuffer | undefined;
  let split = 0.32;
  const pointer: [number, number] = [0.5, 0.5];
  try {
    const tiles = new Model(device, {
      source: IDS,
      vertexCount: 4,
      topology: 'triangle-strip',
      instanceCount: 9,
      isInstanced: true,
      colorAttachmentFormats: ['rgba8unorm']
    });
    cleanup.push(() => tiles.destroy());
    const display = new ClipSpace(device, {source: DISPLAY, modules: [pickingView]});
    cleanup.push(
      () => display.destroy(),
      () => target?.destroy()
    );
    const divider = new ComparisonSplitter({
      canvas,
      container: canvas.parentElement ?? undefined,
      value: split,
      label: 'Reveal object IDs',
      onChange(value) {
        split = value;
        requestDraw();
      }
    });
    cleanup.push(() => divider.destroy());
    const events = bindPicking(canvas, pointer, requestDraw);
    cleanup.push(() => events.abort());
    return {
      /** Keep the ID target aligned with drawing-buffer pixels on resize. */
      draw(settings, framebuffer) {
        divider.updateLayout();
        const {width, height} = framebuffer;
        if (!target || target.width !== width || target.height !== height) {
          target?.destroy();
          target = createIdentityTarget(device, width, height);
          display.setBindings({identities: target.colorAttachments[0].texture});
        }
        tiles.predraw(device.commandEncoder);
        const picking = device.beginRenderPass({framebuffer: target, clearColor: [0, 0, 0, 1]});
        tiles.draw(picking);
        picking.end();
        display.shaderInputs.setProps({pickingView: {pointer: [...pointer], divider: split}});
        display.predraw(device.commandEncoder);
        const visible = device.beginRenderPass({framebuffer});
        display.draw(visible);
        visible.end();
      },
      /** Release resources owned by this preview. */
      destroy() {
        releasePicking(cleanup);
      }
    };
  } catch (error) {
    releasePicking(cleanup);
    throw error;
  }
}
