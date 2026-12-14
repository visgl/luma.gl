// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer} from '@luma.gl/core/api';
import {Model, ComparisonSplitter} from '@luma.gl/engine/api';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import type {PrecisionSettings} from './precision-inline-example';

/** Clip the two copies of each marker at the same framebuffer column. */
const grid = {name: 'grid', uniformTypes: {boundary: 'f32', aspect: 'f32'}} as const;

/** Draw two instances per marker, one for each rounding order. */
const SOURCE = /* wgsl */ `
struct Grid {boundary:f32,aspect:f32};
@group(0) @binding(auto) var<uniform> grid:Grid;
@group(0) @binding(auto) var<storage, read> positions:array<vec2f>;
struct Marker {
  @builtin(position) position:vec4f,
  @location(0) local:vec2f,
  @location(1) color:vec3f,
  @location(2) @interpolate(flat) side:u32
};
@vertex fn vertexMain(@builtin(vertex_index) vertex:u32,@builtin(instance_index) index:u32)->Marker{
  let local=array<vec2f,4>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(1,1))[vertex];
  let clip=(positions[index]+0.26*local)/vec2f(grid.aspect*4.5,4.5);
  let color=select(vec3f(0.07,0.72,0.92),vec3f(1,0.56,0.1),index/2u%3u==0u);
  return Marker(vec4f(clip,0,1),local,color,index%2u);
}
@fragment fn fragmentMain(marker:Marker)->@location(0) vec4f{
  if((marker.position.x<grid.boundary)!=(marker.side==0u)||length(marker.local)>1.0){discard;}
  return vec4f(marker.color,1);
}`;

/** Make rounding explicit so shader optimizations cannot change the comparison. */
function writePositions(positions: Float32Array, {origin, pan}: PrecisionSettings): void {
  const camera = origin + pan;
  for (let index = 0; index < positions.length / 4; index++) {
    const horizontal = origin + (index % 21) - 10;
    const vertical = origin + Math.floor(index / 21) - 4;
    positions[index * 4] = Math.fround(horizontal) - Math.fround(camera);
    positions[index * 4 + 1] = Math.fround(vertical) - origin;
    positions[index * 4 + 2] = horizontal - camera;
    positions[index * 4 + 3] = vertical - origin;
  }
}

/** Render the world and local grids with one shared comparison control. */
export function createPrecisionRenderer({
  device,
  canvas,
  requestDraw
}: InlineGPUExampleRendererContext<PrecisionSettings>): InlineGPUExampleRenderer<PrecisionSettings> {
  const positions = new Float32Array(21 * 9 * 4);
  const buffer = device.createBuffer({
    byteLength: positions.byteLength,
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  let split = 0.5;
  let model: Model | undefined;
  try {
    const markers = new Model(device, {
      source: SOURCE,
      modules: [grid],
      bindings: {positions: buffer},
      vertexCount: 4,
      instanceCount: positions.length / 2,
      isInstanced: true,
      topology: 'triangle-strip'
    });
    model = markers;
    const divider = new ComparisonSplitter({
      canvas,
      container: canvas.parentElement ?? undefined,
      value: split,
      label: 'Compare coordinate precision',
      onChange(value) {
        split = value;
        requestDraw();
      }
    });
    return {
      /** Update the two sets of offsets and the divider together. */
      draw(settings, framebuffer, aspect) {
        divider.updateLayout();
        writePositions(positions, settings);
        buffer.write(positions);
        markers.shaderInputs.setProps({grid: {boundary: framebuffer.width * split, aspect}});
        markers.predraw(device.commandEncoder);
        const pass = device.beginRenderPass({framebuffer, clearColor: [0.03, 0.06, 0.12, 1]});
        markers.draw(pass);
        pass.end();
      },
      /** Release the comparison control and the marker data. */
      destroy() {
        divider.destroy();
        markers.destroy();
        buffer.destroy();
      }
    };
  } catch (error) {
    model?.destroy();
    buffer.destroy();
    throw error;
  }
}
