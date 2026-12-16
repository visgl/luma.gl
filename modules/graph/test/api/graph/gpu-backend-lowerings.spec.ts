// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Buffer} from '@luma.gl/core/api';
import {
  runGPUGraphWithReport,
  type GPUGraphExecutionReport,
  type GPUGraphOperation,
  GPUData,
  GPUVector,
  GPUGraph,
  gpuCopy,
  gpuUpload,
  gpuExpression,
  gpuReduce
} from '@luma.gl/graph/api';

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(`${backend} preserves row chunks across repeated native graph copies`, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'source',
      format: 'float32',
      data: [new Float32Array([2, 5]), new Float32Array([7])]
    });
    graph.add(gpuCopy, {input: 'source', output: 'result'});
    const compiled = graph.compile(device, {
      outputs: {result: {type: 'vector', format: 'float32'}}
    });
    try {
      for (let iteration = 0; iteration < 2; iteration++) {
        const {outputs, report} = await runGPUGraphWithReport(compiled, {});
        try {
          expect(outputs.result.data.map(chunk => chunk.length)).toEqual([2, 1]);
          const values = await Promise.all(
            outputs.result.data.map(async chunk => {
              const bytes = await chunk.buffer.readAsync(0, chunk.length * 4);
              return Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, chunk.length));
            })
          );
          expect(values).toEqual([[2, 5], [7]]);
          expect(report.cpuReadbackCount).toBe(0);
          expect(
            report.stages.some(
              stage =>
                stage.location === 'gpu' &&
                stage.lowering.decisions.some(
                  decision => decision.lowering === backend + '-buffer-copy'
                )
            )
          ).toBe(true);
        } finally {
          outputs.result.destroy();
        }
      }
    } finally {
      compiled.destroy();
    }
  });
}
test('WebGL rejects unsupported definitions before allocating GPU resources', async ({skip}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {source: {type: 'vector', format: 'float32'}}});
  graph.add(gpuReduce, {id: 'total', input: 'source', output: 'sum', operation: 'sum'});
  expect(() => graph.compile(device)).toThrow(/total.*WebGL/);
});

function expectNativeWebGLExpression(report: GPUGraphExecutionReport): void {
  expect(report.cpuReadbackCount).toBe(0);
  expect(
    report.stages.some(
      stage =>
        stage.location === 'gpu' &&
        stage.lowering.decisions.some(decision => decision.lowering === 'webgl-transform-feedback')
    )
  ).toBe(true);
}

for (const [expression, evaluate] of [
  ['abs(source - 1)', (value: number) => Math.abs(value - 1)],
  ['sqrt(abs(source - 1))', (value: number) => Math.sqrt(Math.abs(value - 1))],
  ['pow(source, 2.5)', (value: number) => Math.pow(value, 2.5)],
  ['sin(source)', Math.sin],
  ['cos(source)', Math.cos],
  ['tan(source)', Math.tan],
  ['exp(source)', Math.exp],
  ['log(source)', Math.log]
] as const) {
  test(`WebGL evaluates ${expression} with transform feedback`, async ({skip}) => {
    const device = await getWebGLTestDevice();
    if (!device) return skip();
    const source = new Float32Array([0.25, 0.5, 1, 2]);
    const graph = new GPUGraph();
    graph.add(gpuUpload, {output: 'source', format: 'float32', data: source});
    graph.add(gpuExpression, {output: 'result', expression});
    const compiled = graph.compile(device, {
      outputs: {result: {type: 'vector', format: 'float32'}}
    });
    try {
      const {outputs, report} = await runGPUGraphWithReport(compiled, {});
      try {
        expectNativeWebGLExpression(report);
        const bytes = await outputs.result.data[0].buffer.readAsync(0, source.byteLength);
        const actual = new Float32Array(bytes.buffer, bytes.byteOffset, source.length);
        source.forEach((value, index) => {
          // Software WebGL trigonometric approximations can differ by up to 0.0002 here.
          const precision = [Math.sin, Math.cos, Math.tan].includes(evaluate) ? 3 : 4;
          expect(actual[index]).toBeCloseTo(evaluate(value), precision);
        });
      } finally {
        outputs.result.destroy();
      }
    } finally {
      compiled.destroy();
    }
  });
}

test('WebGL schedules copies around a native transform feedback expression', async ({skip}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'source', format: 'float32', data: new Float32Array([1, -2, 3])});
  graph.add(gpuExpression, {output: 'scaled', expression: 'source * 2 + 1'});
  graph.add(gpuCopy, {input: 'scaled', output: 'result'});
  const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'float32'}}});
  try {
    const {outputs, report} = await runGPUGraphWithReport(compiled, {});
    try {
      const bytes = await outputs.result.data[0].buffer.readAsync(0, 12);
      expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 3))).toEqual([3, -3, 7]);
      expectNativeWebGLExpression(report);
    } finally {
      outputs.result.destroy();
    }
  } finally {
    compiled.destroy();
  }
});

