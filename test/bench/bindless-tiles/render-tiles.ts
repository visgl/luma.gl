// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Texture, type ResourceTable} from '@luma.gl/core/api';
import type {WebGPUDevice} from '@luma.gl/core/webgpu';
import {Model} from '@luma.gl/engine/api';

/** Width in physical pixels. The RGBA row pitch is a multiple of 256. */
export const WIDTH = 512;
/** Height of the equirectangular test scene. */
export const HEIGHT = 256;

/** Draw one independent texture per tile, using the same instance layout on both paths. */
export async function renderTiles(
  device: WebGPUDevice,
  tiles: readonly Texture[],
  preferTable: boolean
) {
  if (
    !tiles.length ||
    tiles.some(tile => tile.width !== tiles[0].width || tile.height !== tiles[0].height)
  )
    throw new Error('Expected equal-sized tiles');
  const columns = WIDTH / tiles[0].width;
  const rows = HEIGHT / tiles[0].height;
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns * rows !== tiles.length) {
    throw new Error('Expected a complete grid of equal-sized tiles');
  }
  const bindless = preferTable && device.features.has('sampling-resource-table');
  using sampler = device.createSampler({minFilter: 'nearest', magFilter: 'nearest'});
  using table = bindless
    ? device.createResourceTable({size: tiles.length + 1, slots: {0: sampler}})
    : undefined;
  const records = new Uint32Array(tiles.length * 4);
  // Register in reverse order so using the instance ID as the texture slot fails visibly.
  for (let index = tiles.length - 1; index >= 0; index--) {
    const slot = table?.insert(tiles[index].view) ?? 0;
    records.set([index % columns, Math.floor(index / columns), slot, 0], index * 4);
  }
  using instances = device.createBuffer({data: records, usage: Buffer.VERTEX});
  using color = device.createTexture({
    width: WIDTH,
    height: HEIGHT,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  using framebuffer = device.createFramebuffer({colorAttachments: [color]});
  using readback = device.createBuffer({
    byteLength: WIDTH * HEIGHT * 4,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  const model = new Model(device, {
    id: table ? 'table-tiles' : 'bound-tiles',
    source: tileShader(device, table, columns, rows),
    topology: 'triangle-strip',
    vertexCount: 4,
    isInstanced: true,
    instanceCount: table ? tiles.length : 1,
    colorAttachmentFormats: ['rgba8unorm'],
    bufferLayout: [{name: 'tile', format: 'uint32x4', stepMode: 'instance'}],
    attributes: {tile: instances},
    shaderLayout: {
      usesResourceTable: bindless,
      attributes: [{name: 'tile', location: 0, type: 'vec4<u32>', stepMode: 'instance'}],
      bindings: table
        ? []
        : [
            {name: 'imageView', type: 'texture', group: 0, location: 0},
            {name: 'imageSampler', type: 'sampler', group: 0, location: 1, samplerType: 'filtering'}
          ]
    }
  });
  try {
    const pass = device.beginRenderPass({
      framebuffer,
      resourceTable: table,
      clearColor: [0, 0, 0, 0]
    });
    let draws = 0;
    try {
      for (let index = 0; index < (table ? 1 : tiles.length); index++) {
        if (!table) {
          model.setAttributes({tile: instances}, {byteOffsets: {tile: index * 16}});
          model.setBindings({imageView: tiles[index].view, imageSampler: sampler});
        }
        if (!model.draw(pass)) throw new Error('Tile draw was skipped');
        draws++;
      }
    } finally {
      pass.end();
    }
    device.submit();
    color.readBuffer({width: WIDTH, height: HEIGHT}, readback);
    return {pixels: await readback.readAsync(), draws, bindless};
  } finally {
    model.destroy();
  }
}

/** Pass integer view and sampler indices through the quad without interpolation. */
function tileShader(
  device: WebGPUDevice,
  table: ResourceTable | undefined,
  columns: number,
  rows: number
): string {
  const extension = device.handle.features.has('chromium-experimental-sampling-resource-table')
    ? 'chromium_experimental_resource_table'
    : 'resource_table';
  return `${
    table
      ? 'enable ' + extension + ';'
      : `
@group(0) @binding(0) var imageView: texture_2d<f32>;
@group(0) @binding(1) var imageSampler: sampler;`
  }
struct TileVertex {
  @builtin(position) position: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) slots: vec2u,
}
@vertex fn vertexMain(@builtin(vertex_index) vertex: u32, @location(0) tile: vec4u) -> TileVertex {
  let uv = vec2f(f32(vertex & 1u), f32(vertex >> 1u));
  let fraction = (vec2f(tile.xy) + uv) / vec2f(${columns}.0, ${rows}.0);
  return TileVertex(vec4f(fraction * vec2f(2, -2) + vec2f(-1, 1), 0, 1), uv, tile.zw);
}
@fragment fn fragmentMain(input: TileVertex) -> @location(0) vec4f {
  ${
    table
      ? `let imageView = getResource<texture_2d<f32>>(input.slots.x);
  let imageSampler = getResource<sampler>(input.slots.y);`
      : ''
  }
  return textureSampleLevel(imageView, imageSampler, input.uv, 0.0);
}`;
}

/** Cut a tightly packed RGBA image into separately allocated sampling textures. */
export function uploadTiles(device: WebGPUDevice, pixels: Uint8Array, size: number): Texture[] {
  if (
    pixels.length !== WIDTH * HEIGHT * 4 ||
    !Number.isInteger(size) ||
    size <= 0 ||
    WIDTH % size ||
    HEIGHT % size
  )
    throw new Error('Invalid tile grid');
  const tiles: Texture[] = [];
  const data = new Uint8Array(size * size * 4);
  try {
    for (let y = 0; y < HEIGHT; y += size)
      for (let x = 0; x < WIDTH; x += size) {
        for (let row = 0; row < size; row++) {
          const start = ((y + row) * WIDTH + x) * 4;
          data.set(pixels.subarray(start, start + size * 4), row * size * 4);
        }
        const tile = device.createTexture({
          width: size,
          height: size,
          format: 'rgba8unorm',
          usage: Texture.SAMPLE | Texture.COPY_DST
        });
        tiles.push(tile);
        tile.writeData(data);
      }
    return tiles;
  } catch (error) {
    for (const tile of tiles) tile.destroy();
    throw error;
  }
}
