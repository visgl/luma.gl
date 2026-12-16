// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  inspectCompiledGPUGraph,
  runGPUGraphWithReport,
  GPUGraph,
  type GPUSubgraph,
  gpuScalarLiteral,
  gpuCopy,
  gpuExpression,
  GPUData,
  GPUVector
} from '@luma.gl/graph/api';

function makeVector(device: Device) {
  return new GPUVector({
    type: 'data',
    name: 'positions',
    format: 'float32x2',
    ownsData: true,
    data: [[1, 2, 3, 4], [], [5, 6]].map(
      values =>
        new GPUData({
          format: 'float32x2',
          length: values.length / 2,
          buffer: device.createBuffer({
            data: new Float32Array(values.length ? values : [0, 0]),
            usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
          })
        })
    )
  });
}
async function read(vector: GPUVector): Promise<number[]> {
  return (
    await Promise.all(
      vector.data.map(async chunk => {
        if (!chunk.length) return [];
        const bytes = await chunk.buffer.readAsync(
          chunk.byteOffset,
          chunk.length * chunk.rowByteLength
        );
        return Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
      })
    )
  ).flat();
}
function makeGraph() {
  const graph = new GPUGraph();
  graph.addInput('factor', {type: 'scalar', format: 'float32'});
  graph.addState('positions', {type: 'vector', format: 'float32x2'});
  graph
    .add(gpuExpression, {output: 'next', expression: 'positions * factor'})
    .add(gpuCopy, {input: 'next', target: 'positions'})
    .add(gpuCopy, {input: 'positions', output: 'snapshot'});
  return graph;
}

test('one compiled program advances independent state instances and resets without readback', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const initial = makeVector(device);
  const compiled = makeGraph().compile(device, {outputs: ['positions']});
  const first = compiled.createState({positions: initial}, {copy: true});
  const second = compiled.createState({positions: initial}, {copy: true});
  try {
    const outputs = await compiled.run({inputs: {factor: 2}, state: first});
    expect(outputs.positions).toBe(first.values.positions);
    await compiled.run({inputs: {factor: 2}, state: first});
    await compiled.run({inputs: {factor: 3}, state: second});
    expect(await read(first.values.positions)).toEqual([4, 8, 12, 16, 20, 24]);
    expect(await read(second.values.positions)).toEqual([3, 6, 9, 12, 15, 18]);
    expect(await read(initial)).toEqual([1, 2, 3, 4, 5, 6]);
    first.reset({positions: initial});
    expect(await read(first.values.positions)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(first.values.positions.data.map(chunk => chunk.length)).toEqual([2, 0, 1]);
    // Plain maps remain supported and mutate only the explicitly borrowed vector.
    await compiled.run({inputs: {factor: 5}, state: {positions: initial}});
    expect(await read(initial)).toEqual([5, 10, 15, 20, 25, 30]);
  } finally {
    compiled.destroy();
    first.destroy();
    second.destroy();
    initial.destroy();
  }
});

test('caller encoder orders initialization, execution, reset and execution with one submission', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const initial = makeVector(device);
  const compiled = makeGraph().compile<{snapshot: GPUVector}>(device, {outputs: ['snapshot']});
  const encoder = device.createCommandEncoder();
  const submit = vi.spyOn(device, 'submit');
  const state = compiled.createState({positions: initial}, {copy: true, commandEncoder: encoder});
  const first = compiled.createInvocation({inputs: {factor: 2}, state});
  const second = compiled.createInvocation({inputs: {factor: 3}, state});
  try {
    first.encode(encoder);
    state.encodeReset(encoder, {positions: initial});
    second.encode(encoder);
    expect(submit).not.toHaveBeenCalled();
    device.submit(encoder.finish());
    expect(submit).toHaveBeenCalledTimes(1);
    submit.mockRestore();
    expect(await read(first.outputs.snapshot)).toEqual([2, 4, 6, 8, 10, 12]);
    expect(await read(second.outputs.snapshot)).toEqual([3, 6, 9, 12, 15, 18]);
    expect(await read(state.values.positions)).toEqual([3, 6, 9, 12, 15, 18]);
  } finally {
    submit.mockRestore();
    first.destroy();
    second.destroy();
    first.outputs.snapshot.destroy();
    second.outputs.snapshot.destroy();
    encoder.destroy();
    state.destroy();
    compiled.destroy();
    initial.destroy();
  }
});

