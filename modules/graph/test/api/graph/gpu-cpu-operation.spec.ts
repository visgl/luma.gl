// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  inspectCompiledGPUGraph,
  runGPUGraphWithReport,
  explainGPUGraph,
  gpuUpload,
  CPUData,
  CPUVector,
  type GPUVector,
  GPUGraph,
  cpuCallback,
  gpuExpression
} from '@luma.gl/graph/api';
import {expect, test} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

test('GPUGraph CPU outputs resolve shapes per run and retain caller-owned results', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.addInput('count', {type: 'scalar', format: 'uint32'});
  graph.add(cpuCallback, {
    id: 'mesh',
    inputs: {count: 'count'},
    outputs: {
      positions: {type: 'vector', format: 'float32x2'},
      indices: {type: 'vector', format: 'uint32'}
    },
    execute({inputs}) {
      const count = inputs.count;
      if (typeof count !== 'number') throw new Error('Expected scalar');
      if (count === 7) throw new Error('CPU failure');
      return {
        positions: {
          chunks: [{values: new Float32Array(count * 2).fill(3)}, {values: new Float32Array(0)}]
        },
        indices: new Uint32Array(count)
      };
    }
  });
  graph.add(gpuExpression, {output: 'scaled', expression: 'positions * 2'});
  const compiled = graph.compile<Record<'positions' | 'scaled' | 'indices', GPUVector>>(device, {
    outputs: ['positions', 'scaled', 'indices']
  });
  try {
    expect(compiled.supportsCallerOwnedEncoding).toBe(false);
    expect(() => compiled.createInvocation({inputs: {count: 2}})).toThrow(
      'CPU operations require asynchronous run()'
    );
    const {outputs: first, report} = await runGPUGraphWithReport(compiled, {inputs: {count: 2}});
    expect(report.stages.map(stage => stage.location)).toEqual(['cpu', 'gpu', 'gpu', 'gpu']);
    expect(report.transfers.map(transfer => transfer.bytes)).toEqual([16, 8]);
    expect(report.cpuReadbackCount).toBe(0);
    try {
      await expect(compiled.run({inputs: {count: 7}})).rejects.toThrow('CPU failure');
      const second = await compiled.run({inputs: {count: 3}});
      try {
        expect(first.positions.length).toBe(2);
        expect(second.positions.length).toBe(3);
        expect(second.indices.length).toBe(3);
        expect(second.scaled.data.map(chunk => chunk.length)).toEqual([3, 0]);
        const bytes = await second.scaled.data[0].buffer.readAsync(0, 24);
        expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 6))).toEqual([
          6, 6, 6, 6, 6, 6
        ]);
      } finally {
        for (const vector of Object.values(second)) vector.destroy();
      }
    } finally {
      for (const vector of Object.values(first)) vector.destroy();
    }
  } finally {
    compiled.destroy();
  }
});

test('GPUGraph retains its executor while an async CPU callback is pending', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => {
    release = resolve;
  });
  const graph = new GPUGraph();
  graph.add(cpuCallback, {
    id: 'wait',
    inputs: {},
    outputs: {result: {type: 'vector', format: 'float32'}},
    async execute() {
      await pending;
      return {result: new Float32Array([9])};
    }
  });
  const compiled = graph.compile<Record<string, GPUVector>>(device);
  const running = compiled.run({});
  try {
    expect(() => compiled.destroy()).toThrow();
    await expect(compiled.run({})).rejects.toThrow();
  } finally {
    release();
  }
  const outputs = await running;
  outputs.result.destroy();
  compiled.destroy();
});

test('CPU output residency is captured at compile time', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.addInput('scale', {type: 'scalar', format: 'float32'});
  graph.add(gpuExpression, {output: 'result', expression: 'scale * 2'});
  const outputLocations: {result: 'cpu' | 'gpu'} = {result: 'cpu'};
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'scalar', format: 'float32'}},
    outputLocations
  });
  try {
    outputLocations.result = 'gpu';
    expect(compiled.supportsCallerOwnedEncoding).toBe(false);
    expect(() => compiled.createInvocation({inputs: {scale: 2}})).toThrow();
  } finally {
    compiled.destroy();
  }
});