for (const operation of ['copy', 'expression'] as const) {
  test(`WebGL rebinds cached vector ${operation} inputs using only the required flags`, async ({
    skip
  }) => {
    const device = await getWebGLTestDevice();
    if (!device) return skip();
    const graph = new GPUGraph({inputs: {source: {type: 'vector', format: 'float32'}}});
    if (operation === 'copy') graph.add(gpuCopy, {input: 'source', output: 'scaled'});
    else graph.add(gpuExpression, {output: 'scaled', expression: 'source * 2'});
    const compiled = graph.compile(device, {
      outputs: {scaled: {type: 'vector', format: 'float32'}}
    });
    try {
      for (const value of [1, 9]) {
        const source = new GPUVector({
          type: 'data',
          name: 'source',
          format: 'float32',
          ownsData: true,
          data: [
            new GPUData({
              format: 'float32',
              length: 2,
              buffer: device.createBuffer({
                usage: Buffer.STORAGE | (operation === 'copy' ? Buffer.COPY_SRC : Buffer.VERTEX),
                data: new Float32Array([value, value + 1])
              })
            })
          ]
        });
        try {
          const {outputs, report} = await runGPUGraphWithReport(compiled, {inputs: {source}});
          try {
            const bytes = await outputs.scaled.data[0].buffer.readAsync(0, 8);
            const factor = operation === 'copy' ? 1 : 2;
            expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 2))).toEqual([
              value * factor,
              (value + 1) * factor
            ]);
            if (operation === 'expression') expectNativeWebGLExpression(report);
            else expect(report.cpuReadbackCount).toBe(0);
            expect(report.commandGraphCompilationCount).toBe(value === 1 ? 1 : 0);
          } finally {
            outputs.scaled.destroy();
          }
        } finally {
          source.destroy();
        }
      }
    } finally {
      compiled.destroy();
    }
  });
}

test('fixed ports select the supplied backend without a global registry', async ({skip}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const vector = {type: 'vector', format: 'float32'} as const;
  const operation = {
    type: 'copy-port',
    inputs: {source: vector},
    outputs: {result: {...vector, capacityLike: 'source'}},
    lowerWebGPU() {
      throw new Error('Unexpected WebGPU dispatch');
    },
    lowerWebGL(context, bindings, id) {
      const source = context.resolveVector(bindings['source']).data[0];
      const destination = context.resolveVector(bindings['result']).data[0];
      context.graph.add({command: 'copyRows', id, source, destination});
    }
  } as const satisfies GPUGraphOperation;
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'source', format: 'float32', data: new Float32Array([42])});
  graph.add(operation, {source: 'source', result: 'result'});
  const compiled = graph.compile(device, {outputs: {result: vector}});
  try {
    const outputs = await compiled.run({});
    try {
      const bytes = await outputs.result.data[0].buffer.readAsync(0, 4);
      expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(42);
    } finally {
      outputs.result.destroy();
    }
  } finally {
    compiled.destroy();
  }
});

test('WebGL evaluates strided rows into a borrowed target without overwriting padding', async ({
  skip
}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const vector = (data: number[]) =>
    new GPUVector({
      type: 'data',
      format: 'float32',
      ownsData: true,
      data: [
        new GPUData({
          format: 'float32',
          length: 2,
          byteOffset: 4,
          byteStride: 8,
          buffer: device.createBuffer({
            data: new Float32Array(data),
            usage: Buffer.STORAGE | Buffer.VERTEX | Buffer.COPY_SRC | Buffer.COPY_DST
          })
        })
      ]
    });
  const source = vector([1, 4, 2, 5, 3]);
  const result = vector([6, 0, 7, 0, 8]);
  const graph = new GPUGraph({
    inputs: {
      source: {type: 'vector', format: 'float32'},
      scale: {type: 'scalar', format: 'float32'}
    }
  });
  graph.add(gpuExpression, {output: 'result', expression: 'source * scale'});
  const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'float32'}}});
  try {
    for (const scale of [2, 3]) {
      const run = await runGPUGraphWithReport(compiled, {
        inputs: {source, scale},
        outputTargets: {result}
      });
      expectNativeWebGLExpression(run.report);
      expect(run.outputs.result).toBe(result);
      const bytes = await result.data[0].buffer.readAsync();
      expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 5))).toEqual([
        6,
        4 * scale,
        7,
        5 * scale,
        8
      ]);
    }
  } finally {
    compiled.destroy();
    source.destroy();
    result.destroy();
  }
});

test('WebGL rejects an explicitly sized vector result for a scalar expression', async ({skip}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.compiler.scalar('scale', 'float32');
  graph.compiler.vector('output', 'float32', 5, {chunkLengths: [2, 3]});
  graph.add(gpuExpression, {output: 'output', expression: 'scale+1'});
  expect(() => graph.compile(device)).toThrow(/Incompatible operation result/);
});
