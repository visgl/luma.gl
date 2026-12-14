// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer} from '@luma.gl/core/api';
import {describe, expect, test, vi} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  runGPUGraphWithReport,
  CPUData,
  CPUVector,
  GPUVector,
  cpuCallback,
  gpuExpression
} from '@luma.gl/graph/api';
import {GPUGraph} from '@luma.gl/graph/api';

for (const backend of ['webgl', 'webgpu'] as const) {
  describe(backend, () => {
    test('CPU chains return CPUVector without GPU allocation or readback', async ({skip}) => {
      const device = await (backend === 'webgl' ? getWebGLTestDevice() : getWebGPUTestDevice());
      if (!device) return skip();
      const createBuffer = vi.spyOn(device, 'createBuffer');
      const graph = new GPUGraph();
      graph.addInput('source', {type: 'vector', format: 'float32'});
      for (const [input, output] of [
        ['source', 'first'],
        ['first', 'result']
      ]) {
        graph.add(cpuCallback, {
          id: output,
          inputs: {value: input},
          outputs: {[output]: {type: 'vector', format: 'float32'}},
          execute({inputs}) {
            const value = inputs.value;
            if (typeof value === 'number') throw new Error('Expected vector');
            return {
              [output]: {
                chunks: value.chunks.map(chunk => ({
                  values: Float32Array.from(chunk.values, item => item * 2)
                }))
              }
            };
          }
        });
      }
      const compiled = graph.compile(device, {
        outputs: {result: {type: 'vector', format: 'float32'}},
        outputLocations: {result: 'cpu'}
      });
      const source = new CPUVector({
        format: 'float32',
        data: [new CPUData({format: 'float32', buffer: new Float32Array([1, 2]), length: 2})]
      });
      try {
        const result = await compiled.run({inputs: {source}});
        expect(result.result).toBeInstanceOf(CPUVector);
        expect(
          Array.from(
            new Float32Array(result.result.data[0].buffer, result.result.data[0].byteOffset, 2)
          )
        ).toEqual([4, 8]);
        expect(createBuffer).not.toHaveBeenCalled();
      } finally {
        compiled.destroy();
        vi.restoreAllMocks();
      }
    });

    test('GPU input is read back once across CPU branches', async ({skip}) => {
      const device = await (backend === 'webgl' ? getWebGLTestDevice() : getWebGPUTestDevice());
      if (!device) return skip();
      const buffer = device.createBuffer({
        data: new Float32Array([3]),
        usage: Buffer.VERTEX | Buffer.COPY_SRC | Buffer.STORAGE
      });
      const read = vi.spyOn(buffer, 'readAsync');
      const create = vi.spyOn(device, 'createBuffer');
      const source = new GPUVector({
        type: 'buffer',
        name: 'source',
        format: 'float32',
        buffer,
        length: 1
      });
      const graph = new GPUGraph();
      graph.addInput('source', {type: 'vector', format: 'float32'});
      for (const output of ['a', 'b'])
        graph.add(cpuCallback, {
          id: output,
          inputs: {source: 'source'},
          outputs: {[output]: {type: 'vector', format: 'float32'}},
          execute({inputs}) {
            const value = inputs.source;
            if (typeof value === 'number') throw new Error('Expected vector');
            return {[output]: value.pack()};
          }
        });
      const compiled = graph.compile<Record<string, CPUVector>>(device, {
        outputs: ['a', 'b'],
        outputLocations: {a: 'cpu', b: 'cpu'}
      });
      try {
        await compiled.run({inputs: {source}});
        expect(read).toHaveBeenCalledTimes(1);
        expect(create).not.toHaveBeenCalled();
      } finally {
        compiled.destroy();
        buffer.destroy();
        vi.restoreAllMocks();
      }
    });

    test('CPU input uploads once for multiple GPU consumers', async ({skip}) => {
      const device = await (backend === 'webgl' ? getWebGLTestDevice() : getWebGPUTestDevice());
      if (!device) return skip();
      const graph = new GPUGraph();
      graph.addInput('source', {type: 'vector', format: 'float32'});
      graph.add(gpuExpression, {output: 'a', expression: 'source * 2'});
      graph.add(gpuExpression, {output: 'b', expression: 'source * 3'});
      const compiled = graph.compile<Record<'a' | 'b', GPUVector>>(device, {outputs: ['a', 'b']});
      const source = new CPUVector({
        format: 'float32',
        data: [new CPUData({buffer: new Float32Array([2, 4]), format: 'float32', length: 2})]
      });
      try {
        const {outputs, report} = await runGPUGraphWithReport(compiled, {inputs: {source}});
        expect(report.uploadCount).toBe(1);
        expect(report.cpuReadbackCount).toBe(0);
        for (const output of Object.values(outputs)) output.destroy();
      } finally {
        compiled.destroy();
        vi.restoreAllMocks();
      }
    });

    test('rejects unsupported CPU validity metadata before callbacks execute', async ({skip}) => {
      const device = await (backend === 'webgl' ? getWebGLTestDevice() : getWebGPUTestDevice());
      if (!device) return skip();
      const execute = vi.fn(() => ({result: new Float32Array([1])}));
      const graph = new GPUGraph();
      graph.addInput('source', {type: 'vector', format: 'float32'});
      graph.add(cpuCallback, {
        id: 'copy',
        inputs: {source: 'source'},
        outputs: {result: {type: 'vector', format: 'float32'}},
        execute
      });
      const compiled = graph.compile<Record<string, CPUVector>>(device, {
        outputs: ['result'],
        outputLocations: {result: 'cpu'}
      });
      const source = new CPUVector({
        format: 'float32',
        data: [
          new CPUData({
            buffer: new Float32Array([1]),
            format: 'float32',
            length: 1,
            nullBitmap: new Uint8Array([0])
          })
        ]
      });
      try {
        await expect(compiled.run({inputs: {source}})).rejects.toThrow();
        expect(execute).not.toHaveBeenCalled();
      } finally {
        compiled.destroy();
        vi.restoreAllMocks();
      }
    });
  });
}
