// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {QuerySet} from '@luma.gl/core/api';
import type {WebGPUDevice} from '@luma.gl/core/webgpu';

/** Average several passes per sample to reduce browser clock quantization. */
export const PASSES = 32;
/** Discard pipeline and driver warmup on each path. */
export const WARMUPS = 5;
/** Odd sample count gives one observed median. */
export const SAMPLES = 21;

/** Record one pass into the device's current command encoder. */
export type TileDraw = (queries?: QuerySet, firstQuery?: number) => number;

/** Milliseconds per pass, with missing or unresolved measurements left blank. */
export type TileTiming = {
  /** JavaScript encoding through queue submission. */
  cpu: number | null;
  /** Render-pass timestamp interval. */
  gpu: number | null;
};

/** Keep the unrounded values for ratios. Never report a speedup for a missing timer. */
export function speedup(baseline: number | null, candidate: number | null): number | null {
  return baseline && candidate && baseline > 0 && candidate > 0 ? baseline / candidate : null;
}

/** Preserve zero samples in the distribution but suppress a zero median. */
function median(samples: number[]): number | null {
  if (!samples.length) return null;
  const sorted = samples.sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return value > 0 ? value : null;
}

/** Use the whole batch span because consecutive passes can overlap on the GPU. */
export function gpuMilliseconds(timestamps: bigint[], passCount: number): number | null {
  const [start, firstEnd, lastStart, end] = timestamps;
  if (
    timestamps.length !== 4 ||
    firstEnd < start ||
    end < lastStart ||
    end < start ||
    passCount <= 0
  )
    return null;
  return Number(end - start) / 1e6 / passCount;
}

/** Measure uninstrumented encode and submit separately from GPU timestamp writes. */
async function sample(
  device: WebGPUDevice,
  draw: TileDraw,
  queries: QuerySet | undefined
): Promise<TileTiming> {
  const start = performance.now();
  for (let pass = 0; pass < PASSES; pass++) {
    draw();
    device.submit();
  }
  const cpu = (performance.now() - start) / PASSES;
  await device.handle.queue.onSubmittedWorkDone();
  if (!queries) return {cpu, gpu: null};
  draw(queries, 0);
  for (let pass = 1; pass < PASSES - 1; pass++) draw();
  draw(queries, 2);
  device.submit();
  return {cpu, gpu: gpuMilliseconds(await queries.readResults(), PASSES)};
}

/** Rotate path order and wait for each batch before timing the next one. */
export async function benchmarkTiles(
  device: WebGPUDevice,
  ordinary: TileDraw,
  layered: TileDraw,
  table?: TileDraw
) {
  using queries = device.features.has('timestamp-query')
    ? device.createQuerySet({type: 'timestamp', count: 4})
    : undefined;
  const paths = table ? [ordinary, layered, table] : [ordinary, layered];
  const samples = paths.map(() => ({cpu: [] as number[], gpu: [] as number[]}));
  await device.handle.queue.onSubmittedWorkDone();
  for (let round = 0; round < WARMUPS + SAMPLES; round++) {
    for (let offset = 0; offset < paths.length; offset++) {
      const index = (round + offset) % paths.length;
      const {cpu, gpu} = await sample(device, paths[index], queries);
      if (round < WARMUPS) continue;
      if (cpu !== null) samples[index].cpu.push(cpu);
      if (gpu !== null) samples[index].gpu.push(gpu);
    }
  }
  return samples.map(({cpu, gpu}) => ({
    cpu: median(cpu),
    gpu: gpu.length === SAMPLES ? median(gpu) : null
  }));
}
