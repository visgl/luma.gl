// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUGraph, GPUData, GPUVector, gpuExpression} from '@luma.gl/graph/api';

/** Use the same input, output target and shader for both scheduling paths. */
function createVector(device: Device, name: string, length: number) {
  return new GPUVector({
    type: 'data',
    name,
    format: 'float32',
    ownsData: true,
    data: [
      new GPUData({
        format: 'float32',
        length,
        buffer: device.createBuffer({
          data: new Float32Array(length).fill(1),
          usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
        })
      })
    ]
  });
}

/** Median of a batch of samples. Absolute performance is device dependent. */
function median(samples: number[]) {
  return samples.sort((left, right) => left - right)[Math.floor(samples.length / 2)];
}

test('measure command compilation versus warm expression preparation', async ({skip, annotate}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({
    inputs: {
      values: {type: 'vector', format: 'float32'},
      scale: {type: 'scalar', format: 'float32'}
    }
  });
  graph
    .add(gpuExpression, {output: 'scaled', expression: 'values * scale'})
    .add(gpuExpression, {output: 'result', expression: 'scaled + 1'});
  const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'float32'}}});
  try {
    for (const length of [1024, 262144]) {
      const values = createVector(device, 'values', length);
      const result = createVector(device, 'result', length);
      const cold: number[] = [];
      const warm: number[] = [];
      try {
        for (let iteration = 0; iteration < 35; iteration++) {
          compiled.clearCache();
          for (const reuse of [false, true]) {
            const scale = iteration * 2 + Number(reuse);
            const {report} = await compiled.runWithReport({
              inputs: {values, scale},
              outputTargets: {result}
            });
            const stage = report.stages[0];
            if (stage.location !== 'gpu') throw new Error('Expected a GPU stage');
            expect(report.commandGraphCompilationCount).toBe(reuse ? 0 : 1);
            // Measure batches so timer quantization cannot turn individual hits into zeroes.
            const start = performance.now();
            for (let sample = 0; sample < 20; sample++) {
              if (!reuse) compiled.clearCache();
              const execution = compiled.prepare({
                inputs: {values, scale},
                outputTargets: {result}
              });
              execution.destroy();
            }
            if (iteration >= 5) (reuse ? warm : cold).push((performance.now() - start) / 20);
            const bytes = await result.data[0].buffer.readAsync(0, 4);
            expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(scale + 1);
          }
        }
        const summary = JSON.stringify({
          length,
          samples: warm.length,
          coldMedianMilliseconds: median(cold),
          warmMedianMilliseconds: median(warm)
        });
        await annotate(summary);
        console.info(summary);
      } finally {
        values.destroy();
        result.destroy();
      }
    }
  } finally {
    compiled.destroy();
  }
}, 60000);
