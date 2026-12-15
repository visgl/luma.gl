// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {it, expect} from 'vitest';

import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  WIDTH,
  HEIGHT,
  renderTiles,
  uploadTiles
} from '../../../../../test/bench/bindless-tiles/render-tiles';

/** Distinct row, column and local coordinates expose swaps, flips and seams. */
function makePixels(): Uint8Array {
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++)
    for (let x = 0; x < WIDTH; x++) {
      pixels.set([x % 256, y, (x >> 6) + 8 * (y >> 6), 255], (y * WIDTH + x) * 4);
    }
  return pixels;
}

it('renders independent imagery tiles with ordinary bindings and optional table slots', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip('WebGPU unavailable');
  const expected = makePixels();
  const tiles = uploadTiles(device, expected, 64);
  try {
    for (const preferTable of [false, true]) {
      const {pixels, draws, bindless} = await renderTiles(device, tiles, preferTable);
      expect(bindless).toBe(preferTable && device.features.has('sampling-resource-table'));
      expect(draws).toBe(bindless ? 1 : 32);
      expect(pixels.length).toBe(expected.length);
      expect(pixels.findIndex((value, index) => value !== expected[index])).toBe(-1);
    }
  } finally {
    for (const tile of tiles) tile.destroy();
  }
});
