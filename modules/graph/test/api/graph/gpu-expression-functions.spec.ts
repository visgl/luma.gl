// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {parse} from '@math.gl/sql/expressions';
import {
  GPUData,
  GPUVector,
  GPUGraph,
  gpuExpression,
  gpuExpressionWebGPU,
  gpuExpressionFromAST,
  gpuExpressionFromASTWebGPU,
  validateGPUGraph
} from '@luma.gl/graph/api';

import type {GPUExpressionFormat} from '../../../src/api/graph/expressions/gpu-expression-operation';

const arrays = {float32: Float32Array, sint32: Int32Array, uint32: Uint32Array};
function makeVector(
  device: Device,
  values: number[][],
  format: GPUExpressionFormat = 'float32'
): GPUVector {
  return new GPUVector({
    type: 'data',
    name: 'test',
    format,
    ownsData: true,
    data: values.map(
      chunk =>
        new GPUData({
          buffer: device.createBuffer({
            data: new arrays[format](chunk.length ? chunk : [0]),
            usage: Buffer.STORAGE | Buffer.VERTEX | Buffer.COPY_SRC | Buffer.COPY_DST
          }),
          format,
          length: chunk.length
        })
    )
  });
}
async function readVector(vector: GPUVector): Promise<number[]> {
  return (
    await Promise.all(
      vector.data.map(async chunk => {
        if (!chunk.length) return [];
        const data = await chunk.buffer.readAsync(chunk.byteOffset, chunk.length * 4);
        return Array.from(
          new arrays[vector.format as GPUExpressionFormat](
            data.buffer,
            data.byteOffset,
            chunk.length
          )
        );
      })
    )
  ).flat();
}

