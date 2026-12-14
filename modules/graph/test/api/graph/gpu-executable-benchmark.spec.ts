// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {WebGPUBuffer} from '@luma.gl/core/webgpu';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUGraph, GPUData, GPUVector, gpuExpression} from '@luma.gl/graph/api';

/** Dense physical partitions shared between all five implementations. */
function makeColumn(device: Device, chunks: number, value: number) {
  return new GPUVector({
    name: 'column',
    type: 'data',
    format: 'float32',
    ownsData: true,
    data: Array.from(
      {length: chunks},
      () =>
        new GPUData({
          format: 'float32',
          length: 1024,
          buffer: device.createBuffer({
            data: new Float32Array(1024).fill(value),
            usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
          })
        })
    )
  });
}

/** Raw WebGPU baseline with a prebuilt pipeline and bind groups for each input set. */
function makeNative(
  device: GPUDevice,
  inputs: GPUVector[],
  targets: GPUVector[],
  independent: boolean
) {
  const module = device.createShaderModule({
    code: `
 @group(0) @binding(0) var<storage,read> values:array<f32>;
 @group(0) @binding(1) var<storage,read_write> result:array<f32>;
 @group(0) @binding(2) var<uniform> scale:f32;
 @compute @workgroup_size(64) fn main(@builtin(global_invocation_id) index:vec3u){
 result[index.x]=values[index.x]*scale;
 }`
  });
  const pipeline = device.createComputePipeline({
    layout: 'auto',
    compute: {module, entryPoint: 'main'}
  });
  const parameter = device.createBuffer({
    size: 4,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
  });
  const data = new Float32Array(1);
  const groups = inputs.map(input =>
    targets.flatMap((target, index) =>
      target.data.map((chunk, partition) => {
        const source = index && !independent ? targets[index - 1] : input;
        const inputBuffer = source.data[partition].buffer;
        const outputBuffer = chunk.buffer;
        if (!(inputBuffer instanceof WebGPUBuffer) || !(outputBuffer instanceof WebGPUBuffer))
          throw new Error('Expected fixed WebGPU buffers');
        return device.createBindGroup({
          layout: pipeline.getBindGroupLayout(0),
          entries: [inputBuffer.handle, outputBuffer.handle, parameter].map((buffer, binding) => ({
            binding,
            resource: {buffer}
          }))
        });
      })
    )
  );
  return {
    execute(index: number, scale: number) {
      data[0] = scale;
      device.queue.writeBuffer(parameter, 0, data);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      for (const group of groups[index]) {
        pass.setBindGroup(0, group);
        pass.dispatchWorkgroups(16);
      }
      pass.end();
      device.queue.submit([encoder.finish()]);
    },
    destroy() {
      parameter.destroy();
    }
  };
}

/** Host distribution in milliseconds. Timing is never a correctness assertion. */
function distribution(samples: number[]) {
  samples.sort((left, right) => left - right);
  return {
    median: samples[Math.floor(samples.length / 2)],
    p95: samples[Math.ceil(samples.length * 0.95) - 1]
  };
}

for (const [scenario, operations, chunks] of [
  ['scale', 1, 1],
  ['pair', 2, 1],
  ['chain', 20, 1],
  ['independent', 100, 1],
  ['partitioned', 2, 4],
  ['rotating', 2, 1]
] as const) {
  test('compare persistent and native WebGPU submissions for ' + scenario, async ({
    skip,
    annotate
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const independent = scenario === 'independent';
    const inputs = [makeColumn(device, chunks, 2), makeColumn(device, chunks, 3)];
    const targets = Array.from({length: operations}, () => makeColumn(device, chunks, 0));
    const graph = new GPUGraph({
      inputs: {
        values: {type: 'vector', format: 'float32'},
        scale: {type: 'scalar', format: 'float32'}
      }
    });
    const names = targets.map((_, index) => 'step' + index);
    for (const [index, output] of names.entries()) {
      const source = index && !independent ? names[index - 1] : 'values';
      graph.add(gpuExpression, {output, expression: source + ' * scale'});
    }
    const outputs = independent ? names : names.slice(-1);
    const outputTargets = Object.fromEntries(
      outputs.map(name => [name, targets[names.indexOf(name)]])
    );
    try {
      for (const strategy of ['native', 'uncached', 'cached', 'persistent', 'fused']) {
        // Clear the sentinel so an earlier strategy cannot mask a missing dispatch.
        for (const target of Object.values(outputTargets))
          for (const chunk of target.data) chunk.buffer.write(new Float32Array([0]));
        // Two alternating pairs exercise reuse and rebinding without collecting timing samples.
        const measure = process.env.LUMA_TEST_BROWSER_BENCHMARKS === 'true';
        const batchCount = measure ? 23 : 1;
        const batchSize = measure && operations < 20 ? 32 : 4;
        const start = performance.now();
        const native =
          strategy === 'native'
            ? makeNative(device.handle, inputs, targets, independent)
            : undefined;
        const program = native
          ? undefined
          : graph.compile(device, {
              outputs,
              maxCachedExecutables: strategy === 'uncached' ? 0 : 1,
              fuseExpressions: strategy === 'fused'
            });
        const compiledAt = performance.now();
        const executable =
          strategy === 'persistent' || strategy === 'fused'
            ? program!.instantiate({inputs: {values: inputs[0], scale: 1}, outputTargets})
            : undefined;
        const ready = performance.now();
        const samples: number[] = [];
        try {
          // Warm each strategy and alternate exact binary factors. Avoid a readback in the timed loop.
          for (let batch = 0; batch < batchCount; batch++) {
            const beginning = performance.now();
            for (let iteration = 0; iteration < batchSize; iteration++) {
              const index = scenario === 'rotating' ? iteration % 2 : 0;
              const scale = iteration % 2 ? 0.5 : 1;
              if (native) native.execute(index, scale);
              else if (executable) {
                if (scenario === 'rotating') executable.rebind({inputs: {values: inputs[index]}});
                executable.execute({scale});
              } else await program!.run({inputs: {values: inputs[index], scale}, outputTargets});
            }
            if (batch >= 3) samples.push((performance.now() - beginning) / batchSize);
            await device.handle.queue.onSubmittedWorkDone();
          }
          const expected =
            (scenario === 'rotating' ? 3 : 2) * 0.5 ** (independent ? 1 : operations);
          for (const chunk of Object.values(outputTargets).flatMap(target => target.data)) {
            const bytes = await chunk.buffer.readAsync(0, 4);
            expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(expected);
          }
          const stats = executable?.getStats();
          if (stats)
            expect(stats).toMatchObject({
              commandGraphCompilationCount: 1,
              executionCount: batchCount * batchSize,
              submissionCount: batchCount * batchSize
            });
          if (!measure) continue;
          const summary = JSON.stringify({
            scenario,
            strategy,
            setupMs: compiledAt - start,
            instantiateMs: executable ? ready - compiledAt : undefined,
            hostMs: distribution(samples),
            stats
          });
          await annotate(summary);
          console.info(summary);
        } finally {
          executable?.destroy();
          program?.destroy();
          native?.destroy();
        }
      }
    } finally {
      for (const column of [...inputs, ...targets]) column.destroy();
    }
  }, 120000);
}