test('borrowed state reset preserves integer bits and byte offsets', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const makeIntegerVector = (values: number[]) =>
    new GPUVector({
      type: 'data',
      format: 'uint32x2',
      ownsData: true,
      data: [
        new GPUData({
          format: 'uint32x2',
          length: 1,
          byteOffset: 4,
          buffer: device.createBuffer({
            data: new Uint32Array(values),
            usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
          })
        })
      ]
    });
  const source = makeIntegerVector([9, 0xffffffff, 0x80000001, 9]);
  const destination = makeIntegerVector([7, 0, 0, 7]);
  const graph = new GPUGraph();
  graph.addState('bits', {type: 'vector', format: 'uint32x2'});
  graph.add(gpuCopy, {input: 'bits', output: 'snapshot'});
  const compiled = graph.compile(device);
  const state = compiled.createState({bits: destination});
  try {
    state.reset({bits: source});
    const bytes = await destination.data[0].buffer.readAsync();
    expect(
      Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4))
    ).toEqual([7, 0xffffffff, 0x80000001, 7]);
    state.destroy();
    expect(destination.data[0].buffer.destroyed).toBe(false);
  } finally {
    state.destroy();
    compiled.destroy();
    source.destroy();
    destination.destroy();
  }
});

test('expression plans rebind chunks, scalar values and targets while outputs remain independent', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({
    inputs: {
      values: {type: 'vector', format: 'float32x2'},
      scale: {type: 'scalar', format: 'float32'}
    }
  });
  graph
    .add(gpuExpression, {output: 'scaled', expression: 'values * scale'})
    .add(gpuExpression, {output: 'result', expression: 'scaled + values'});
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'vector', format: 'float32x2'}}
  });
  const values = makeVector(device);
  const result = makeVector(device);
  try {
    const first = await runGPUGraphWithReport(compiled, {inputs: {values, scale: 2}});
    try {
      expect(first.report.commandGraphCompilationCount).toBe(1);
      const next = await runGPUGraphWithReport(compiled, {
        inputs: {values: first.outputs.result, scale: 3},
        outputTargets: {result}
      });
      expect(next.report.commandGraphCompilationCount).toBe(0);
      expect(next.outputs.result).toBe(result);
      expect(await read(result)).toEqual([12, 24, 36, 48, 60, 72]);
      expect(await read(first.outputs.result)).toEqual([3, 6, 9, 12, 15, 18]);
      const one = compiled.createInvocation({inputs: {values, scale: 1}});
      const two = compiled.createInvocation({inputs: {values, scale: 4}});
      try {
        expect(one.cacheStatus).toBe('hit');
        expect(two.cacheStatus).toBe('miss');
        const encoder = device.createCommandEncoder();
        try {
          one.encode(encoder);
          two.encode(encoder);
          device.submit(encoder.finish());
        } finally {
          encoder.destroy();
        }
        expect(await read(one.outputs.result)).toEqual([2, 4, 6, 8, 10, 12]);
        expect(await read(two.outputs.result)).toEqual([5, 10, 15, 20, 25, 30]);
      } finally {
        one.destroy();
        two.destroy();
        one.outputs.result.destroy();
        two.outputs.result.destroy();
      }
      compiled.clearCache();
    } finally {
      first.outputs.result.destroy();
    }
  } finally {
    compiled.destroy();
    values.destroy();
    result.destroy();
  }
});

test('fixed loops infer expression shapes once and advance persistent state each iteration', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.addState('positions', {type: 'vector', format: 'float32x2'});
  graph.loop({maximumIterations: 3}, body =>
    body
      .add(gpuExpression, {output: 'next', expression: 'positions * 2'})
      .add(gpuCopy, {input: 'next', target: 'positions'})
  );
  const compiled = graph.compile(device, {outputs: []});
  const positions = makeVector(device);
  try {
    await compiled.run({state: {positions}});
    expect(await read(positions)).toEqual([8, 16, 24, 32, 40, 48]);
  } finally {
    compiled.destroy();
    positions.destroy();
  }
});