for (const backend of ['webgl', 'webgpu'] as const) {
  const getDevice = backend === 'webgl' ? getWebGLTestDevice : getWebGPUTestDevice;
  test(`${backend} selects expression parsers and backends before fusion`, async () => {
    const device = await getDevice();
    if (!device) return;
    const graph = new GPUGraph({inputs: {input: {type: 'vector', format: 'float32'}}});
    graph.add(gpuExpressionFromAST, {output: 'double', expression: parse('input * 2')});
    graph.add(gpuExpression, {output: 'plusOne', expression: 'double + 1'});
    const input = makeVector(device, [[1, 3]]);
    try {
      const compiled = graph.compile<{plusOne: GPUVector}>(device, {fuseExpressions: true});
      try {
        const {plusOne} = await compiled.run({inputs: {input}});
        try {
          expect(await readVector(plusOne)).toEqual([3, 7]);
        } finally {
          plusOne.destroy();
        }
      } finally {
        compiled.destroy();
      }
      graph.add(gpuExpressionWebGPU, {
        id: 'source-only',
        output: 'scaled',
        expression: 'plusOne * 2'
      });
      graph.add(gpuExpression, {output: 'shifted', expression: 'scaled + 1'});
      if (backend === 'webgl') {
        // Fusion into a portable consumer must not hide the producer's restriction.
        expect(() => graph.compile(device, {fuseExpressions: true})).toThrow('requires WebGPU');
      }
      graph.add(gpuExpressionFromASTWebGPU, {
        id: 'tree-only',
        output: 'result',
        expression: parse('shifted - 2')
      });
      const preflight = validateGPUGraph(graph, {vectors: {input}}, device);
      expect(preflight.valid).toBe(backend === 'webgpu');
      expect(preflight.issues.map(issue => [issue.operationId, issue.code])).toEqual(
        backend === 'webgl'
          ? [
              ['source-only', 'missing-backend'],
              ['tree-only', 'missing-backend']
            ]
          : []
      );
      if (backend === 'webgl') {
        expect(() => graph.compile(device, {fuseExpressions: true})).toThrow('requires WebGPU');
        return;
      }
      const compiledWebGPU = graph.compile<{result: GPUVector}>(device);
      try {
        const {result} = await compiledWebGPU.run({inputs: {input}});
        try {
          expect(await readVector(result)).toEqual([5, 13]);
        } finally {
          result.destroy();
        }
      } finally {
        compiledWebGPU.destroy();
      }
    } finally {
      input.destroy();
    }
  });
  test(`${backend} accepts finite scalar bindings that overflow float32`, async () => {
    const device = await getDevice();
    if (!device) return;
    const createShader = vi.spyOn(device, 'createShader');
    const graph = new GPUGraph();
    graph.compiler.scalar('input', 'float32');
    graph.compiler.scalar('output', 'float32');
    graph.add(gpuExpression, {output: 'output', expression: 'abs(input)'});
    const compiled = graph.compile<Record<string, GPUVector>>(device);
    try {
      for (const input of [1e40, -1e40]) {
        const result = await compiled.run({input});
        try {
          // Nonfinite results are backend-defined, but accepted bindings must execute.
          expect(await readVector(result.output)).toHaveLength(1);
        } finally {
          result.output.destroy();
        }
      }
    } finally {
      compiled.destroy();
      for (const [properties] of createShader.mock.calls) {
        expect(properties.source).not.toMatch(/\bInfinity\b/);
      }
      createShader.mockRestore();
    }
  });
  test(`${backend} rounds scalar inputs and intermediate math to float32`, async () => {
    const device = await getDevice();
    if (!device) return;
    for (const expression of [
      'pow(input, 100000000)',
      'pow(1.00000001, 100000000)',
      'uint32(pow(input, 100000000))'
    ]) {
      const graph = new GPUGraph();
      graph.compiler.scalar('input', 'float32');
      graph.compiler.scalar('output', expression.startsWith('uint32') ? 'uint32' : 'float32');
      graph.add(gpuExpression, {output: 'output', expression});
      const compiled = graph.compile<Record<string, GPUVector>>(device);
      try {
        const result = await compiled.run({input: 1.00000001});
        try {
          expect(await readVector(result.output)).toEqual([1]);
        } finally {
          result.output.destroy();
        }
      } finally {
        compiled.destroy();
      }
    }
  });
  test(`${backend} evaluates all math functions with chunks and reusable bindings`, async () => {
    const device = await getDevice();
    if (!device) return;
    const cases: [string, (value: number) => number][] = [
      ['abs(-input)', Math.abs],
      ['sqrt(input)', Math.sqrt],
      ['pow(input, scale)', value => value ** 2],
      ['sin(input)', Math.sin],
      ['cos(input)', Math.cos],
      ['tan(input)', Math.tan],
      ['exp(input)', Math.exp],
      ['log(input)', Math.log],
      ['sqrt(abs(input * -scale)) + sin(input)', value => Math.sqrt(value * 2) + Math.sin(value)]
    ];
    for (const [expression, expected] of cases) {
      const graph = new GPUGraph();
      graph.compiler.vector('input', 'float32');
      graph.compiler.scalar('scale', 'float32');
      graph.compiler.vector('output', 'float32');
      graph.add(gpuExpression, {output: 'output', expression});
      const compiled = graph.compile<Record<string, GPUVector>>(device);
      try {
        for (const chunks of [[[0.25, 0.5], [], [1, 2]], [[0.75]]]) {
          const input = makeVector(device, chunks);
          const submit = vi.spyOn(device, 'submit');
          try {
            const result = await compiled.run({input, scale: 2});
            expect(submit).toHaveBeenCalledTimes(1);
            try {
              const actual = await readVector(result.output);
              // Transcendental accuracy varies across native GPU and SwiftShader backends.
              actual.forEach((value, index) =>
                expect(value).toBeCloseTo(expected(chunks.flat()[index]), 3)
              );
              expect(result.output.data.map(chunk => chunk.length)).toEqual(
                chunks.map(chunk => chunk.length)
              );
            } finally {
              result.output.destroy();
            }
          } finally {
            submit.mockRestore();
            input.destroy();
          }
        }
      } finally {
        compiled.destroy();
      }
    }
  });

  test(`${backend} casts truncate and saturate into declared integer outputs`, async () => {
    const device = await getDevice();
    if (!device) return;
    for (const format of ['sint32', 'uint32'] as const) {
      const graph = new GPUGraph();
      graph.compiler.vector('input', 'float32');
      graph.compiler.vector('output', format);
      graph.add(gpuExpression, {output: 'output', expression: `${format}(input)`});
      const compiled = graph.compile<Record<string, GPUVector>>(device);
      const values = [-4294967296, -2.9, -0.9, 0, 0.9, 1.9, 2147483648, 4294967296];
      const input = makeVector(device, [values.slice(0, 4), [], values.slice(4)]);
      const submit = vi.spyOn(device, 'submit');
      try {
        const result = await compiled.run({input});
        expect(submit).toHaveBeenCalledTimes(1);
        try {
          expect(result.output.format).toBe(format);
          const minimum = format === 'uint32' ? 0 : -2147483648;
          const maximum = format === 'uint32' ? 4294967295 : 2147483647;
          expect(await readVector(result.output)).toEqual(
            values.map(value => Math.max(minimum, Math.min(maximum, Math.trunc(value))) || 0)
          );
        } finally {
          result.output.destroy();
        }
      } finally {
        submit.mockRestore();
        input.destroy();
        compiled.destroy();
      }
    }
  });

  test(`${backend} configures integer rounding per expression without changing other casts`, async () => {
    const device = await getDevice();
    if (!device) return;
    const graph = new GPUGraph();
    graph.compiler.vector('input', 'float32');
    graph.compiler.scalar('scalar', 'float32');
    graph.compiler.scalar('scalarResult', 'sint32');
    graph.add(gpuExpression, {
      output: 'scalarResult',
      expression: 'sint32(scalar)',
      integerRounding: 'nearest'
    });
    const outputs = [
      {
        name: 'nearestSigned',
        format: 'sint32',
        expression: 'sint32(input)',
        integerRounding: 'nearest'
      },
      {
        name: 'nearestUnsigned',
        format: 'uint32',
        expression: 'uint32(input)',
        integerRounding: 'nearest'
      },
      {
        name: 'truncated',
        format: 'sint32',
        expression: 'sint32(input)',
        integerRounding: 'truncate'
      },
      {
        name: 'nested',
        format: 'uint32',
        expression: 'uint32(sint32(input))',
        integerRounding: 'nearest'
      },
      {
        name: 'unchanged',
        format: 'float32',
        expression: 'float32(input)',
        integerRounding: 'nearest'
      }
    ] as const;
    for (const output of outputs) {
      graph.compiler.vector(output.name, output.format);
      graph.add(gpuExpression, {
        output: output.name,
        expression: output.expression,
        integerRounding: output.integerRounding
      });
    }
    const compiled = graph.compile<Record<string, GPUVector>>(device);
    const values = [
      -4294967296, -2.5, -1.5, -0.50000006, -0.5, -0.49999997, 0, 0.49999997, 0.5, 0.50000006, 1.5,
      2.5, 8388609, 16777215, 2147483648, 4294967296
    ].map(Math.fround);
    try {
      for (const scalar of [-1.5, 1.5]) {
        const input = makeVector(device, [values.slice(0, 8), [], values.slice(8)]);
        try {
          const results = await compiled.run({input, scalar});
          try {
            expect(await readVector(results.scalarResult)).toEqual([scalar < 0 ? -2 : 2]);
            for (const output of outputs) {
              const expected = values.map(value => {
                if (output.format === 'float32') return value;
                const rounded =
                  output.integerRounding === 'truncate'
                    ? Math.trunc(value)
                    : Math.sign(value) * Math.floor(Math.abs(value) + 0.5);
                const minimum = output.format === 'sint32' ? -2147483648 : 0;
                const maximum =
                  output.format === 'sint32' || output.name === 'nested' ? 2147483647 : 4294967295;
                return Math.max(minimum, Math.min(maximum, rounded)) || 0;
              });
              expect(await readVector(results[output.name])).toEqual(expected);
            }
          } finally {
            Object.values(results).forEach(result => result.destroy());
          }
        } finally {
          input.destroy();
        }
      }
    } finally {
      compiled.destroy();
    }
  });

  test(`${backend} casts integer vectors and scalars without losing input precision`, async () => {
    const device = await getDevice();
    if (!device) return;
    for (const outputFormat of ['float32', 'sint32', 'uint32'] as const) {
      const graph = new GPUGraph();
      graph.compiler.vector('input', 'uint32');
      graph.compiler.vector('output', outputFormat);
      graph.compiler.scalar('constant', 'uint32');
      graph.compiler.scalar('scalarOutput', 'uint32');
      graph.add(gpuExpression, {output: 'output', expression: `${outputFormat}(input)`});
      graph.add(gpuExpression, {output: 'scalarOutput', expression: 'uint32(constant)'});
      const compiled = graph.compile<Record<string, GPUVector>>(device);
      const input = makeVector(device, [[0, 16777217, 4294967295]], 'uint32');
      try {
        const result = await compiled.run({input, constant: 4294967295});
        try {
          expect(await readVector(result.output)).toEqual(
            [0, 16777217, 4294967295].map(value =>
              outputFormat === 'float32'
                ? Math.fround(value)
                : outputFormat === 'sint32'
                  ? Math.min(value, 2147483647)
                  : value
            )
          );
          expect(await readVector(result.scalarOutput)).toEqual([4294967295]);
        } finally {
          result.output.destroy();
          result.scalarOutput.destroy();
        }
      } finally {
        input.destroy();
        compiled.destroy();
      }
    }
  });
}

