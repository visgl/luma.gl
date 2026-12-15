// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {webgpuAdapter, type WebGPUDevice} from '@luma.gl/core/webgpu';
import {WIDTH, HEIGHT, compareTiles, uploadTiles} from './render-tiles';

import {speedup, PASSES, WARMUPS, SAMPLES} from './timing';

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

/** Display time in milliseconds and isolate missing or below-resolution measurements. */
function format(value: number | null, ratio = false) {
  return value === null ? '—' : ratio ? value.toFixed(2) + '×' : value.toFixed(4);
}

/** Display the selected verified frames without repeating the benchmark. */
function displayResult(result: Awaited<ReturnType<typeof compareTiles>>) {
  const {reference, array, selected, bindless} = result;
  display('#reference', reference.pixels);
  display('#array', array.pixels);
  document.querySelector('#layers')!.textContent =
    `${array.draws} draw · ${reference.draws} layers`;
  display('#candidate', selected.pixels);
  document.querySelector('#ordinary')!.textContent = `${reference.draws} draws`;
  document.querySelector('#strategy')!.textContent = bindless
    ? 'Resource table'
    : 'Bind group fallback';
  document.querySelector('#draws')!.textContent = bindless
    ? `1 draw · ${reference.draws + 1} slots`
    : `${selected.draws} draws`;
}

/** Time every grid, checking both readbacks before publishing its row. */
async function compare(device: WebGPUDevice, pixels: Uint8Array) {
  const button = document.querySelector('button')!;
  const body = document.querySelector('tbody')!;
  grid.disabled = true;
  button.disabled = true;
  body.replaceChildren();
  const results = new Map<string, Awaited<ReturnType<typeof compareTiles>>>();
  try {
    for (const option of Array.from(grid.options)) {
      const tiles = uploadTiles(device, pixels, Number(option.value));
      try {
        status.textContent = `Measuring ${tiles.length} tiles…`;
        const result = await compareTiles(device, tiles);
        const {reference, array, selected, timings} = result;
        const mismatch = pixels.findIndex(
          (value, index) =>
            value !== reference.pixels[index] ||
            value !== array.pixels[index] ||
            value !== selected.pixels[index]
        );
        if (mismatch !== -1) throw new Error('Pixel mismatch at byte ' + mismatch);
        results.set(option.value, result);
        displayResult(result);
        const [baseline, layered, table] = timings;
        const row = body.insertRow();
        row.insertCell().textContent = String(tiles.length);
        for (const metric of ['cpu', 'gpu'] as const) {
          const first = baseline[metric];
          row.insertCell().textContent = format(first);
          for (const path of [layered, table]) {
            const second = path?.[metric] ?? null;
            row.insertCell().textContent = format(second);
            row.insertCell().textContent = format(speedup(first, second), true);
          }
        }
      } finally {
        for (const tile of tiles) tile.destroy();
      }
    }
    grid.onchange = () => displayResult(results.get(grid.value)!);
    displayResult(results.get(grid.value)!);
    grid.disabled = false;
    status.textContent =
      (device.features.has('sampling-resource-table')
        ? 'All three grids match the source on all three paths.'
        : 'Resource tables unavailable. Per-tile and array results match the source.') +
      (device.features.has('timestamp-query') ? '' : ' GPU timestamps unavailable.');
  } finally {
    button.disabled = false;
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
  const device = await webgpuAdapter.create({
    optionalFeatures: ['sampling-resource-table', 'timestamp-query']
  });
  document.querySelector('button')!.onclick = () => void compare(device, pixels).catch(showError);
  document.querySelector('#method')!.textContent =
    `Median of ${SAMPLES} rounds after ${WARMUPS} warmups, ${PASSES} passes per sample. CPU includes encoding and submission. GPU spans the first pass start to the last pass end in one submission. Both show milliseconds per pass. Upload, setup and readback are excluded.`;
  await compare(device, pixels);
}

void start().catch(showError);
