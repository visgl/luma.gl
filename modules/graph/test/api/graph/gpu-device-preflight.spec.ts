// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  GPUGraph,
  gpuUpload,
  gpuReduce,
  gpuExpression,
  validateGPUGraph,
  GPUIncrementalExecution
} from '@luma.gl/graph/api';
import {captureGraphWork} from './graph-performance';

test('preflight lists unsupported operations before allocation and leaves fallback explicit', async ({
  skip
}) => {
  const webgl = await getWebGLTestDevice();
  const webgpu = await getWebGPUTestDevice();
  if (!webgl || !webgpu) return skip();
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'values', data: new Float32Array([1, 2, 3]), format: 'float32'});
  graph.add(gpuReduce, {id: 'sum-rows', input: 'values', output: 'sum', operation: 'sum'});
  graph.add(gpuReduce, {id: 'find-range', input: 'values', output: 'range', operation: 'extent'});
  expect(validateGPUGraph(graph).valid).toBe(true);
  const {result, counts} = await captureGraphWork(webgl, () => validateGPUGraph(graph, {}, webgl));
  expect(result.valid).toBe(false);
  expect(result.issues.map(issue => [issue.operationId, issue.code])).toEqual([
    ['sum-rows', 'missing-backend'],
    ['find-range', 'missing-backend']
  ]);
  expect(counts).toMatchObject({
    pipelineCreations: 0,
    bufferAllocations: 0,
    textureAllocations: 0,
    submissions: 0
  });
  expect(validateGPUGraph(graph, {}, webgpu)).toMatchObject({valid: true, issues: []});
  const compiled = graph.compile(webgpu, {outputs: {sum: {type: 'vector', format: 'float32'}}});
  try {
    const {sum} = await compiled.run({});
    try {
      const bytes = await sum.data[0].buffer.readAsync();
      expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(6);
    } finally {
      sum.destroy();
    }
  } finally {
    compiled.destroy();
  }
});

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(
    backend + ' simulated loss stops cached and persistent execution before device work',
    async ({skip}) => {
      const device = await getDevice();
      if (!device) return skip();
      const graph = new GPUGraph();
      graph.add(gpuUpload, {output: 'values', format: 'float32', data: new Float32Array([5])});
      graph.add(gpuExpression, {output: 'result', expression: 'values * 2'});
      const selection = {outputs: {result: {type: 'vector', format: 'float32'}}} as const;
      const compiled = graph.compile(device, selection);
      const executable = compiled.instantiate({});
      const incremental = new GPUIncrementalExecution(device, {
        createPartial: () => 0,
        merge: () => {}
      });
      try {
        incremental.update([]);
        const invocation = compiled.createInvocation({});
        const loss = vi.spyOn(device, 'isLost', 'get').mockReturnValue(true);
        try {
          const {counts} = await captureGraphWork(device, async () => {
            expect(validateGPUGraph(graph, {}, device).issues[0]?.code).toBe('device-lost');
            expect(() => graph.compile(device, selection)).toThrow(/device loss/);
            expect(() => compiled.createInvocation({})).toThrow(/device loss/);
            expect(() => executable.execute()).toThrow(/device loss/);
            expect(() => incremental.update([])).toThrow(/device loss/);
            await expect(compiled.run({})).rejects.toThrow(/device loss/);
            invocation.destroy();
            expect(compiled.inspect().cache?.idle).toBe(0);
          });
          expect(counts).toMatchObject({
            submissions: 0,
            bufferAllocations: 0,
            textureAllocations: 0,
            commandCompilations: 0
          });
        } finally {
          loss.mockRestore();
          invocation.destroy();
          invocation.outputs.result.destroy();
        }
      } finally {
        incremental.destroy();
        executable.destroy();
        compiled.destroy();
      }
      const recovered = graph.compile(device, selection);
      try {
        const {result} = await recovered.run({});
        try {
          const bytes = await result.data[0].buffer.readAsync();
          expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(10);
        } finally {
          result.destroy();
        }
      } finally {
        recovered.destroy();
      }
    }
  );
}

test('preflight detects incompatible devices and impossible texture dimensions without allocation', async ({
  skip
}) => {
  const webgl = await getWebGLTestDevice();
  const webgpu = await getWebGPUTestDevice();
  if (!webgl || !webgpu) return skip();
  const graph = new GPUGraph();
  graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
  graph.addInput('oversized', {
    type: 'texture',
    format: 'rgba8unorm',
    extent: {width: webgpu.limits.maxTextureDimension2D + 1, height: 1}
  });
  const image = webgl.createTexture({width: 2, height: 2, format: 'rgba8unorm'});
  try {
    const {result, counts} = await captureGraphWork(webgpu, () =>
      validateGPUGraph(graph, {textures: {image}}, webgpu)
    );
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({code: 'invalid-device-resource', valueId: 'image'}),
        expect.objectContaining({code: 'missing-input', valueId: 'oversized'}),
        expect.objectContaining({code: 'texture-extent-limit', valueId: 'oversized'})
      ])
    );
    expect(counts.textureAllocations).toBe(0);
    expect(image.destroyed).toBe(false);
  } finally {
    image.destroy();
  }
});
