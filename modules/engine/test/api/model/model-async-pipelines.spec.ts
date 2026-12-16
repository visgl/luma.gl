// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {
  Buffer,
  Texture,
  type Device,
  type DeviceProps,
  type Framebuffer,
  type RenderPipeline,
  type TextureFormatColor
} from '@luma.gl/core/api';
import {Model} from '@luma.gl/engine/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';

/** Draws one point at the center of clip space. A unique green value forces a pipeline cache miss. */
function getPointSource(green: number): string {
  return /* WGSL */ `
@vertex fn vertexMain() -> @builtin(position) vec4<f32> {
  return vec4<f32>(0.0, 0.0, 0.5, 1.0);
}

@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0, ${green.toFixed(4)}, 0.0, 1.0);
}
`;
}

it('Model skips draws until its async WebGPU pipeline is ready, then draws', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const onRenderPipelineReady = vi.fn();
  const restoreProps = setDeviceProps(device, {
    _asyncRenderPipelines: true,
    _onRenderPipelineReady: onRenderPipelineReady
  });
  const reportedErrors = vi.spyOn(device, 'reportError');
  const createRenderPipeline = vi.spyOn(device.handle, 'createRenderPipeline');
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  try {
    expect(model.pipeline._compilation, 'pipeline compiles in the background').toBeTruthy();

    const firstPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(model.draw(firstPass), 'no draw with a pending pipeline').toBe(false);
    firstPass.end();
    expect(model.needsRedraw()).toBe('waiting for render pipeline compilation');
    // The draw can replace the pipeline to match the attachment formats of the pass.
    const pendingPipeline = model.pipeline;
    expect(pendingPipeline._compilation).toBeTruthy();

    await model.pipeline._compilation;
    expect(model.pipeline).toBe(pendingPipeline);
    expect(model.pipeline.linkStatus).toBe('success');
    expect(model.needsRedraw(), 'the model requests a redraw when ready').toBe(
      'render pipeline ready'
    );
    expect(onRenderPipelineReady).toHaveBeenCalledWith(pendingPipeline);

    const secondPass = device.beginRenderPass({
      framebuffer: target.framebuffer,
      clearColor: [0, 0, 0, 0]
    });
    expect(model.draw(secondPass)).toBe(true);
    secondPass.end();
    device.submit();
    expect(await readRedChannel(target.texture)).toBe(255);
    expect(createRenderPipeline, 'no synchronous native pipeline creation').not.toHaveBeenCalled();
    expect(reportedErrors.mock.calls.map(([error]) => error.message)).toEqual([]);
  } finally {
    restoreProps();
    createRenderPipeline.mockRestore();
    reportedErrors.mockRestore();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('Model skips draws while an async WebGPU draw-parameter variant compiles', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const reportedErrors = vi.spyOn(device, 'reportError');
  const createRenderPipeline = vi.spyOn(device.handle, 'createRenderPipeline');
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-variant-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  const drawVariant = (): boolean => {
    const renderPass = device.beginRenderPass({framebuffer: target.framebuffer});
    const drew = model.draw(renderPass, {pipelineParameters: {colorMask: 0x1}});
    renderPass.end();
    return drew;
  };
  try {
    expect(drawVariant()).toBe(false);
    await model.pipeline._compilation;
    model.needsRedraw();
    // The base pipeline is ready, but the variant can still compile.
    let drawCount = 0;
    for (let attempt = 0; attempt < 100 && !drawVariant(); attempt++) {
      expect(model.needsRedraw()).toBe('waiting for render pipeline compilation');
      await new Promise(resolve => setTimeout(resolve, 10));
      drawCount++;
    }
    expect(drawVariant(), 'the cached variant draws when it is ready').toBe(true);
    expect(drawCount).toBeLessThan(100);
    device.submit();
    expect(createRenderPipeline, 'no synchronous native pipeline creation').not.toHaveBeenCalled();
    expect(reportedErrors.mock.calls.map(([error]) => error.message)).toEqual([]);
  } finally {
    restoreProps();
    createRenderPipeline.mockRestore();
    reportedErrors.mockRestore();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('Model reports async WebGPU pipeline errors and stops drawing', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const reportedErrors = vi.spyOn(device, 'reportError').mockImplementation(() => () => {});
  // A float fragment output cannot write to an integer color attachment.
  const target = createTarget(device, 'rgba8uint');
  const model = new Model(device, {
    id: 'model-async-pipeline-error-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  try {
    const firstPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(model.draw(firstPass)).toBe(false);
    firstPass.end();
    expect(model.needsRedraw()).toBe('waiting for render pipeline compilation');
    const pipeline: RenderPipeline = model.pipeline;
    await pipeline._compilation;

    expect(pipeline.linkStatus).toBe('error');
    expect(reportedErrors.mock.calls.map(([error]) => error.message)).toEqual([
      expect.stringMatching(/creation failed/)
    ]);
    expect(model.needsRedraw()).toBe('render pipeline initialization failed');

    const secondPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(model.draw(secondPass)).toBe(false);
    secondPass.end();
    expect(model.needsRedraw()).toBe('render pipeline initialization failed');
  } finally {
    restoreProps();
    reportedErrors.mockRestore();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('Model drops an async WebGPU pipeline that finishes after the model is destroyed', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const onRenderPipelineReady = vi.fn();
  const restoreProps = setDeviceProps(device, {
    _asyncRenderPipelines: true,
    _destroyPipelines: true,
    _onRenderPipelineReady: onRenderPipelineReady
  });
  try {
    const model = new Model(device, {
      id: 'model-async-pipeline-destroy-test',
      source: getPointSource(Math.random()),
      topology: 'point-list',
      vertexCount: 1
    });
    const pipeline = model.pipeline;
    const compilation = pipeline._compilation;
    model.destroy();
    await compilation;
    expect(pipeline.destroyed).toBe(true);
    expect(pipeline.handle).toBeFalsy();
    // Pipelines of earlier tests can finish now, so check only this pipeline.
    expect(onRenderPipelineReady).not.toHaveBeenCalledWith(pipeline);
  } finally {
    restoreProps();
  }
});

it('Model ignores _asyncRenderPipelines on WebGL', async () => {
  const device = await getWebGLTestDevice();
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-webgl-test',
    vs: /* glsl */ `#version 300 es
void main() { gl_Position = vec4(0.0, 0.0, 0.0, 1.0); gl_PointSize = 1.0; }`,
    fs: /* glsl */ `#version 300 es
precision highp float;
out vec4 fragmentColor;
void main() { fragmentColor = vec4(1.0); }`,
    topology: 'point-list',
    vertexCount: 1
  });
  try {
    expect(model.pipeline._compilation).toBe(null);
    const renderPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(model.draw(renderPass)).toBe(true);
    renderPass.end();
  } finally {
    restoreProps();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

/** Sets device props for one test and returns a function that restores them. */
function setDeviceProps(device: Device, props: Partial<DeviceProps>): () => void {
  const deviceProps = device.props as Record<string, unknown>;
  const previousProps = Object.fromEntries(Object.keys(props).map(key => [key, deviceProps[key]]));
  Object.assign(deviceProps, props);
  return () => {
    Object.assign(deviceProps, previousProps);
  };
}

function createTarget(
  device: Device,
  format: TextureFormatColor = 'rgba8unorm'
): {framebuffer: Framebuffer; texture: Texture} {
  const texture = device.createTexture({
    width: 1,
    height: 1,
    format,
    usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({width: 1, height: 1, colorAttachments: [texture]});
  return {framebuffer, texture};
}

/** Reads the red channel of the single pixel of a 1x1 rgba8unorm texture. */
async function readRedChannel(texture: Texture): Promise<number> {
  const layout = texture.computeMemoryLayout({width: 1, height: 1});
  const buffer = texture.device.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width: 1, height: 1}, buffer);
    const bytes = await buffer.readAsync(0, layout.byteLength);
    return bytes[0];
  } finally {
    buffer.destroy();
  }
}
