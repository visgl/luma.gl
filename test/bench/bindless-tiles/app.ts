// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {webgpuAdapter, type WebGPUDevice} from '@luma.gl/core/webgpu';
import {WIDTH, HEIGHT, renderTiles, uploadTiles} from './render-tiles';

/** Output for progress and comparison results. */
const status = document.querySelector('output')!;
/** Select the number of independent textures in the grid. */
const grid = document.querySelector('select')!;

/** Show the actual GPU readback at native resolution. */
function display(selector: string, pixels: Uint8Array) {
  const canvas = document.querySelector<HTMLCanvasElement>(selector)!;
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas
    .getContext('2d')!
    .putImageData(new ImageData(new Uint8ClampedArray(pixels), WIDTH, HEIGHT), 0, 0);
}

/** Render both paths from identical resident textures and compare every channel. */
async function compare(device: WebGPUDevice, pixels: Uint8Array) {
  grid.disabled = true;
  status.textContent = 'Drawing tiles…';
  const tiles = uploadTiles(device, pixels, Number(grid.value));
  try {
    const reference = await renderTiles(device, tiles, false);
    const candidate = await renderTiles(device, tiles, true);
    display('#reference', reference.pixels);
    display('#candidate', candidate.pixels);
    document.querySelector('#ordinary')!.textContent = `${reference.draws} draws`;
    document.querySelector('#strategy')!.textContent = candidate.bindless
      ? 'Resource table'
      : 'Bind group fallback';
    document.querySelector('#draws')!.textContent = candidate.bindless
      ? `1 draw · ${tiles.length + 1} slots`
      : `${candidate.draws} draws`;
    const mismatch = reference.pixels.findIndex(
      (value, index) => value !== pixels[index] || value !== candidate.pixels[index]
    );
    if (mismatch !== -1) throw new Error('Pixel mismatch at byte ' + mismatch);
    status.textContent = candidate.bindless
      ? 'All 131,072 pixels match the source on both paths.'
      : 'Resource tables unavailable. Verified the portable WebGPU path against the source.';
  } finally {
    for (const tile of tiles) tile.destroy();
    grid.disabled = false;
  }
}

/** Show unsupported hardware or shader validation failures in the page. */
function showError(error: unknown) {
  status.textContent = String(error);
}

/** Reuse the globe example's local Earth image without a tile server. */
async function start() {
  const image = new Image();
  image.src = new URL('../../../examples/showcase/globe/public/earth.jpg', import.meta.url).href;
  await image.decode();
  const context = new OffscreenCanvas(WIDTH, HEIGHT).getContext('2d')!;
  context.drawImage(image, 0, 0, WIDTH, HEIGHT);
  const pixels = new Uint8Array(context.getImageData(0, 0, WIDTH, HEIGHT).data.buffer);
  const device = await webgpuAdapter.create({optionalFeatures: ['sampling-resource-table']});
  grid.onchange = () => void compare(device, pixels).catch(showError);
  await compare(device, pixels);
}

void start().catch(showError);
