// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {expect, test} from 'vitest';
import {DrawCommandBuffer} from '../../../src/api/graph/commands/draw-command-buffer';
import {GPUCommandGraph} from '../../../src/api/graph/commands/gpu-command-graph';
import {GPUBucketPartition} from '../../../src/api/scene/gpu-bucket-partition';
import {GPURowSelection} from '../../../src/api/scene/gpu-row-selection';

// Run with `yarn test-browser-benchmarks`. Compares one K-bucket partition pass against one
// stable GPURowSelection per bucket, for 1M rows and 3 buckets.
const ROW_COUNT = 1_000_000;
const BUCKET_COUNT = 3;
const ENCODINGS_PER_SUBMISSION = 20;
const WARMUP_SUBMISSIONS = 3;
const MEASURED_SUBMISSIONS = 10;

type Strategy = 'partition-keys' | 'partition-thresholds' | 'row-selection-per-bucket';

test('GPUBucketPartition against one GPURowSelection per bucket', async ({skip, annotate}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();

  // Rough LOD mix from the instance LOD study: most rows far, few near, some rejected.
  const keys = new Uint32Array(ROW_COUNT);
  const metrics = new Float32Array(ROW_COUNT);
  let state = 7;
  for (let row = 0; row < ROW_COUNT; row++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const value = state / 0x100000000;
    const key = value < 0.5 ? 3 : value < 0.97 ? 0 : value < 0.999 ? 1 : 2;
    keys[row] = key;
    metrics[row] = key === 3 ? -1 : key === 0 ? 1 : key === 1 ? 5 : 20;
  }
  const expectedCounts = [0, 1, 2].map(bucket => keys.filter(key => key === bucket).length);

  const results: Record<string, unknown>[] = [];
  for (const strategy of [
    'partition-keys',
    'partition-thresholds',
    'row-selection-per-bucket'
  ] as Strategy[]) {
    const run = createRun(device, strategy, keys, metrics);
    try {
      const samples: number[] = [];
      for (
        let submission = 0;
        submission < WARMUP_SUBMISSIONS + MEASURED_SUBMISSIONS;
        submission++
      ) {
        const start = performance.now();
        const commandEncoder = device.createCommandEncoder({id: `${strategy}-${submission}`});
        for (let encoding = 0; encoding < ENCODINGS_PER_SUBMISSION; encoding++) {
          run.compiled.encode(commandEncoder, {parameters: undefined});
        }
        device.submit(commandEncoder.finish());
        await device.handle.queue.onSubmittedWorkDone();
        if (submission >= WARMUP_SUBMISSIONS) {
          samples.push((performance.now() - start) / ENCODINGS_PER_SUBMISSION);
        }
      }
      expect(await run.readCounts(), `${strategy} counts`).toEqual(expectedCounts);
      samples.sort((first, second) => first - second);
      results.push({
        strategy,
        rowCount: ROW_COUNT,
        bucketCount: BUCKET_COUNT,
        nodeCount: run.compiled.stats.nodeOrder.length,
        millisecondsPerEncoding: {
          minimum: samples[0],
          median: samples[Math.floor(samples.length / 2)],
          maximum: samples[samples.length - 1]
        }
      });
    } finally {
      run.destroy();
    }
  }
  const summary = JSON.stringify(results);
  await annotate(summary);
  console.info(summary);
}, 300_000);

function createRun(device: Device, strategy: Strategy, keys: Uint32Array, metrics: Float32Array) {
  const graph = new GPUCommandGraph(device, {id: strategy});
  const buffers: Buffer[] = [];
  const importBuffer = (id: string, props: {data?: ArrayBufferView; byteLength?: number}) => {
    const buffer = device.createBuffer({
      ...props,
      usage: Buffer.STORAGE | Buffer.COPY_DST | Buffer.COPY_SRC
    });
    buffers.push(buffer);
    return graph.importBuffer({id, byteLength: buffer.byteLength, usage: buffer.usage}, buffer);
  };
  const commands = new DrawCommandBuffer(device, {
    type: 'draw',
    commands: Array.from({length: BUCKET_COUNT}, () => ({vertexCount: 6, instanceCount: 0}))
  });
  const records = commands.importToGraph(graph);
  const counts = Array.from(
    {length: BUCKET_COUNT},
    (_, bucket) => records.getCommand(bucket).instanceCount
  );
  const outputs = Array.from({length: BUCKET_COUNT}, (_, bucket) =>
    graph.createDataView(importBuffer(`output-${bucket}`, {byteLength: ROW_COUNT * 4}), {
      format: 'uint32',
      length: ROW_COUNT
    })
  );

  if (strategy === 'row-selection-per-bucket') {
    for (let bucket = 0; bucket < BUCKET_COUNT; bucket++) {
      const mask = Uint32Array.from(keys, key => (key === bucket ? 1 : 0));
      graph.add(
        new GPURowSelection({
          id: `selection-${bucket}`,
          mask: graph.createDataView(importBuffer(`mask-${bucket}`, {data: mask}), {
            format: 'uint32',
            length: ROW_COUNT
          }),
          indices: outputs[bucket],
          count: counts[bucket]
        })
      );
    }
  } else if (strategy === 'partition-keys') {
    graph.add(
      new GPUBucketPartition({
        keys: graph.createDataView(importBuffer('keys', {data: keys}), {
          format: 'uint32',
          length: ROW_COUNT
        }),
        outputs,
        counts
      })
    );
  } else {
    graph.add(
      new GPUBucketPartition({
        metrics: graph.createDataView(importBuffer('metrics', {data: metrics}), {
          format: 'float32',
          length: ROW_COUNT
        }),
        thresholds: graph.createDataView(
          importBuffer('thresholds', {data: new Float32Array([2, 10])}),
          {format: 'float32', length: 2}
        ),
        outputs,
        counts
      })
    );
  }
  const compiled = graph.compile();
  return {
    compiled,
    readCounts: async () => {
      const bytes = await commands.buffer.readAsync(0, BUCKET_COUNT * 16);
      const words = new Uint32Array(bytes.buffer, bytes.byteOffset, BUCKET_COUNT * 4);
      return Array.from({length: BUCKET_COUNT}, (_, bucket) => words[bucket * 4 + 1]);
    },
    destroy: () => {
      compiled.destroy();
      commands.destroy();
      for (const buffer of buffers) buffer.destroy();
    }
  };
}
