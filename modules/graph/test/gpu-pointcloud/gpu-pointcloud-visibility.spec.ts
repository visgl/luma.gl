// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import type {Device} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  gpuPointCloudPick,
  readPointCloudPick,
  gpuPointCloudVisibility,
  type GPUPointCloudVisibilityResult
} from '@luma.gl/graph/gpu-pointcloud';
import {makeSpatialFixture, readIntegers} from '../spatial-test-utils';

/** Clip w equals world z. Near plane at 0.5, infinite far plane. */
const MATRIX = Float32Array.of(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, -0.5, 0);

/** Compare every map pixel and a dynamic query with an independent CPU disk oracle. */
async function checkVisibility(device: Device, strategy: 'auto' | 'portable') {
  const fixture = makeSpatialFixture(device);
  try {
    const cloud = new Float32Array(513 * 3);
    cloud.set([0, 0, 2, 0, 0, 1, 0, 0, 1]); // Farther point and an exact tie.
    cloud.set([0, 0, -1, 0, 0, 0.25], 3 * 3); // Behind the eye and before the near plane.
    cloud.set([NaN, 0, 1, 0, Infinity, 1], 5 * 3);
    cloud.set([-1.25, 0.75, 1, 0, 0, 0.5], 7 * 3); // Clipped disk and an excluded row.
    cloud.set([1.5, -1.5, 2], 512 * 3);
    const positions = fixture.view('float32x3', cloud, 4);
    const matrix = fixture.view('float32', MATRIX, 8);
    const pixel = fixture.view('uint32', Uint32Array.of(2, 2), 4);
    const indices = new Uint32Array(514).fill(3);
    indices.set([0, 2, 3, 4, 5, 6, 7, 999]);
    indices.set([1, 512], 512);
    const pointIndices = fixture.view('uint32', indices, 4);
    const pick = fixture.view('uint32', new Uint32Array(2), 8);
    const map = fixture.view('uint32', new Uint32Array(32), 16);
    const props = {
      positions: positions.view,
      pointIndices: pointIndices.view,
      viewProjectionMatrix: matrix.view,
      viewport: [4, 4] as const,
      pointRadius: 1,
      strategy
    };
    fixture.graph.add(gpuPointCloudPick, {
      ...props,
      id: 'pick',
      pixel: pixel.view,
      winners: pick.view
    });
    fixture.graph.add(gpuPointCloudVisibility, {...props, id: 'map', winners: map.view});
    for (const id of ['pick', 'map']) {
      expect(fixture.graph.getContribution<GPUPointCloudVisibilityResult>(id).strategy).toBe(
        strategy === 'auto' ? 'packed' : 'portable'
      );
    }
    await fixture.run(2);
    const expected = new Uint32Array(32).fill(0xffffffff);
    const depths = new Float32Array(expected.buffer);
    // Projected centers and depths after clipping, indexing and tie resolution.
    for (const [row, centerX, centerY, depth] of [
      [1, 2, 2, 0.5],
      [7, -0.5, 0.5, 0.5],
      [512, 3.5, 3.5, 0.75]
    ]) {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          if (Math.hypot(x + 0.5 - centerX, y + 0.5 - centerY) > 1) continue;
          const offset = 2 * (y * 4 + x);
          expected[offset] = row;
          depths[offset + 1] = depth;
        }
      }
    }
    expect(await readIntegers(map.buffer, 16)).toEqual([...expected]);
    expect(await readPointCloudPick(map.buffer, 16 + 8 * 10)).toEqual({index: 1, depth: 0.5});
    expect(await readPointCloudPick(map.buffer, 16 + 8 * 3)).toBeNull();
    expect(await readIntegers(pick.buffer, 8)).toEqual([...expected.slice(20, 22)]);
    pixel.buffer.write(Uint32Array.of(3, 3), 4);
    await fixture.run();
    expect(await readIntegers(pick.buffer, 8)).toEqual([...expected.slice(30)]);
    matrix.buffer.write(new Float32Array(16), 8);
    await fixture.run();
    expect(await readIntegers(map.buffer, 16)).toEqual([...expected.fill(0xffffffff)]);
    expect(await readIntegers(pick.buffer, 8)).toEqual([0xffffffff, 0xffffffff]);
  } finally {
    fixture.destroy();
  }
}

it('portable pick and visibility preserve source IDs across workgroups and camera updates', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) skip('WebGPU unavailable');
  await checkVisibility(device, 'portable');
});

it('packed atomic pick and visibility match CPU coverage', async ({skip}) => {
  if (!(await getWebGPUTestDevice('core'))) skip('WebGPU unavailable');
  const device = await webgpuAdapter.create({optionalFeatures: ['atomic-vec2u-min-max']});
  try {
    if (!device.features.has('atomic-vec2u-min-max')) skip('Packed atomics unavailable');
    await checkVisibility(device, 'auto');
  } finally {
    device.destroy();
  }
});

it('zero radius picks the containing pixel and clears empty clouds and out-of-range queries', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) skip('WebGPU unavailable');
  for (const length of [0, 1]) {
    const fixture = makeSpatialFixture(device);
    try {
      const positions = fixture.view('float32x3', Float32Array.of(0, 0, 0.5).slice(0, length * 3));
      const pixel = fixture.view('uint32', Uint32Array.of(1, 1));
      const winners = fixture.view('uint32', new Uint32Array(2));
      const viewProjectionMatrix = fixture.view('float32', MATRIX);
      fixture.graph.add(gpuPointCloudPick, {
        id: 'query',
        positions: positions.view,
        viewProjectionMatrix: viewProjectionMatrix.view,
        viewport: [2, 2],
        pixel: pixel.view,
        winners: winners.view
      });
      await fixture.run();
      expect(await readIntegers(winners.buffer)).toEqual(
        length ? [0, 0] : [0xffffffff, 0xffffffff]
      );
      pixel.buffer.write(Uint32Array.of(2, 1));
      await fixture.run();
      expect(await readIntegers(winners.buffer)).toEqual([0xffffffff, 0xffffffff]);
    } finally {
      fixture.destroy();
    }
  }
});
