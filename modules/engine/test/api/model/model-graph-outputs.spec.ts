// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUGraph, GPUVector, gpuExpression} from '@luma.gl/graph/api';
import {Model} from '@luma.gl/engine/api';

it('Model follows graph output targets in a single compute and render submission', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const makeVector = (value: number, usage = 0) =>
    new GPUVector<'float32'>({
      name: 'values',
      type: 'buffer',
      format: 'float32',
      length: 1,
      ownsBuffer: true,
      buffer: device.createBuffer({
        data: new Float32Array([value]),
        usage: usage | Buffer.STORAGE | Buffer.VERTEX | Buffer.COPY_SRC | Buffer.COPY_DST
      })
    });
  const values = makeVector(0);
  const replacement = makeVector(2);
  const target = makeVector(0);
  const uniform = makeVector(0, Buffer.UNIFORM);
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'color', expression: 'values * 0.5'});
  graph.add(gpuExpression, {output: 'inverse', expression: '1 - values * 0.5'});
  const compiled = graph.compile(device, {
    outputs: {
      color: {type: 'vector', format: 'float32'},
      inverse: {type: 'vector', format: 'float32'}
    }
  });
  const executable = compiled.instantiate({inputs: {values}, outputTargets: {inverse: uniform}});
  const getColor = () => executable.outputs.color;
  const model = new Model(device, {
    source: `@group(0) @binding(0) var<storage, read> values:array<f32>;
@group(0) @binding(1) var<uniform> inverse:f32;
struct Vertex { @builtin(position) position:vec4f, @location(0) red:f32 };
@vertex fn vertexMain(@location(0) red:f32) -> Vertex {
  return Vertex(vec4f(0.,0.,0.,1.), red);
}
@fragment fn fragmentMain(input:Vertex) -> @location(0) vec4f {
  return vec4f(input.red, values[0], inverse, 1.);
}`,
    shaderLayout: {
      attributes: [{name: 'red', location: 0, type: 'f32'}],
      bindings: [
        {name: 'values', type: 'read-only-storage', location: 0, group: 0},
        {name: 'inverse', type: 'uniform', location: 1, group: 0}
      ]
    },
    topology: 'point-list',
    vertexCount: 1,
    colorAttachmentFormats: ['rgba8unorm'],
    graphOutputs: {
      attributes: {red: getColor},
      bindings: {values: getColor, inverse: executable.outputs.inverse}
    }
  });
  const texture = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({width: 1, height: 1, colorAttachments: [texture]});
  const readback = device.createBuffer({byteLength: 256, usage: Buffer.MAP_READ | Buffer.COPY_DST});
  try {
    for (const frame of [0, 1, 2]) {
      if (frame === 1)
        executable.rebind({inputs: {values: replacement}, outputTargets: {color: target}});
      const encoder = device.createCommandEncoder();
      const submit = vi.spyOn(device, 'submit');
      const buffers = vi.spyOn(device, 'createBuffer');
      const textures = vi.spyOn(device, 'createTexture');
      try {
        executable.encode(encoder);
        model.predraw(encoder);
        const pass = encoder.beginRenderPass({framebuffer, clearColor: [1, 1, 1, 1]});
        expect(model.draw(pass)).toBe(true);
        pass.end();
        device.submit(encoder.finish());
        expect(submit).toHaveBeenCalledTimes(1);
        if (frame > 0) {
          expect(buffers).not.toHaveBeenCalled();
          expect(textures).not.toHaveBeenCalled();
        }
      } finally {
        textures.mockRestore();
        buffers.mockRestore();
        submit.mockRestore();
        encoder.destroy();
      }
      texture.readBuffer({width: 1, height: 1, depthOrArrayLayers: 1}, readback);
      const expected = frame === 0 ? 0 : 255;
      expect(Array.from((await readback.readAsync()).subarray(0, 4))).toEqual([
        expected,
        expected,
        255 - expected,
        255
      ]);
    }
  } finally {
    model.destroy();
    executable.destroy();
    compiled.destroy();
    expect(target.destroyed).toBe(false);
    uniform.destroy();
    target.destroy();
    values.destroy();
    replacement.destroy();
    readback.destroy();
    framebuffer.destroy();
    texture.destroy();
  }
});