for (const backend of ['webgl', 'webgpu'] as const) {
  test(`${backend} composes nested casts and clamps signed-to-unsigned conversions`, async () => {
    const device = await (backend === 'webgl' ? getWebGLTestDevice() : getWebGPUTestDevice());
    if (!device) return;
    const cases: {
      inputFormat: GPUExpressionFormat;
      outputFormat: GPUExpressionFormat;
      expression: string;
      values: number[];
      expected: number[];
    }[] = [
      {
        inputFormat: 'float32',
        outputFormat: 'float32',
        expression: 'float32(sint32(input)) + sqrt(abs(input))',
        values: [-2.9, 1.9],
        expected: [-2 + Math.sqrt(2.9), 1 + Math.sqrt(1.9)]
      },
      {
        inputFormat: 'sint32',
        outputFormat: 'uint32',
        expression: 'uint32(input)',
        values: [-2147483648, -1, 0, 2147483647],
        expected: [0, 0, 0, 2147483647]
      }
    ];
    for (const {inputFormat, outputFormat, expression, values, expected} of cases) {
      const graph = new GPUGraph();
      graph.compiler.vector('input', inputFormat);
      graph.compiler.vector('output', outputFormat);
      graph.add(gpuExpression, {output: 'output', expression});
      const compiled = graph.compile<Record<string, GPUVector>>(device);
      const input = makeVector(device, [values], inputFormat);
      const submit = vi.spyOn(device, 'submit');
      try {
        const result = await compiled.run({input});
        expect(submit).toHaveBeenCalledTimes(1);
        try {
          const actual = await readVector(result.output);
          if (outputFormat === 'float32')
            actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 4));
          else expect(actual).toEqual(expected);
        } finally {
          result.output.destroy();
        }
      } finally {
        submit.mockRestore();
        input.destroy();
        compiled.destroy();
      }
    }
  });
}
