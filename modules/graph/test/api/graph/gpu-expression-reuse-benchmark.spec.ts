// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  runGPUGraphWithReport,
  GPUGraph,
  GPUData,
  GPUVector,
  gpuExpression
} from '@luma.gl/graph/api';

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
            const {report} = await runGPUGraphWithReport(compiled, {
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
              const execution = compiled.createInvocation({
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

/** Sample host wall time separately from synchronized timestamp measurements. */
test('compare fusion, residency and layout across cold and warm submissions', async ({
  skip,
  annotate
}) => {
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
  for (const length of [1024, 262144])
    for (const chunks of [1, 4]) {
      const partitions = Array.from({length: chunks}, () =>
        createVector(device, 'values', length / chunks)
      );
      const values = new GPUVector({
        name: 'values',
        type: 'data',
        format: 'float32',
        ownsData: false,
        data: partitions.flatMap(part => part.data)
      });
      try {
        for (const location of ['gpu', 'cpu'] as const)
          for (const fuseExpressions of [false, true]) {
            const compiled = graph.compile(device, {
              outputs: {result: {type: 'vector', format: 'float32'}},
              outputLocations: {result: location},
              fuseExpressions
            });
            try {
              for (const cold of [true, false]) {
                const wall: number[] = [];
                const preparation: number[] = [];
                const encoding: number[] = [];
                const gpu: number[] = [];
                let dispatches = 0;
                for (let sample = 0; sample < 15; sample++) {
                  if (cold) compiled.clearCache();
                  const profile = sample >= 12;
                  const {outputs, report} = await runGPUGraphWithReport(
                    compiled,
                    {inputs: {values, scale: sample}},
                    {gpuTiming: profile}
                  );
                  try {
                    const stage = report.stages[0];
                    if (stage.location !== 'gpu') throw new Error('Expected GPU stage');
                    expect(report.commandGraphCompilationCount).toBe(cold ? 1 : 0);
                    expect(report.cpuReadbackCount).toBe(location === 'cpu' ? 1 : 0);
                    dispatches = stage.lowering.nodes.filter(
                      node => node.nodeType === 'compute'
                    ).length;
                    expect(dispatches).toBe(chunks * (fuseExpressions ? 1 : 2));
                    if (profile) {
                      if (stage.timings?.gpuTimeMilliseconds !== undefined)
                        gpu.push(stage.timings.gpuTimeMilliseconds);
                    } else if (sample >= 2) {
                      wall.push(report.elapsedMilliseconds);
                      preparation.push(stage.preparationMilliseconds);
                      encoding.push(stage.encoding.cpuEncodeTimeMilliseconds);
                    }
                    // Verify the final partition outside the graph's measured time.
                    if (sample === 11) {
                      const output = outputs.result;
                      if (output instanceof GPUVector) {
                        const last = output.data[chunks - 1];
                        const bytes = await last.buffer.readAsync(last.byteOffset, 4);
                        expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(
                          sample + 1
                        );
                      } else {
                        const last = output.data[chunks - 1];
                        expect(new Float32Array(last.buffer, last.byteOffset, 1)[0]).toBe(
                          sample + 1
                        );
                      }
                    }
                  } finally {
                    if (outputs.result instanceof GPUVector) outputs.result.destroy();
                  }
                }
                const summary = JSON.stringify({
                  length,
                  chunks,
                  location,
                  fuseExpressions,
                  cold,
                  dispatches,
                  samples: wall.length,
                  wallMs: median(wall),
                  prepareMs: median(preparation),
                  encodeMs: median(encoding),
                  gpuMs: gpu.length ? median(gpu) : null
                });
                console.info(summary);
                await annotate(summary);
              }
            } finally {
              compiled.destroy();
            }
          }
      } finally {
        values.destroy();
        for (const part of partitions) part.destroy();
      }
    }
}, 120000);
