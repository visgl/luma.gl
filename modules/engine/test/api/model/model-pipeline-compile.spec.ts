// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import {Model, type ModelProps} from '@luma.gl/engine/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

/** Draws one point at the center of clip space. Each test has its own source, so its own pipelines. */
const getSource = (red: number) => /* WGSL */ `
@vertex fn vertexMain() -> @builtin(position) vec4<f32> {
  return vec4<f32>(0.0, 0.0, 0.5, 1.0);
}

@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(${red.toFixed(4)}, 0.0, 0.0, 1.0);
}
`;

async function setup(red: number) {
  const device = await getWebGPUTestDevice();
  if (!device) return null;
  const compile = vi.spyOn(device.handle, 'createRenderPipeline');
  const reportError = vi.spyOn(device, 'reportError');
  const model = new Model(device, {
    id: 'model-pipeline-compile-test',
    source: getSource(red),
    topology: 'point-list',
    vertexCount: 1
  });
  return {
    device,
    model,
    compile,
    getErrors: () => reportError.mock.calls.map(([error]) => error.message),
    restore: () => {
      model.destroy();
      compile.mockRestore();
      reportError.mockRestore();
    }
  };
}

it('Model compiles only the pipeline that draws on WebGPU', async () => {
  const context = await setup(1);
  if (!context) return;
  const {device, model, compile, getErrors, restore} = context;
  const texture = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    width: 1,
    height: 1,
    colorAttachments: [texture],
    depthStencilAttachment: 'depth24plus'
  });
  try {
    expect(compile, 'the constructor does not know the attachments').not.toHaveBeenCalled();

    // The pass sets the attachment formats, and the draw sets the parameters.
    for (let frame = 0; frame < 2; frame++) {
      const renderPass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0]});
      expect(
        model.draw(renderPass, {
          pipelineParameters: {depthCompare: 'always', depthWriteEnabled: false}
        })
      ).toBe(true);
      renderPass.end();
      device.submit();
    }
    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile.mock.calls[0][0].depthStencil).toMatchObject({
      format: 'depth24plus',
      depthCompare: 'always'
    });

    const layout = texture.computeMemoryLayout({width: 1, height: 1});
    const buffer = device.createBuffer({
      byteLength: layout.byteLength,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    texture.readBuffer({width: 1, height: 1}, buffer);
    expect((await buffer.readAsync(0, layout.byteLength))[0]).toBe(255);
    buffer.destroy();
    expect(getErrors()).toEqual([]);
  } finally {
    restore();
    framebuffer.destroy();
    texture.destroy();
  }
});

it('A read of the pipeline status compiles the pipeline of a Model on WebGPU', async () => {
  const context = await setup(0.5);
  if (!context) return;
  const {model, compile, getErrors, restore} = context;
  try {
    expect(model.pipeline.isErrored).toBe(false);
    expect(compile, 'no error is known before the compilation').not.toHaveBeenCalled();

    expect(model.pipeline.isPending).toBe(true);
    expect(model.pipeline.linkStatus).toBe('pending');
    expect(compile).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(model.pipeline.linkStatus).toBe('success'));
    expect(compile).toHaveBeenCalledTimes(1);
    expect(getErrors()).toEqual([]);
  } finally {
    restore();
  }
});

it('Model.createAsync compiles a cached pipeline that another Model did not draw with', async () => {
  const context = await setup(0.125);
  if (!context) return;
  const {device, model, compile, restore} = context;
  const compileAsync = vi.spyOn(device.handle, 'createRenderPipelineAsync');
  let asyncModel: Model | undefined;
  try {
    expect(compile).not.toHaveBeenCalled();
    asyncModel = await Model.createAsync(device, {
      id: 'model-pipeline-compile-async-test',
      source: getSource(0.125),
      topology: 'point-list',
      vertexCount: 1
    });
    expect(asyncModel.pipeline, 'the models share the cached pipeline').toBe(model.pipeline);
    expect(compileAsync).toHaveBeenCalledTimes(1);
    expect(compile, 'the compilation does not block the page').not.toHaveBeenCalled();
    expect(asyncModel.pipeline.linkStatus).toBe('success');
  } finally {
    asyncModel?.destroy();
    compileAsync.mockRestore();
    restore();
  }
});

it.each([
  {debug: true, red: 0.375},
  {debug: false, red: 0.4375}
])('Model.createAsync rejects an invalid cached pipeline with debug=$debug', async ({
  debug,
  red
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  // Without `debug`, the device does not read the errors of synchronous calls.
  const deviceProps = device.props as {debug: boolean};
  const previousDebug = deviceProps.debug;
  deviceProps.debug = debug;
  const reportError = vi.spyOn(device, 'reportError').mockImplementation(() => () => {});
  // A float fragment output cannot write to an integer color attachment.
  const props: ModelProps = {
    source: getSource(red),
    topology: 'point-list',
    vertexCount: 1,
    colorAttachmentFormats: ['rgba8uint']
  };
  const model = new Model(device, {...props, id: 'model-pipeline-compile-invalid-test'});
  try {
    const {pipeline} = model;
    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(
        Model.createAsync(device, {...props, id: 'model-pipeline-compile-async-invalid-test'})
      ).rejects.toThrow(/creation failed/);
    }
    expect(pipeline.linkStatus).toBe('error');
    expect(pipeline.destroyed, 'the first model still owns the pipeline').toBe(false);
    expect(reportError).toHaveBeenCalledTimes(1);
  } finally {
    model.destroy();
    reportError.mockRestore();
    deviceProps.debug = previousDebug;
  }
});

it('A synchronous use does not hide the error of an invalid pipeline without debug', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const deviceProps = device.props as {debug: boolean};
  const previousDebug = deviceProps.debug;
  deviceProps.debug = false;
  const reportError = vi.spyOn(device, 'reportError').mockImplementation(() => () => {});
  const model = new Model(device, {
    id: 'model-pipeline-compile-hidden-error-test',
    source: getSource(0.3125),
    topology: 'point-list',
    vertexCount: 1,
    // A float fragment output cannot write to an integer color attachment.
    colorAttachmentFormats: ['rgba8uint']
  });
  try {
    const {pipeline} = model;
    const compilation = pipeline._waitForCompilation!();
    expect(pipeline.handle).toBeTruthy();
    await expect(compilation).rejects.toThrow(/creation failed/);
    expect(pipeline.linkStatus).toBe('error');
    expect(reportError).toHaveBeenCalledTimes(1);
  } finally {
    model.destroy();
    reportError.mockRestore();
    deviceProps.debug = previousDebug;
  }
});

it('A destroyed pipeline does not compile on WebGPU', async () => {
  const context = await setup(0.25);
  if (!context) return;
  const {model, compile, restore} = context;
  try {
    const {pipeline} = model;
    pipeline.destroy();
    expect(pipeline.handle).toBe(null);
    expect(pipeline.linkStatus).toBe('pending');
    expect(compile).not.toHaveBeenCalled();
  } finally {
    restore();
  }
});

it('device.createRenderPipeline compiles at once on WebGPU', async () => {
  const context = await setup(0.75);
  if (!context) return;
  const {device, compile, restore} = context;
  const shader = device.createShader({source: getSource(0.75)});
  try {
    const pipeline = device.createRenderPipeline({
      vs: shader,
      fs: shader,
      topology: 'point-list',
      shaderLayout: {attributes: [], bindings: []}
    });
    expect(compile).toHaveBeenCalledTimes(1);
    pipeline.destroy();
  } finally {
    restore();
    shader.destroy();
  }
});
