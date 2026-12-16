// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUCommandGraph} from '@luma.gl/graph/api';
import {spatialCase} from '../api/graph/gpu-module-interop-cases';
import {captureGraphWork} from '../api/graph/graph-performance';
import {
  createSpatialAnalytics,
  createMapTarget,
  makeBatches,
  makeBatch,
  regions,
  initial,
  edited,
  type Polygon
} from './spatial-analytics-fixture';

/** Read only after submitting all projection, analytical and draw commands. */
async function readWords(buffer: Buffer) {
  const bytes = await buffer.readAsync();
  return Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
}

/** Independent rectangle oracle. Both outer and inner ring boundaries are included. */
function includesPoint(horizontal: number | null, vertical: number, polygon: Polygon) {
  if (horizontal === null || Math.abs(horizontal) > 180 || Math.abs(vertical) > 90) return false;
  const [left, bottom, right, top, holeLeft, holeBottom, holeRight, holeTop] = polygon;
  return (
    horizontal >= left &&
    horizontal <= right &&
    vertical >= bottom &&
    vertical <= top &&
    !(
      horizontal > holeLeft &&
      horizontal < holeRight &&
      vertical > holeBottom &&
      vertical < holeTop
    )
  );
}

/** Check every source flag, stable ID, grouped total and offscreen pixel. */
async function verify(
  device: Device,
  job: ReturnType<typeof createSpatialAnalytics>,
  sources: ReturnType<typeof makeBatches>,
  polygon: Polygon,
  target: ReturnType<typeof createMapTarget>
) {
  const totals = regions.map(() => 0);
  const width = target.texture.width;
  const expectedPixels = new Set<number>();
  for (const [index, batch] of job.batches.entries()) {
    const source = sources[index];
    const ids: number[] = [];
    const flags: number[] = [];
    for (let row = 0; row < source.numRows; row++) {
      const longitude = source.getChild('longitude')!.get(row);
      const latitude = source.getChild('latitude')!.get(row)!;
      const match = includesPoint(longitude, latitude, polygon);
      flags.push(Number(match));
      if (match) {
        ids.push(source.getChild('id')!.get(row)!);
        totals[source.getChild('region')!.get(row)!]++;
        const x = Math.floor(((longitude! / 256 + 1) * width) / 2);
        const y = Math.floor(((1 - (latitude * 2) / 256) * width) / 2);
        expectedPixels.add(y * width + x);
      }
    }
    expect(await readWords(batch.visible)).toEqual(flags);
    expect(await readWords(batch.overflow)).toEqual([0]);
    expect((await readWords(batch.commands.buffer))[1]).toBe(ids.length);
    expect((await readWords(batch.labels)).slice(0, ids.length)).toEqual(ids);
  }
  expect(await readWords(job.totals)).toEqual(totals);
  const readback = device.createBuffer({
    byteLength: width * width * 4,
    usage: Buffer.MAP_READ | Buffer.COPY_DST
  });
  try {
    target.texture.readBuffer({width, height: width}, readback);
    const pixels = await readWords(readback);
    expect(
      pixels.findIndex(
        (color, index) => color !== (expectedPixels.has(index) ? 0xff0000ff : 0xff000000)
      )
    ).toBe(-1);
  } finally {
    readback.destroy();
  }
}

test(spatialCase, async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const sources = makeBatches();
  const replacement = makeBatches(true)[1];
  const changed = [sources[0], replacement, sources[2]];
  const firstTarget = createMapTarget(device, 64);
  const secondTarget = createMapTarget(device, 128);
  const job = createSpatialAnalytics(device, sources);
  try {
    for (const [input, polygon, target, projected, selected] of [
      [sources, initial, firstTarget, [0, 1, 2], [0, 1, 2]],
      [sources, edited, firstTarget, [], [0, 1, 2]],
      [changed, edited, firstTarget, [1], [1]],
      [changed, edited, secondTarget, [], []],
      [sources, initial, firstTarget, [1], [0, 1, 2]]
    ] as const) {
      const work = await captureGraphWork(device, () => job.run(input, polygon, target));
      expect(work.result).toEqual({projected, selected});
      expect(work.counts).toMatchObject({
        submissions: 1,
        draws: 3,
        commandCompilations: 0,

        bufferAllocations: 0,
        textureAllocations: 0,
        copyCommands: selected.length,
        deviceCopyBytes: selected.length * 8
      });
      if (!selected.length) expect(work.counts.dispatches).toBe(0);
      await verify(device, job, input, polygon, target);
    }
  } finally {
    job.destroy();
    secondTarget.destroy();
    firstTarget.destroy();
  }
});

