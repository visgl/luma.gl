// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {speedup, gpuMilliseconds} from '../../../../../test/bench/bindless-tiles/timing';
import {it, expect} from 'vitest';

import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  WIDTH,
  HEIGHT,
  compareTiles,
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

it('renders independent imagery tiles with ordinary bindings, array layers and optional table slots', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip('WebGPU unavailable');
  const expected = makePixels();
  const tiles = uploadTiles(device, expected, 64);
  try {
    const {reference, array, selected, bindless} = await compareTiles(device, tiles, false);
    expect(bindless).toBe(device.features.has('sampling-resource-table'));
    expect(reference.draws).toBe(32);
    expect(array.draws).toBe(1);
    expect(selected.draws).toBe(bindless ? 1 : 32);
    for (const {pixels} of [reference, array, selected]) {
      expect(pixels.length).toBe(expected.length);
      expect(pixels.findIndex((value, index) => value !== expected[index])).toBe(-1);
    }
  } finally {
    for (const tile of tiles) tile.destroy();
  }
});

it('counts overlapping GPU time once and suppresses invalid speedups', () => {
  expect(gpuMilliseconds([0n, 3000000n, 1000000n, 4000000n], 2)).toBe(2);
  expect(gpuMilliseconds([3n, 1n, 4n, 6n], 2)).toBeNull();
  expect(speedup(2, 0.5)).toBe(4);
  expect(speedup(0.5, 2)).toBe(0.25);
  expect(speedup(null, 1)).toBeNull();
  expect(speedup(1, 0)).toBeNull();
});
