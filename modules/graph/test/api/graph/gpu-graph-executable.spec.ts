// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUGraph, GPUVector, GPUData, gpuExpression} from '@luma.gl/graph/api';

/** Supply distinct physical buffers with the same logical layout. */
function vector(device: Device, values: number[]) {
  return new GPUVector({
    name: 'values',
    type: 'data',
    format: 'float32',
    ownsData: true,
    data: [
      new GPUData({
        format: 'float32',
        length: values.length,
        buffer: device.createBuffer({
          data: new Float32Array(values),
          usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
        })
      })
    ]
  });
}

/** Read after the measured interval. */
async function read(value: GPUVector) {
  const bytes = await value.data[0].buffer.readAsync(0, 4);
  return new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0];
}

/** Two independently updatable scalars in one packed source. */
function compile(device: Device, fuseExpressions = true) {
  const graph = new GPUGraph({
    inputs: {
      values: {type: 'vector', format: 'float32'},
      scale: {type: 'scalar', format: 'float32'},
      bias: {type: 'scalar', format: 'float32'}
    }
  });
  graph
    .add(gpuExpression, {output: 'scaled', expression: 'values * scale'})
    .add(gpuExpression, {output: 'result', expression: 'scaled + bias'});
  return graph.compile(device, {
    outputs: {result: {type: 'vector', format: 'float32'}},
    fuseExpressions,
    maxCachedExecutables: 0
  });
}

for (const fused of [true, false]) {
  test(
    'persistent execution reuses resources and atomically changes bindings, fusion ' + fused,
    async ({skip}) => {
      const device = await getWebGPUTestDevice();
      if (!device) return skip();
      const compiled = compile(device, fused);
      const values = vector(device, [2]);
      const replacement = vector(device, [3]);
      const target = vector(device, [0]);
      const incompatible = vector(device, [4, 5]);
      const executable = compiled.instantiate({inputs: {values, scale: 1, bias: 1}});
      const original = executable.outputs.result;
      try {
        expect(executable.inspect().executionMode).toBe('persistent');
        expect(executable.getStats().commandGraphCompilationCount).toBe(1);
        compiled.clearCache();
        executable.execute();
        expect(await read(original)).toBe(3);
        executable.resetStats();
        const allocations = vi.spyOn(device, 'createBuffer');
        const textures = vi.spyOn(device, 'createTexture');
        const pipelines = vi.spyOn(device, 'createComputePipeline');
        const submissions = vi.spyOn(device, 'submit');
        const serialize = vi.spyOn(JSON, 'stringify');
        try {
          for (let index = 0; index < 10; index++) executable.execute();
          executable.update({scale: 0.1, bias: 4});
          executable.execute();
          executable.execute({scale: 0.1});
          expect(allocations).not.toHaveBeenCalled();
          expect(textures).not.toHaveBeenCalled();
          expect(pipelines).not.toHaveBeenCalled();
          expect(submissions).toHaveBeenCalledTimes(12);
          expect(
            serialize.mock.calls.some(
              ([argument]) => Array.isArray(argument) && argument[0]?.[0] === 'values'
            )
          ).toBe(false);
        } finally {
          serialize.mockRestore();
          allocations.mockRestore();
          textures.mockRestore();
          pipelines.mockRestore();
          submissions.mockRestore();
        }
        expect(executable.outputs.result).toBe(original);
        expect(await read(original)).toBeCloseTo(4.2);
        expect(executable.getStats()).toMatchObject({
          executionCount: 12,
          submissionCount: 12,
          commandGraphCompilationCount: 0,
          cpuReadbackCount: 0,
          parameterWriteCount: 1,
          parameterBytesWritten: 8,
          residentOutputBytes: 4
        });
        expect(() => executable.update({scale: 8, bias: NaN})).toThrow();
        expect(() =>
          executable.rebind({inputs: {values: replacement}, outputTargets: {result: incompatible}})
        ).toThrow();
        expect(() => executable.rebind({outputTargets: {result: values}})).toThrow();
        executable.execute();
        expect(await read(original)).toBeCloseTo(4.2);
        executable.rebind({inputs: {values: replacement}, outputTargets: {result: target}});
        executable.execute({scale: 2});
        expect(executable.outputs.result).toBe(target);
        expect(await read(target)).toBe(10);
        expect(executable.getStats().resourceRebindingCount).toBe(1);
        executable.destroy();
        expect(original.data[0].buffer.destroyed).toBe(true);
        expect(target.data[0].buffer.destroyed).toBe(false);
        expect(() => executable.execute()).toThrow();
      } finally {
        executable.destroy();
        compiled.destroy();
        for (const resource of [values, replacement, target, incompatible]) resource.destroy();
      }
    }
  );
}

