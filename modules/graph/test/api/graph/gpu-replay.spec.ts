// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  inspectCompiledGPUGraph,
  runGPUGraphWithReport,
  GPUData,
  GPUVector,
  GPUGraph,
  gpuUpload,
  gpuDotProduct,
  type GPUGraphOperationLoweringContext,
  gpuExpression,
  gpuRender,
  cpuCallback
} from '@luma.gl/graph/api';
import {
  gpuSequence,
  gpuGather,
  gpuSegmentMap,
  gpuExtent,
  gpuInterleave
} from '@luma.gl/graph/gpu-primitives';
import {captureGraphWork} from './graph-performance';

/** Allocate a packed storage column that can also feed a draw or a copy. */
function column(
  device: Device,
  values: number[],
  usage = Buffer.STORAGE | Buffer.COPY_DST | Buffer.COPY_SRC | Buffer.VERTEX
) {
  return new GPUVector({
    name: 'column',
    format: 'float32',
    type: 'data',
    ownsData: true,
    data: [
      new GPUData({
        format: 'float32',
        length: values.length,
        buffer: device.createBuffer({
          data: new Float32Array(values),
          usage
        })
      })
    ]
  });
}

/** Read every float from a single packed buffer outside the measured execution. */
async function read(vector: GPUVector) {
  const bytes = await vector.data[0].buffer.readAsync();
  return Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(
    backend + ' persists row workloads with rotating inputs and caller targets',
    async ({skip}) => {
      const device = await getDevice();
      if (!device) return skip();
      const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
      graph.add(gpuUpload, {output: 'starts', format: 'uint32', data: new Uint32Array([0, 2])});
      graph.add(gpuSequence, {output: 'rows', length: 4, start: 0, step: 1});
      graph.add(gpuSegmentMap, {starts: 'starts', output: 'segments', length: 4});
      graph.add(gpuExpression, {output: 'indices', expression: 'segments.x'});
      graph.add(gpuGather, {input: 'values', indices: 'indices', output: 'gathered'});
      graph.add(gpuExpression, {output: 'result', expression: 'gathered + float32(rows)'});
      graph.add(gpuInterleave, {inputs: ['result', 'gathered'], output: 'pairs'});
      graph.add(gpuExtent, {input: 'pairs', output: 'bounds'});
      const compiled = graph.compile(device, {
        outputs: {
          result: {type: 'vector', format: 'float32'},
          bounds: {type: 'vector', format: 'float32x2'}
        }
      });
      const inputs = [column(device, [1, 2]), column(device, [3, 4]), column(device, [5, 6])];
      const targets = [column(device, [0, 0, 0, 0]), column(device, [0, 0, 0, 0])];
      try {
        const executable = compiled.instantiate({
          inputs: {values: inputs[0]},
          outputTargets: {result: targets[0]}
        });
        try {
          executable.execute();
          executable.resetStats();
          for (let frame = 0; frame < 6; frame++) {
            const index = frame % 3;
            const result = targets[frame % 2];
            const {counts} = await captureGraphWork(device, () => {
              executable.rebind({inputs: {values: inputs[index]}, outputTargets: {result}});
              executable.execute();
            });
            expect(counts).toMatchObject({
              commandCompilations: 0,
              bufferAllocations: 0,
              textureAllocations: 0,
              pipelineCreations: 0,
              submissions: 1
            });
            const start = index * 2 + 1;
            expect(await read(result)).toEqual([start, start + 1, start + 3, start + 4]);
            expect(await read(executable.outputs.bounds)).toEqual([
              start,
              start + 4,
              start,
              start + 1
            ]);
          }
          expect(executable.getStats()).toMatchObject({
            executionCount: 6,
            resourceRebindingCount: 6,
            commandGraphCompilationCount: 0,
            cpuReadbackCount: 0
          });
        } finally {
          executable.destroy();
        }
        expect(targets.every(target => !target.destroyed)).toBe(true);
      } finally {
        compiled.destroy();
        for (const vector of [...inputs, ...targets]) vector.destroy();
      }
    }
  );

  test(
    backend + ' opaque render factories remain per-invocation and explain the blocker',
    async ({skip}) => {
      const device = await getDevice();
      if (!device) return skip();
      let factories = 0;
      const graph = new GPUGraph();
      graph.add(gpuRender, {
        id: 'current-frame',
        createNodes: () => {
          factories++;
          return [];
        }
      });
      const compiled = graph.compile(device, {outputs: []});
      try {
        expect(() => compiled.instantiate({})).toThrow(/current-frame/);
        for (let index = 0; index < 2; index++) {
          const invocation = compiled.createInvocation({});
          try {
            expect(invocation.inspect().cacheReason).toContain('current-frame');
          } finally {
            invocation.destroy();
          }
        }
        expect(factories).toBe(2);
        expect(inspectCompiledGPUGraph(compiled).cache).toMatchObject({idle: 0, bypasses: 2});
      } finally {
        compiled.destroy();
      }
    }
  );
}

