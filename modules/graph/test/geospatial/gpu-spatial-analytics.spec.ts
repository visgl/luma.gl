// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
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
