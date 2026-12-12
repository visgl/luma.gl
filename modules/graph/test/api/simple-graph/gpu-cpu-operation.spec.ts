// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  type GPUGraphStep,
  GPUGraph,
  cpuCallback,
  gpuUpload,
  gpuExpression
} from '@luma.gl/graph/api';
import {expect, test} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';

import {GPUSimpleGraph} from '@luma.gl/graph/api/simple-graph';

function createGraph(kind: 'simple' | 'graph', steps: GPUGraphStep[]) {
  return kind === 'graph' ? new GPUGraph().add(steps) : new GPUSimpleGraph().add(steps);
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  for (const kind of ['simple', 'graph'] as const) {
    test(`GPU producer → dynamic CPU operation → GPU consumer (${backend}, ${kind})`, async ({
      skip
    }) => {
      const device = await getDevice();
      if (!device) return skip();
      const graph = createGraph(kind, [
        gpuUpload.configure({
          output: 'source',
          format: 'float32',
          data: new Float32Array([1, 2, 3])
        }),
        gpuExpression.configure({output: 'doubled', expression: 'source * 2'}),
        cpuCallback.configure({
          id: 'expand',
          inputs: {source: 'doubled'},
          outputs: {expanded: {type: 'vector', format: 'float32'}},
          async execute({inputs}) {
            const source = inputs['source'];
            if (typeof source === 'number') throw new Error('Expected vector');
            expect(Array.from(source.pack())).toEqual([2, 4, 6]);
            return {expanded: new Float32Array([2, 4, 6, 8])};
          }
        }),
        gpuExpression.configure({output: 'result', expression: 'expanded + 1'})
      ]);
      const compiled = graph.compile(device, {
        outputs: {result: {type: 'vector', format: 'float32'}}
      });
      try {
        const outputs = await compiled.run({});
        try {
          expect(outputs.result.length).toBe(4);
          const bytes = await outputs.result.data[0].buffer.readAsync(0, 16);
          expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 4))).toEqual([
            3, 5, 7, 9
          ]);
        } finally {
          outputs.result.destroy();
        }
      } finally {
        compiled.destroy();
      }
    });
  }
}
for (const backend of ['simple', 'graph'] as const) {
  test(`GPU-produced scalar crosses CPU execution stages (${backend})`, async ({skip}) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const graph = createGraph(backend, [
      gpuExpression.configure({output: 'factor', expression: 'scale * 2'}),
      cpuCallback.configure({
        id: 'source',
        inputs: {},
        outputs: {source: {type: 'vector', format: 'float32'}},
        execute: () => ({source: new Float32Array([2, 3])})
      }),
      gpuExpression.configure({output: 'result', expression: 'source * factor'})
    ]);
    graph.addInput('scale', {type: 'scalar', format: 'float32'});
    const compiled = graph.compile(device, {
      outputs: {result: {type: 'vector', format: 'float32'}}
    });
    try {
      const outputs = await compiled.run({inputs: {scale: 3}});
      try {
        const bytes = await outputs.result.data[0].buffer.readAsync(0, 8);
        expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 2))).toEqual([12, 18]);
      } finally {
        outputs.result.destroy();
      }
    } finally {
      compiled.destroy();
    }
  });
}