test('keeps intermediate scalars on the GPU before terminal readback', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {scale: {type: 'scalar', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'first', expression: 'scale * 2'});
  graph.add(gpuExpression, {output: 'result', expression: 'first + 1'});
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'scalar', format: 'float32'}},
    outputLocations: {result: 'cpu'}
  });
  try {
    const {outputs, report} = await runGPUGraphWithReport(
      compiled,
      {inputs: {scale: 2}},
      {gpuTiming: true}
    );
    expect(outputs.result.length).toBe(1);
    expect(report.submissionCount).toBe(1);
    expect(report.transfers).toEqual([
      {name: 'result', direction: 'readback', bytes: 4, reason: 'CPU output'}
    ]);
  } finally {
    compiled.destroy();
  }
});

test('vector pipeline reports one upload and one terminal readback for CPU bindings', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'doubled', expression: 'values * 2'});
  graph.add(gpuExpression, {output: 'result', expression: 'doubled + 1'});
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'vector', format: 'float32'}},
    outputLocations: {result: 'cpu'}
  });
  const values = new CPUVector({
    format: 'float32',
    data: [new CPUData({format: 'float32', length: 3, buffer: new Float32Array([1, 2, 3]).buffer})]
  });
  try {
    const plan = inspectCompiledGPUGraph(compiled);
    expect(plan.stages).toHaveLength(1);
    expect(plan.transfers).toEqual([{name: 'result', direction: 'readback', reason: 'CPU output'}]);
    const {outputs, report} = await runGPUGraphWithReport(compiled, {inputs: {values}});
    expect(report.commandGraphCompilationCount).toBe(2);
    expect(report.uploadCount).toBe(1);
    expect(report.cpuReadbackCount).toBe(1);
    expect(report.transfers.map(transfer => transfer.bytes)).toEqual([12, 12]);
    expect(explainGPUGraph(plan)).toContain('readback result · CPU output');
    expect(explainGPUGraph(report)).toContain('readback result · 12 B · CPU output');
    expect(Array.from(new Float32Array(outputs.result.data[0].buffer))).toEqual([3, 5, 7]);
  } finally {
    compiled.destroy();
  }
});

test('explicit uploads and CPU barriers agree with the observed stage plan', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'rows', format: 'float32', data: new Float32Array([2, 3])});
  graph.add(gpuExpression, {output: 'scaled', expression: 'rows * 2'});
  graph.add(cpuCallback, {
    id: 'take',
    inputs: {source: 'scaled'},
    outputs: {subset: {type: 'vector', format: 'float32'}},
    execute({inputs}) {
      const source = inputs.source;
      if (typeof source === 'number') throw new Error('Expected vector');
      return {subset: new Float32Array([source.pack()[0]])};
    }
  });
  graph.add(gpuExpression, {output: 'result', expression: 'subset + 1'});
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'vector', format: 'float32'}},
    outputLocations: {result: 'cpu'}
  });
  try {
    const {outputs, report} = await runGPUGraphWithReport(compiled, {});
    expect(report.plan.stages.map(stage => stage.location)).toEqual(['gpu', 'cpu', 'gpu']);
    expect(report.plan.transfers.map(transfer => transfer.name)).toEqual([
      'rows',
      'scaled',
      'subset',
      'result'
    ]);
    expect(report.transfers.map(transfer => transfer.name)).toEqual([
      'rows',
      'scaled',
      'subset',
      'result'
    ]);
    expect(new Float32Array(outputs.result.data[0].buffer)[0]).toBe(5);
  } finally {
    compiled.destroy();
  }
});

test('mixed execution preserves constraints on internal vectors', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  for (const length of [2, 3]) {
    const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
    graph.compiler.vector('middle', 'float32', length, {chunkLengths: length === 3 ? [1, 2] : [2]});
    graph.add(gpuExpression, {output: 'middle', expression: 'values * 2'});
    graph.add(gpuExpression, {output: 'result', expression: 'middle + 1'});
    const compiled = graph.compile(device, {outputs: ['result'], outputLocations: {result: 'cpu'}});
    const values = new CPUVector({
      format: 'float32',
      data: [
        new CPUData({format: 'float32', length: 3, buffer: new Float32Array([1, 2, 3]).buffer})
      ]
    });
    try {
      await expect(compiled.run({inputs: {values}})).rejects.toThrow();
    } finally {
      compiled.destroy();
    }
  }
});
