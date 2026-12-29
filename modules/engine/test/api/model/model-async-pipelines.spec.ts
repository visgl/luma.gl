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
import {ClipSpace, gpuModel, Model, TextureTransform, type ModelProps} from '@luma.gl/engine/api';
import {GPUGraph} from '@luma.gl/graph/api';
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
    const createRenderPipelineAsync = vi.spyOn(device.handle, 'createRenderPipelineAsync');
    const firstPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(model.draw(firstPass), 'no draw with a pending pipeline').toBe(false);
    firstPass.end();
    expect(model.needsRedraw()).toBe('waiting for render pipeline compilation');
    // The draw can replace the pipeline to match the attachment formats of the pass.
    const pendingPipeline = model.pipeline;
    expect(pendingPipeline.isPending).toBe(true);
    await pendingPipeline._compileAsync!();
    expect(
      createRenderPipelineAsync,
      'only the pipeline that draws compiles'
    ).toHaveBeenCalledOnce();
    createRenderPipelineAsync.mockRestore();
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
    expect(model.needsRedraw()).toBe('waiting for render pipeline compilation');
    await vi.waitFor(() => expect(model.needsRedraw()).toBe('render pipeline ready'));
    expect(drawVariant(), 'the cached variant draws when it is ready').toBe(true);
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
    await pipeline._compileAsync!();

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
    const compilation = pipeline._compileAsync!();
    expect(compilation).toBeTruthy();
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

it('A use that needs an async WebGPU pipeline at once compiles it synchronously', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const onRenderPipelineReady = vi.fn();
  const restoreProps = setDeviceProps(device, {
    _asyncRenderPipelines: true,
    _onRenderPipelineReady: onRenderPipelineReady
  });
  const model = new Model(device, {
    id: 'model-async-pipeline-handle-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  try {
    const {pipeline} = model;
    const compilation = pipeline._compileAsync!();
    const handle = pipeline.handle;
    expect(handle).toBeTruthy();
    await compilation;
    expect(pipeline.handle, 'the later result does not replace the pipeline').toBe(handle);
    expect(onRenderPipelineReady).not.toHaveBeenCalledWith(pipeline);
    await vi.waitFor(() => expect(pipeline.linkStatus).toBe('success'));
  } finally {
    restoreProps();
    model.destroy();
  }
});

