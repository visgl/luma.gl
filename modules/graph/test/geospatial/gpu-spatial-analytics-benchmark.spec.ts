// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {WebGPUDevice} from '@luma.gl/core/webgpu';
import {
  createMapTarget,
  createSpatialAnalytics,
  makeBatches,
  initial,
  edited,
  type Polygon
} from './spatial-analytics-fixture';

/** Workload shapes repeat the public locations, preserving their relative density. */
const REPETITIONS = 64;
/** Exclude the first four complete rounds from all distributions. */
const WARMUPS = 4;
/** Use the same sample count and nearest-rank estimator in every case. */
const ROUNDS = 40;

/** Wait for the last producer, aggregation and map draw before ending the sample. */
async function measure(device: WebGPUDevice, run: () => void) {
  await device.handle.queue.onSubmittedWorkDone();
  const start = performance.now();
  run();
  await device.handle.queue.onSubmittedWorkDone();
  return performance.now() - start;
}

/** Report raw observations so noisy tails remain inspectable. */
function report(name: string, samples: number[]) {
  const sorted = [...samples].sort((left, right) => left - right);
  console.info(
    'SPATIAL_RESULT ' +
      JSON.stringify({
        name,
        rows: 418 * REPETITIONS,
        rounds: ROUNDS,
        p50: sorted[Math.ceil(ROUNDS / 2) - 1],
        p95: sorted[Math.ceil(ROUNDS * 0.95) - 1],
        samples
      })
  );
}

/** Compare resident and rebuilt GPU results after timing. */
async function compareResults(
  first: ReturnType<typeof createSpatialAnalytics>,
  second: ReturnType<typeof createSpatialAnalytics>
) {
  expect(await first.totals.readAsync()).toEqual(await second.totals.readAsync());
  for (const [index, batch] of first.batches.entries()) {
    expect(await batch.commands.buffer.readAsync()).toEqual(
      await second.batches[index].commands.buffer.readAsync()
    );
    const mask = await batch.visible.readAsync();
    const reference = await second.batches[index].visible.readAsync();
    expect(mask.length).toBe(reference.length);
    expect(mask.every((value, row) => value === reference[row])).toBe(true);
  }
}

/** Run a full reconstruction from Arrow and the matching resident transition in alternating order. */
async function benchmark(device: WebGPUDevice) {
  const original = makeBatches(false, REPETITIONS);
  const replacement = makeBatches(true, REPETITIONS);
  const changed = [original[0], replacement[1], original[2]];
  const primary = createMapTarget(device, 256);
  const resized = createMapTarget(device, 512);
  const job = createSpatialAnalytics(device, original);
  const frameSamples: number[] = [];
  const samples = {
    polygon: [] as number[],
    batch: [] as number[],
    target: [] as number[],
    recompute: [] as number[]
  };
  const rebuildSamples: number[] = [];
  try {
    console.info(
      'SPATIAL_DEVICE ' +
        JSON.stringify({
          browser: navigator.userAgent,
          adapter: device.adapterInfo.vendor + ' ' + device.adapterInfo.architecture
        })
    );
    for (let round = -WARMUPS; round < ROUNDS; round++) {
      const useReplacement = round % 2 === 0;
      const polygon: Polygon = useReplacement ? edited : initial;
      const priorPolygon: Polygon = useReplacement ? initial : edited;
      const sources = useReplacement ? changed : original;
      const priorSources = useReplacement ? original : changed;
      const target = useReplacement ? resized : primary;
      const priorTarget = useReplacement ? primary : resized;
      let rebuilt: ReturnType<typeof createSpatialAnalytics> | undefined;
      try {
        // Reset the retained path outside the measured interval. Each transition ends on the same data.
        const modes: ('rebuild' | keyof typeof samples)[] = [
          'rebuild',
          'recompute',
          'polygon',
          'batch',
          'target'
        ];
        for (const mode of Math.floor(round / 2) % 2 === 0 ? modes : modes.reverse()) {
          if (mode === 'rebuild') {
            let startup = 0;
            const elapsed = await measure(device, () => {
              const start = performance.now();
              const input = makeBatches(useReplacement, REPETITIONS);
              startup = performance.now() - start;
              rebuilt = createSpatialAnalytics(device, input);
              rebuilt.run(input, polygon, target);
            });
            if (round >= 0) {
              frameSamples.push(elapsed);
              rebuildSamples.push(elapsed - startup);
            }
          } else {
            job.run(
              mode === 'batch' ? priorSources : sources,
              mode === 'polygon' ? priorPolygon : polygon,
              mode === 'target' ? priorTarget : target
            );
            const elapsed = await measure(device, () =>
              job.run(sources, polygon, target, mode === 'recompute')
            );
            if (round >= 0) samples[mode].push(elapsed);
          }
        }
        if (!rebuilt) throw new Error('Missing full rebuild');
        await compareResults(job, rebuilt);
      } finally {
        rebuilt?.destroy();
      }
    }
    report('prepare-arrow-and-rebuild', frameSamples);
    report('rebuild-from-arrow', rebuildSamples);
    report('resident-recompute', samples.recompute);
    report('polygon-edit', samples.polygon);
    report('replace-middle-batch', samples.batch);
    report('change-render-target', samples.target);
  } finally {
    job.destroy();
    resized.destroy();
    primary.destroy();
  }
}

test('regional analytics from Arrow to an indirect map', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!(device instanceof WebGPUDevice)) return skip();
  await benchmark(device);
}, 120000);