test('rebind updates inputs selected as outputs only after validation', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'result', expression: 'values * 2'});
  const compiled = graph.compile(device, {
    outputs: {
      values: {type: 'vector', format: 'float32'},
      result: {type: 'vector', format: 'float32'}
    }
  });
  const values = vector(device, [2]);
  const replacement = vector(device, [3]);
  const incompatible = vector(device, [4, 5]);
  const executable = compiled.instantiate({inputs: {values}});
  try {
    expect(executable.outputs.values).toBe(values);
    expect(() => executable.rebind({inputs: {values: incompatible}})).toThrow();
    expect(executable.outputs.values).toBe(values);
    executable.rebind({inputs: {values: replacement}});
    expect(executable.outputs.values).toBe(replacement);
    executable.execute();
    expect(await read(executable.outputs.result)).toBe(6);
  } finally {
    executable.destroy();
    compiled.destroy();
    values.destroy();
    replacement.destroy();
    incompatible.destroy();
  }
});

test('recorded parameter revisions survive intervening submissions and abandoned command buffers', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const compiled = compile(device);
  const values = vector(device, [3]);
  const first = vector(device, [0]);
  const second = vector(device, [0]);
  const executable = compiled.instantiate({
    inputs: {values, scale: 1, bias: 1},
    outputTargets: {result: first}
  });
  const encoder = device.createCommandEncoder();
  try {
    executable.encode(encoder);
    executable.update({scale: 2});
    executable.rebind({outputTargets: {result: second}});
    executable.encode(encoder);
    const pending = encoder.finish();
    expect(executable.getStats().submissionCount).toBe(0);
    executable.execute({scale: 4});
    expect(await read(second)).toBe(13);
    device.submit(pending);
    expect(await read(first)).toBe(4);
    expect(await read(second)).toBe(7);
    const allocate = vi.spyOn(device, 'createBuffer');
    try {
      for (let index = 0; index < 8; index++) {
        const abandoned = device.createCommandEncoder();
        executable.update({scale: index});
        executable.encode(abandoned);
        if (index % 2) abandoned.finish().destroy();
        else abandoned.destroy();
      }
      expect(allocate).not.toHaveBeenCalled();
    } finally {
      allocate.mockRestore();
    }
    executable.execute();
    expect(await read(second)).toBe(22);
  } finally {
    encoder.destroy();
    executable.destroy();
    compiled.destroy();
    values.destroy();
    first.destroy();
    second.destroy();
  }
});

test('fused explicit declarations drop private storage before import resolution', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  for (const name of ['input', 'middle', 'result']) graph.compiler.vector(name, 'float32', 1);
  graph
    .add(gpuExpression, {output: 'middle', expression: 'input * 2'})
    .add(gpuExpression, {output: 'result', expression: 'middle + 1'});
  const compiled = graph.compile<{result: GPUVector}>(device, {
    outputs: ['result'],
    fuseExpressions: true
  });
  const input = vector(device, [3]);
  try {
    const executable = compiled.instantiate({input});
    try {
      executable.execute();
      expect(await read(executable.outputs.result)).toBe(7);
    } finally {
      executable.destroy();
    }
    const result = await compiled.run({input});
    try {
      expect(await read(result.result)).toBe(7);
    } finally {
      result.result.destroy();
    }
  } finally {
    compiled.destroy();
    input.destroy();
  }
});
