// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {Buffer, Texture, type Device, type TextureView} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUGraph, gpuDrawFullscreen, gpuCopy, gpuExpression} from '@luma.gl/graph/api';
import {GPUSimpleGraph} from '@luma.gl/graph/gpu-simple-graph';
import {compileColorAdjustment} from '../../../../../examples/v10/gpu-simple-graph/src/color-adjustment';

function makeImage(device: Device, width = 2) {
  const data = new Uint8Array(width * width * 4);
  for (let index = 0; index < width * width; index++)
    data.set([40 + index * 2, 80, 120, 255], index * 4);
  return device.createTexture({
    format: 'rgba8unorm',
    width,
    height: width,
    data,
    usage: Texture.SAMPLE | Texture.COPY_DST | Texture.COPY_SRC
  });
}
async function readPixel(texture: Texture, x = 0, y = 0, mipLevel = 0, z = 0) {
  const buffer = texture.device.createBuffer({
    byteLength: 256,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width: 1, height: 1, depthOrArrayLayers: 1, x, y, z, mipLevel}, buffer);
    return Array.from((await buffer.readAsync()).subarray(0, 4));
  } finally {
    buffer.destroy();
  }
}

for (const simple of [false, true]) {
  test(`shader-pass diagnostic IDs do not collide with internal or named resources (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const graph = simple ? new GPUSimpleGraph() : new GPUGraph();
    graph.addInput('effect-parameters', {type: 'texture', format: 'rgba8unorm'});
    graph.addInput('gain', {type: 'scalar', format: 'float32'});
    for (const [input, output] of [
      ['effect-parameters', 'effect-parameters-1'],
      ['effect-parameters-1', 'scratch-two'],
      ['scratch-two', 'scratch-three'],
      ['scratch-three', 'result']
    ]) {
      graph.add(gpuDrawFullscreen, {
        id: 'effect',
        inputs: {imageTexture: input},
        samplers: {imageSampler: {}},
        parameters: {gain: 'gain'},
        output,
        outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: input}},
        fragmentSource: `fn shade(textureCoordinates: vec2<f32>) -> vec4<f32> {
          let color = textureSample(imageTexture, imageSampler, textureCoordinates);
          return vec4<f32>(color.rgb * parameters.gain, color.a);
        }`
      });
    }
    const compiled = graph.compile<{result: Texture}>(device);
    const image = makeImage(device);
    const allocate = vi.spyOn(device, 'createTexture');
    try {
      const {result} = await compiled.run({inputs: {'effect-parameters': image, gain: 1}});
      try {
        expect(await readPixel(result)).toEqual([40, 80, 120, 255]);
        expect(allocate.mock.calls.some(([props]) => props.id === 'scratch-three')).toBe(false);
      } finally {
        result.destroy();
      }
    } finally {
      allocate.mockRestore();
      compiled.destroy();
      image.destroy();
    }
  });
  test(`shader-pass unsupported bound topology releases allocated outputs (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const compiled = compileColorAdjustment(device, simple);
    const image = device.createTexture({
      format: 'rgba8unorm',
      width: 2,
      height: 2,
      samples: 4,
      usage: Texture.SAMPLE | Texture.RENDER
    });
    const allocate = vi.spyOn(device, 'createTexture');
    try {
      expect(() => compiled.createInvocation({inputs: {image, gain: 1}})).toThrow();
      expect(allocate.mock.results.every(entry => entry.value.destroyed)).toBe(true);
      expect(image.destroyed).toBe(false);
    } finally {
      allocate.mockRestore();
      compiled.destroy();
      image.destroy();
    }
  });
  test(`shader-pass multiple named textures and samplers share one description (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const graph = simple ? new GPUSimpleGraph() : new GPUGraph();
    graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
    graph.addInput('overlay', {type: 'texture', format: 'rgba8unorm'});
    graph.add(gpuDrawFullscreen, {
      inputs: {imageTexture: 'image', overlayTexture: 'overlay'},
      samplers: {nearestSampler: {}, linearSampler: {minFilter: 'linear', magFilter: 'linear'}},
      output: 'result',
      outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: 'image'}},
      fragmentSource: `fn shade(textureCoordinates: vec2<f32>) -> vec4<f32> {
        return mix(textureSample(imageTexture, nearestSampler, textureCoordinates),
          textureSample(overlayTexture, linearSampler, textureCoordinates), 0.5);
      }`
    });
    const compiled = graph.compile<{result: Texture}>(device);
    const image = makeImage(device);
    const overlay = device.createTexture({
      format: 'rgba8unorm',
      width: 1,
      height: 1,
      data: new Uint8Array([100, 100, 100, 255]),
      usage: Texture.SAMPLE | Texture.COPY_DST
    });
    try {
      const {result} = await compiled.run({inputs: {image, overlay}});
      try {
        expect(await readPixel(result)).toEqual([70, 90, 110, 255]);
      } finally {
        result.destroy();
      }
    } finally {
      image.destroy();
      overlay.destroy();
      compiled.destroy();
    }
  });
  test(`shader-pass run failure releases outputs and preserves inputs (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const compiled = compileColorAdjustment(device, simple);
    const image = makeImage(device);
    const allocate = vi.spyOn(device, 'createTexture');
    const framebuffer = vi.spyOn(device, 'createFramebuffer').mockImplementation(() => {
      throw new Error('injected shader-pass failure');
    });
    try {
      await expect(compiled.run({inputs: {image, gain: 1}})).rejects.toThrow(
        'injected shader-pass failure'
      );
      expect(allocate.mock.results.every(entry => entry.value.destroyed)).toBe(true);
      expect(image.destroyed).toBe(false);
    } finally {
      framebuffer.mockRestore();
      allocate.mockRestore();
      compiled.destroy();
      image.destroy();
    }
  });
  test(`shader-pass color adjustment preserves orientation and supports repeated sizes (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const compiled = compileColorAdjustment(device, simple);
    try {
      for (const width of [2, 4]) {
        const image = makeImage(device, width);
        const {result} = await compiled.run({inputs: {image, gain: 0.5}});
        try {
          if (!(result instanceof Texture)) throw new Error('Expected allocated texture');
          expect(result.width).toBe(width);
          expect(await readPixel(result)).toEqual([20, 40, 60, 255]);
          expect(await readPixel(result, width - 1, width - 1)).toEqual([
            20 + width * width - 1,
            40,
            60,
            255
          ]);
          expect(image.destroyed).toBe(false);
        } finally {
          result.destroy();
          image.destroy();
        }
      }
    } finally {
      compiled.destroy();
    }
  });

  test(`shader-pass caller encoding isolates overlapping invocation parameters (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const compiled = compileColorAdjustment(device, simple);
    const image = makeImage(device);
    const submit = vi.spyOn(device, 'submit');
    const first = compiled.createInvocation({inputs: {image, gain: 0.5}});
    const second = compiled.createInvocation({inputs: {image, gain: 1}});
    const encoder = device.createCommandEncoder();
    try {
      expect(submit).not.toHaveBeenCalled();
      first.encode(encoder);
      second.encode(encoder);
      expect(submit).not.toHaveBeenCalled();
      expect(() => first.encode(encoder)).toThrow();
      device.submit(encoder.finish());
      expect(submit).toHaveBeenCalledTimes(1);
      first.destroy();
      second.destroy();
      if (!(first.outputs.result instanceof Texture && second.outputs.result instanceof Texture))
        throw new Error('Expected allocated textures');
      expect(await readPixel(first.outputs.result)).toEqual([20, 40, 60, 255]);
      expect(await readPixel(second.outputs.result)).toEqual([40, 80, 120, 255]);
    } finally {
      submit.mockRestore();
      first.destroy();
      second.destroy();
      encoder.destroy();
      first.outputs.result.destroy();
      second.outputs.result.destroy();
      compiled.destroy();
      image.destroy();
    }
  });

  test(`shader-pass parameters consume GPU-produced scalars and typed input scalars (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const graph = simple ? new GPUSimpleGraph() : new GPUGraph();
    graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
    graph.addInput('gain', {type: 'scalar', format: 'float32'});
    graph.addInput('offset', {type: 'scalar', format: 'sint32'});
    graph.addInput('blue', {type: 'scalar', format: 'uint32'});
    graph.add(gpuExpression, {output: 'effectiveGain', expression: 'gain * 2'});
    graph.add(gpuDrawFullscreen, {
      inputs: {imageTexture: 'image'},
      samplers: {imageSampler: {}},
      parameters: {gain: 'effectiveGain', offset: 'offset', blue: 'blue'},
      output: 'filtered',
      outputDescriptor: {
        type: 'texture',
        format: 'rgba8unorm',
        extent: {like: 'image', scale: [0.5, 0.5]}
      },
      fragmentSource: `fn shade(textureCoordinates: vec2<f32>) -> vec4<f32> {
        let color = textureSample(imageTexture, imageSampler, textureCoordinates);
        return vec4<f32>(color.r * parameters.gain, f32(parameters.offset + 1), f32(parameters.blue), 1.0);
      }`
    });
    graph.add(gpuCopy, {input: 'filtered', output: 'result'});
    const compiled = graph.compile<{result: Texture}>(device);
    const image = makeImage(device, 4);
    const allocate = vi.spyOn(device, 'createTexture');
    try {
      const {result} = await compiled.run({inputs: {image, gain: 0.25, offset: -1, blue: 1}});
      try {
        expect(result.width).toBe(2);
        expect(await readPixel(result)).toEqual([25, 0, 255, 255]);
        expect(
          allocate.mock.results
            .filter(entry => entry.value !== result)
            .every(entry => entry.value.destroyed)
        ).toBe(true);
      } finally {
        result.destroy();
      }
    } finally {
      allocate.mockRestore();
      compiled.destroy();
      image.destroy();
    }
  });

  test(`shader-pass selected views and borrowed targets retain ownership (${simple})`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const graph = simple ? new GPUSimpleGraph() : new GPUGraph();
    graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
    graph.add(gpuDrawFullscreen, {
      inputs: {imageTexture: 'image'},
      samplers: {imageSampler: {}},
      output: 'result',
      outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: 'image'}},
      fragmentSource:
        'fn shade(textureCoordinates: vec2<f32>) -> vec4<f32> {return textureSample(imageTexture, imageSampler, textureCoordinates);}'
    });
    const compiled = graph.compile<{result: TextureView}>(device);
    const source = device.createTexture({
      format: 'rgba8unorm',
      dimension: '2d-array',
      width: 4,
      height: 4,
      depth: 2,
      mipLevels: 2,
      usage: Texture.SAMPLE | Texture.COPY_DST
    });
    source.writeData(new Uint8Array(16).fill(77), {mipLevel: 1, z: 1, width: 2, height: 2});
    const target = device.createTexture({
      format: 'rgba8unorm',
      dimension: '2d-array',
      width: 4,
      height: 4,
      depth: 2,
      mipLevels: 2,
      usage: Texture.RENDER | Texture.COPY_SRC
    });
    const image = source.createView({
      dimension: '2d',
      baseMipLevel: 1,
      mipLevelCount: 1,
      baseArrayLayer: 1,
      arrayLayerCount: 1
    });
    const result = target.createView({
      dimension: '2d',
      baseMipLevel: 1,
      mipLevelCount: 1,
      baseArrayLayer: 1,
      arrayLayerCount: 1
    });
    try {
      const outputs = await compiled.run({inputs: {image}, outputTargets: {result}});
      expect(outputs.result).toBe(result);
      expect(await readPixel(target, 1, 1, 1, 1)).toEqual([77, 77, 77, 77]);
      expect(result.destroyed).toBe(false);
      expect(image.destroyed).toBe(false);
    } finally {
      image.destroy();
      result.destroy();
      source.destroy();
      target.destroy();
      compiled.destroy();
    }
  });
}

test('nested fullscreen guards preserve the previous attachment and take new scalar parameters', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  const outer = graph.addInput('outer', {type: 'scalar', format: 'uint32'});
  const inner = graph.addInput('inner', {type: 'scalar', format: 'uint32'});
  graph.addInput('gain', {type: 'scalar', format: 'float32'});
  graph.if({id: 'outer-condition', source: 'gpu', value: outer}, scope =>
    scope.loop(
      {maximumIterations: 2, predicate: {id: 'inner-condition', source: 'gpu', value: inner}},
      body =>
        body.add(gpuDrawFullscreen, {
          inputs: {},
          parameters: {gain: 'gain'},
          output: 'result',
          outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {width: 1, height: 1}},
          fragmentSource:
            'fn shade(uv: vec2<f32>) -> vec4<f32> { return vec4<f32>(parameters.gain,0,0,1); }'
        })
    )
  );
  const compiled = graph.compile(device, {outputs: ['result']});
  const result = device.createTexture({
    format: 'rgba8unorm',
    width: 1,
    height: 1,
    data: new Uint8Array([21, 12, 0, 255]),
    usage: Texture.COPY_DST | Texture.COPY_SRC | Texture.RENDER
  });
  try {
    for (const [outerValue, innerValue, expected] of [
      [0, 1, 21],
      [1, 0, 21],
      [1, 1, 255],
      [0, 0, 255]
    ]) {
      const {report} = await compiled.runWithReport({
        inputs: {outer: outerValue, inner: innerValue, gain: outerValue},
        outputTargets: {result}
      });
      const nodes = report.stages.flatMap(stage =>
        stage.location === 'gpu' ? stage.lowering.nodes : []
      );
      expect(nodes.filter(node => node.nodeType === 'render')).toHaveLength(2);
      expect(new Set(nodes.map(node => node.nodeId)).size).toBe(nodes.length);
      expect((await readPixel(result))[0]).toBe(expected);
    }
  } finally {
    result.destroy();
    compiled.destroy();
  }
});

test('rebinds texture inputs and independent outputs on a fullscreen cache hit', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
  graph.add(gpuDrawFullscreen, {
    id: 'sample',
    inputs: {sourceImage: 'image'},
    output: 'result',
    outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: 'image'}},
    fragmentSource: 'fn shade(uv:vec2f)->vec4f{return textureLoad(sourceImage,vec2i(0),0);}'
  });
  const compiled = graph.compile<{result: Texture}>(device, {outputs: ['result']});
  const first = makeImage(device);
  const second = device.createTexture({
    width: 2,
    height: 2,
    format: 'rgba8unorm',
    data: new Uint8Array(16).fill(123),
    usage: Texture.SAMPLE | Texture.COPY_DST | Texture.COPY_SRC
  });
  try {
    const original = await compiled.run({inputs: {image: first}});
    try {
      const {outputs, report} = await compiled.runWithReport({inputs: {image: second}});
      try {
        expect(report.commandGraphCompilationCount).toBe(0);
        expect(await readPixel(outputs.result)).toEqual([123, 123, 123, 123]);
        expect(await readPixel(original.result)).toEqual([40, 80, 120, 255]);
      } finally {
        outputs.result.destroy();
      }
    } finally {
      original.result.destroy();
    }
  } finally {
    compiled.destroy();
    first.destroy();
    second.destroy();
  }
});

test('persistent draw retains texture outputs and validates substitutions', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
  graph.addInput('gain', {type: 'scalar', format: 'float32'});
  graph.add(gpuDrawFullscreen, {
    inputs: {sourceImage: 'image'},
    parameters: {gain: 'gain'},
    output: 'result',
    outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: 'image'}},
    fragmentSource:
      'fn shade(uv:vec2f)->vec4f{return textureLoad(sourceImage,vec2i(0),0)*parameters.gain;}'
  });
  const compiled = graph.compile<{result: Texture}>(device);
  const image = makeImage(device);
  const replacement = makeImage(device);
  const wrong = makeImage(device, 4);
  const executable = compiled.instantiate({inputs: {image, gain: 1}});
  try {
    executable.execute();
    expect(await readPixel(executable.outputs.result)).toEqual([40, 80, 120, 255]);
    expect(() => executable.rebind({inputs: {image: wrong}})).toThrow();
    executable.rebind({inputs: {image: replacement}});
    image.destroy();
    executable.execute({gain: 0.5});
    expect((await readPixel(executable.outputs.result)).slice(0, 3)).toEqual([20, 40, 60]);
    expect(executable.getStats().residentOutputBytes).toBe(16);
  } finally {
    executable.destroy();
    compiled.destroy();
    image.destroy();
    replacement.destroy();
    wrong.destroy();
  }
});