test('polygon selection keeps boundaries, excludes holes and rejects null and out-of-domain rows', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const sources = [
    makeBatch([
      [-100, 5, 0, 9],
      [20, 5, 1, 9],
      [1, 1, 1, 4],
      [null, 30, 0, 8],
      [300, 30, 1, 6],
      [25, 25, 0, 9]
    ])
  ];
  const job = createSpatialAnalytics(device, sources);
  const target = createMapTarget(device, 64);
  try {
    job.run(sources, edited, target);
    await verify(device, job, sources, edited, target);
    expect(() => job.run(makeBatches(), edited, target)).toThrow(/layout/);
    expect(() => job.run([makeBatches()[0]], edited, target)).toThrow(/layout/);
    expect(job.run(sources, edited, target)).toEqual({projected: [], selected: []});
    await verify(device, job, sources, edited, target);
    const empty: Polygon = [-179, -88, -170, -70, -177, -85, -175, -82];
    job.run(sources, empty, target);
    await verify(device, job, sources, empty, target);
  } finally {
    job.destroy();
    target.destroy();
  }
});

test('resize retains unchanged slots, rolls back partial allocations and merges beyond one pass', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const original = makeBatches();
  const middle = makeBatch([
    [45, 30, 0, 18],
    [60, 20, 1, 19]
  ]);
  const resized = [original[0], middle, original[2]];
  const target = createMapTarget(device, 64);
  const job = createSpatialAnalytics(device, original);
  try {
    job.run(original, initial, target);
    const prior = [...job.batches];
    const allocate = device.createBuffer.bind(device);
    const allocated: Buffer[] = [];
    const failure = vi.spyOn(device, 'createBuffer').mockImplementation(options => {
      if (allocated.length === 4) throw new Error('injected allocation failure');
      const buffer = allocate(options);
      allocated.push(buffer);
      return buffer;
    });
    try {
      expect(() => job.resize(resized)).toThrow(/injected/);
    } finally {
      failure.mockRestore();
    }
    expect(allocated).toHaveLength(4);
    expect(allocated.every(buffer => buffer.destroyed)).toBe(true);
    expect(job.run(original, initial, target)).toEqual({projected: [], selected: []});
    await verify(device, job, original, initial, target);
    // Fail after the replacement batch has compiled but before the old reduction is retired.
    const compile = GPUCommandGraph.prototype.compile;
    const staged = vi.spyOn(device, 'createBuffer');
    const mergeFailure = vi
      .spyOn(GPUCommandGraph.prototype, 'compile')
      .mockImplementation(function (this: GPUCommandGraph, options) {
        if (this.id === 'spatial-merge') throw new Error('injected merge failure');
        return compile.call(this, options);
      });
    try {
      expect(() => job.resize(resized)).toThrow(/injected merge/);
      // The first allocation is the replacement's coordinate buffer, owned by that batch.
      expect(staged.mock.results[0].value.destroyed).toBe(true);
    } finally {
      mergeFailure.mockRestore();
      staged.mockRestore();
    }
    expect(
      prior.every((batch, index) => batch === job.batches[index] && !batch.visible.destroyed)
    ).toBe(true);
    expect(job.run(original, initial, target)).toEqual({projected: [], selected: []});
    await verify(device, job, original, initial, target);
    job.resize(resized);
    expect(job.batches[0]).toBe(prior[0]);
    expect(job.batches[2]).toBe(prior[2]);
    expect(prior[1].visible.destroyed).toBe(true);
    const change = await captureGraphWork(device, () => job.run(resized, initial, target));
    expect(change.result).toEqual({projected: [1], selected: [1]});
    expect(change.counts).toMatchObject({deviceCopyBytes: 8, submissions: 1, bufferAllocations: 0});
    await verify(device, job, resized, initial, target);
    // A new object with the same layout still needs an upload, without recompiling the merge.
    const sameLayout = [
      original[0],
      makeBatch([
        [0, 0, 0, 20],
        [70, 40, 1, 21]
      ]),
      original[2]
    ];
    const reuse = await captureGraphWork(device, () => {
      job.resize(sameLayout);
      return job.run(sameLayout, initial, target);
    });
    expect(reuse.result).toEqual({projected: [1], selected: [1]});
    expect(reuse.counts).toMatchObject({
      commandCompilations: 0,
      bufferAllocations: 0,
      deviceCopyBytes: 8
    });
    await verify(device, job, sameLayout, initial, target);
    const expanded = [
      ...resized,
      ...Array.from({length: device.limits.maxStorageBuffersPerShaderStage - 3}, (_, index) =>
        makeBatch([[45, 30, 0, index]])
      )
    ];
    job.resize(expanded);
    job.run(expanded, initial, target);
    await verify(device, job, expanded, initial, target);
    job.run(expanded, edited, target);
    await verify(device, job, expanded, edited, target);
    const retired = job.batches.slice(resized.length);
    job.resize(resized);
    expect(retired.every(batch => batch.visible.destroyed)).toBe(true);
    const shrink = await captureGraphWork(device, () => job.run(resized, edited, target));
    expect(shrink.result).toEqual({projected: [], selected: []});
    expect(shrink.counts).toMatchObject({dispatches: 1, copyCommands: 0, submissions: 1});
    await verify(device, job, resized, edited, target);
  } finally {
    job.destroy();
    target.destroy();
  }
}, 60000);