test('conditional expression preserves initialized target when skipped', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  const value = graph.addInput('enabled', {type: 'scalar', format: 'uint32'});
  graph.addInput('positions', {type: 'vector', format: 'float32x2'});
  graph.if({id: 'condition', source: 'gpu', value}, body =>
    body.add(gpuExpression, {output: 'result', expression: 'positions * 2'})
  );
  const compiled = graph.compile(device, {outputs: ['result']});
  const positions = makeVector(device);
  const result = makeVector(device);
  try {
    await expect(compiled.run({inputs: {positions, enabled: 0}})).rejects.toThrow(/initialized/);
    for (const enabled of [0, 1, 0]) {
      await compiled.run({inputs: {positions, enabled}, outputTargets: {result}});
      if (enabled === 1) expect(await read(result)).toEqual([2, 4, 6, 8, 10, 12]);
    }
    expect(await read(result)).toEqual([2, 4, 6, 8, 10, 12]);
  } finally {
    compiled.destroy();
    result.destroy();
    positions.destroy();
  }
});

test('subgraphs inline with private names and recompile only after a layout change', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const affine: GPUSubgraph<{source: string; result: string}> = (scope, ports) => {
    const scaled = scope.localName('scaled');
    return scope
      .add(gpuExpression, {output: scaled, expression: ports.source + ' * 2'})
      .add(gpuExpression, {output: ports.result, expression: scaled + ' + 1'});
  };
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32x2'}}});
  graph
    .addSubgraph('first', affine, {source: 'values', result: 'next'})
    .addSubgraph('second', affine, {source: 'next', result: 'result'});
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'vector', format: 'float32x2'}}
  });
  const values = makeVector(device);
  const subset = new GPUVector({
    type: 'data',
    name: 'subset',
    format: 'float32x2',
    data: [values.data[0]],
    ownsData: false
  });
  try {
    expect(inspectCompiledGPUGraph(compiled).hierarchy?.map(operation => operation.id)).toEqual([
      'first',
      'second'
    ]);
    for (const input of [values, subset, subset]) {
      const {outputs, report} = await runGPUGraphWithReport(compiled, {inputs: {values: input}});
      try {
        expect((await read(outputs.result)).slice(0, 4)).toEqual([7, 11, 15, 19]);
        expect(report.submissionCount).toBe(1);
      } finally {
        outputs.result.destroy();
      }
    }
    const execution = compiled.createInvocation({inputs: {values}});
    expect(execution.cacheStatus).toBe('layout-change');
    execution.destroy();
    execution.outputs.result.destroy();
  } finally {
    compiled.destroy();
    subset.destroy();
    values.destroy();
  }
});

test('branch-local scalar writes do not initialize later reads', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  const value = graph.addInput('enabled', {type: 'scalar', format: 'uint32'});
  graph.addInput('positions', {type: 'vector', format: 'float32x2'});
  const scale = graph.compiler.scalar('scale', 'float32');
  graph.if({id: 'condition', source: 'gpu', value}, body =>
    body
      .add(gpuScalarLiteral, {output: scale, value: 2})
      .add(gpuExpression, {output: 'field', expression: 'positions * scale'})
  );
  graph.add(gpuExpression, {output: 'result', expression: 'positions * scale'});
  const compiled = graph.compile(device, {outputs: ['field', 'result']});
  const positions = makeVector(device);
  const field = makeVector(device);
  try {
    await expect(
      compiled.run({inputs: {positions, enabled: 0}, outputTargets: {field}})
    ).rejects.toThrow(/binding scale/);
  } finally {
    field.destroy();
    positions.destroy();
    compiled.destroy();
  }
});

test('executable holds state across fixed loops and chunk boundaries', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const initial = makeVector(device);
  const graph = new GPUGraph();
  graph.addInput('factor', {type: 'scalar', format: 'float32'});
  graph.addState('positions', {type: 'vector', format: 'float32x2'});
  graph.loop({maximumIterations: 2, id: 'advance'}, scope =>
    scope
      .add(gpuExpression, {output: 'next', expression: 'positions * factor'})
      .add(gpuCopy, {input: 'next', target: 'positions'})
  );
  const compiled = graph.compile(device, {outputs: ['positions']});
  const state = compiled.createState({positions: initial}, {copy: true});
  const executable = compiled.instantiate({inputs: {factor: 2}, state});
  try {
    expect(() => state.destroy()).toThrow();
    executable.execute();
    executable.execute({factor: 3});
    expect(await read(state.values.positions)).toEqual([36, 72, 108, 144, 180, 216]);
    expect(executable.outputs.positions).toBe(state.values.positions);
  } finally {
    executable.destroy();
    state.destroy();
    compiled.destroy();
    initial.destroy();
  }
});