it('Model draws at once after a synchronous use of its async WebGPU pipeline', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-synchronous-use-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  const draw = (): boolean => {
    const renderPass = device.beginRenderPass({framebuffer: target.framebuffer});
    const drew = model.draw(renderPass);
    renderPass.end();
    return drew;
  };
  try {
    expect(draw()).toBe(false);
    expect(model.pipeline.handle).toBeTruthy();
    expect(draw(), 'the native pipeline is usable').toBe(true);
    device.submit();
  } finally {
    restoreProps();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('Model reports a ready async WebGPU pipeline when nothing read the waiting reason', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-unread-reason-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  try {
    const renderPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(model.draw(renderPass)).toBe(false);
    renderPass.end();
    await model.pipeline._compileAsync!();
    expect(model.needsRedraw()).toBe('render pipeline ready');
  } finally {
    restoreProps();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('Model compiles a draw-parameter variant at once without a pipeline cache', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {
    _asyncRenderPipelines: true,
    _cachePipelines: false
  });
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-uncached-variant-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  try {
    const renderPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(model.draw(renderPass, {pipelineParameters: {colorMask: 0x1}})).toBe(true);
    renderPass.end();
    device.submit();
  } finally {
    model.destroy();
    restoreProps();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('Model.createAsync rejects an invalid cached pipeline with _asyncRenderPipelines', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const reportedErrors = vi.spyOn(device, 'reportError').mockImplementation(() => () => {});
  const props: ModelProps = {
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1,
    // A float fragment output cannot write to an integer color attachment.
    colorAttachmentFormats: ['rgba8uint']
  };
  const model = new Model(device, {...props, id: 'model-async-pipeline-invalid-test'});
  try {
    await expect(
      Model.createAsync(device, {...props, id: 'model-async-pipeline-create-invalid-test'})
    ).rejects.toThrow(/creation failed/);
    expect(model.pipeline.linkStatus).toBe('error');
  } finally {
    restoreProps();
    reportedErrors.mockRestore();
    model.destroy();
  }
});

it('A graph draws in its first run with _asyncRenderPipelines', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const graph = new GPUGraph();
  graph.add(
    gpuModel({
      source: getPointSource(Math.random()),
      shaderLayout: {attributes: [], bindings: []},
      topology: 'point-list'
    }),
    {
      id: 'draw-point',
      draw: {vertexCount: 1},
      colors: [{output: 'result', format: 'rgba8unorm', extent: {width: 1, height: 1}}]
    }
  );
  const compiled = graph.compile<{result: Texture}>(device, {outputs: ['result']});
  const target = createTarget(device);
  try {
    await compiled.run({}, {outputTargets: {result: target.texture}});
    expect(await readRedChannel(target.texture)).toBe(255);
  } finally {
    restoreProps();
    compiled.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('TextureTransform draws in its first run with _asyncRenderPipelines', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const target = createTarget(device);
  const source = getPointSource(Math.random());
  const transform = new TextureTransform(device, {
    source,
    vs: source,
    fs: source,
    topology: 'point-list',
    vertexCount: 1,
    targetTexture: target.texture,
    targetTextureChannels: 4,
    targetTextureVarying: 'unused'
  });
  try {
    transform.run({clearColor: [0, 0, 0, 0]});
    expect(await readRedChannel(target.texture)).toBe(255);
  } finally {
    restoreProps();
    transform.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('A render bundle records its first draw with _asyncRenderPipelines', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-bundle-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  const encoder = device.createRenderBundleEncoder({
    colorAttachmentFormats: ['rgba8unorm'],
    depthStencilAttachmentFormat: false
  });
  try {
    expect(model.draw(encoder)).toBe(true);
    const bundle = encoder.finish();
    const renderPass = device.beginRenderPass({
      framebuffer: target.framebuffer,
      clearColor: [0, 0, 0, 0]
    });
    renderPass.executeBundles([bundle]);
    renderPass.end();
    device.submit();
    expect(await readRedChannel(target.texture)).toBe(255);
    bundle.destroy();
  } finally {
    restoreProps();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('A ClipSpace pass draws at once with _asyncRenderPipelines', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const target = createTarget(device);
  const clipSpace = new ClipSpace(device, {
    id: 'model-async-pipeline-clip-space-test',
    source: /* wgsl */ `
@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0, ${Math.random().toFixed(4)}, 0.0, 1.0);
}
`
  });
  try {
    const renderPass = device.beginRenderPass({framebuffer: target.framebuffer});
    expect(clipSpace.draw(renderPass)).toBe(true);
    renderPass.end();
    device.submit();
    expect(await readRedChannel(target.texture)).toBe(255);
  } finally {
    restoreProps();
    clipSpace.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
});

it('A failed async WebGPU pipeline is never without a status', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const restoreProps = setDeviceProps(device, {_asyncRenderPipelines: true});
  const reportedErrors = vi.spyOn(device, 'reportError').mockImplementation(() => () => {});
  const compile = vi
    .spyOn(device.handle, 'createRenderPipelineAsync')
    .mockRejectedValue(new Error('invalid'));
  const model = new Model(device, {
    id: 'model-async-pipeline-error-gap-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  try {
    const {pipeline} = model;
    // A draw can come after each microtask. It must see the compilation or the error.
    for (let microtask = 0; microtask < 10; microtask++) {
      expect(Boolean(pipeline._compileAsync!()) || pipeline.isErrored).toBe(true);
      await Promise.resolve();
    }
    expect(pipeline.isErrored).toBe(true);
  } finally {
    restoreProps();
    compile.mockRestore();
    reportedErrors.mockRestore();
    model.destroy();
  }
});

it('A failed async WebGPU draw variant does not request endless redraws', async () => {
  await testVariants(async ({draw, compilations, model}) => {
    expect(draw(0x1)).toBe(false);
    compilations[0].reject(new Error('invalid'));
    await vi.waitFor(() =>
      expect(model.needsRedraw()).toBe('render pipeline initialization failed')
    );
    expect(draw(0x1)).toBe(false);
    expect(model.needsRedraw()).toBe(false);
  });
});

it('A ready async WebGPU pipeline replaces the reason of an older failure', async () => {
  await testVariants(async ({draw, compilations, model, getErrorCount, onReady}) => {
    expect(draw(0x1)).toBe(false);
    expect(draw(0x2)).toBe(false);
    compilations[0].reject(new Error('invalid'));
    await vi.waitFor(() => expect(getErrorCount()).toBe(1));
    compilations[1].resolve({label: ''} as GPURenderPipeline);
    await vi.waitFor(() => expect(onReady).toHaveBeenCalledOnce());
    await Promise.resolve();
    expect(model.needsRedraw()).toBe('render pipeline ready');
  });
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
    expect(model.pipeline._compileAsync).toBe(undefined);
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

type VariantTest = {
  model: Model;
  /** Draws with one color mask, so with one pipeline variant. */
  draw: (colorMask: number) => boolean;
  /** The compilations that the draws started, in order. */
  compilations: PromiseWithResolvers<GPURenderPipeline>[];
  getErrorCount: () => number;
  onReady: ReturnType<typeof vi.fn>;
};

/** Runs a test that controls when the compilation of each draw variant ends. */
async function testVariants(run: (test: VariantTest) => Promise<void>): Promise<void> {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const onReady = vi.fn();
  const restoreProps = setDeviceProps(device, {
    _asyncRenderPipelines: true,
    _onRenderPipelineReady: onReady
  });
  const reportedErrors = vi.spyOn(device, 'reportError').mockImplementation(() => () => {});
  const compilations: PromiseWithResolvers<GPURenderPipeline>[] = [];
  const compile = vi.spyOn(device.handle, 'createRenderPipelineAsync').mockImplementation(() => {
    const compilation = Promise.withResolvers<GPURenderPipeline>();
    compilations.push(compilation);
    return compilation.promise;
  });
  const target = createTarget(device);
  const model = new Model(device, {
    id: 'model-async-pipeline-controlled-variant-test',
    source: getPointSource(Math.random()),
    topology: 'point-list',
    vertexCount: 1
  });
  const draw = (colorMask: number): boolean => {
    const renderPass = device.beginRenderPass({framebuffer: target.framebuffer});
    const drew = model.draw(renderPass, {pipelineParameters: {colorMask}});
    renderPass.end();
    return drew;
  };
  try {
    await run({
      model,
      draw,
      compilations,
      getErrorCount: () => reportedErrors.mock.calls.length,
      onReady
    });
  } finally {
    restoreProps();
    compile.mockRestore();
    reportedErrors.mockRestore();
    model.destroy();
    target.framebuffer.destroy();
    target.texture.destroy();
  }
}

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