test('fixed loops preserve nested replay requirements for render inputs', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {positions: {type: 'vector', format: 'float32'}}});
  graph.loop({maximumIterations: 2}, body =>
    body.add(gpuRender, {
      id: 'draw',
      vectors: ['positions'],
      reusable: true,
      createNodes: () => []
    })
  );
  const compiled = graph.compile(device, {outputs: []});
  const positions = column(device, [1, 2], Buffer.STORAGE | Buffer.COPY_DST);
  try {
    const invocation = compiled.createInvocation({inputs: {positions}});
    try {
      expect(invocation.inspect().cacheReason).toContain(
        'Missing reusable buffer usage for positions'
      );
    } finally {
      invocation.destroy();
    }
  } finally {
    compiled.destroy();
    positions.destroy();
  }
});

test('copying a configured row step does not make a custom implementation reusable', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const step = gpuSequence.configure({output: 'rows', length: 2});
  let start = 1;
  const graph = new GPUGraph();
  graph.add({
    ...step,
    /** Select a different starting row on each lowering. */
    build(...args: Parameters<typeof step.build>) {
      gpuSequence.configure({output: 'rows', length: 2, start}).build(...args);
    }
  });
  const compiled = graph.compile<{rows: GPUVector}>(device, {outputs: ['rows']});
  try {
    for (start of [1, 7]) {
      const {rows} = await compiled.run({});
      try {
        const data = await rows.data[0].buffer.readAsync();
        expect(Array.from(new Int32Array(data.buffer, data.byteOffset, 2))).toEqual([
          start,
          start + 1
        ]);
      } finally {
        rows.destroy();
      }
    }
  } finally {
    compiled.destroy();
  }
});

test('custom ports derived from built-ins cannot inherit replay permission', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {configure: _configure, ...ports} = gpuDotProduct;
  let square = false;
  const custom = {
    ...ports,
    type: 'dynamic-product',
    /** Choose the second operand when lowering each invocation. */
    lowerWebGPU<Parameters>(
      context: GPUGraphOperationLoweringContext<Parameters>,
      bindings: Readonly<Record<string, string>>,
      id: string
    ) {
      gpuDotProduct.lowerWebGPU(
        context,
        {...bindings, right: square ? bindings['left'] : bindings['right']},
        id
      );
    }
  };
  const graph = new GPUGraph({
    inputs: {left: {type: 'vector', format: 'float32'}, right: {type: 'vector', format: 'float32'}}
  });
  graph.add(custom, {left: 'left', right: 'right', output: 'result'});
  const compiled = graph.compile<{result: GPUVector}>(device, {outputs: ['result']});
  const inputs = {left: column(device, [1, 2]), right: column(device, [3, 4])};
  try {
    for (const expected of [11, 5]) {
      const outputs = await compiled.run({inputs});
      try {
        expect(await read(outputs.result)).toEqual([expected]);
      } finally {
        outputs.result.destroy();
      }
      square = true;
    }
    expect(inspectCompiledGPUGraph(compiled).cache).toMatchObject({idle: 0, bypasses: 2});
    expect(() => compiled.instantiate({inputs})).toThrow(/dynamic-product/);
  } finally {
    compiled.destroy();
    inputs.left.destroy();
    inputs.right.destroy();
  }
});

test('changing host output shapes only rebuilds the affected computation', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'rows', format: 'float32', data: new Float32Array([1, 2, 3])});
  graph.add(gpuExpression, {output: 'scaled', expression: 'rows * 2'});
  let length = 1;
  graph.add(cpuCallback, {
    id: 'slice',
    inputs: {source: 'scaled'},
    outputs: {subset: {type: 'vector', format: 'float32'}},
    execute({inputs}) {
      const source = inputs['source'];
      if (typeof source === 'number') throw new Error('Expected vector');
      return {subset: new Float32Array(source.pack().slice(0, length))};
    }
  });
  graph.add(gpuExpression, {output: 'result', expression: 'subset + 1'});
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'vector', format: 'float32'}},
    maxCachedExecutables: 2
  });
  try {
    for (const [index, size] of [1, 2, 1].entries()) {
      length = size;
      const {outputs, report} = await runGPUGraphWithReport(compiled, {});
      try {
        const regions = report.stages.filter(
          stage =>
            stage.location === 'gpu' && stage.encoding.nodes.some(node => node.type === 'compute')
        );
        expect(regions.map(stage => stage.location === 'gpu' && stage.cacheStatus)).toEqual(
          index === 0 ? ['miss', 'miss'] : index === 1 ? ['hit', 'layout-change'] : ['hit', 'hit']
        );
        expect(await read(outputs.result)).toEqual([3, 5].slice(0, size));
      } finally {
        outputs.result.destroy();
      }
    }
  } finally {
    compiled.destroy();
  }
});
