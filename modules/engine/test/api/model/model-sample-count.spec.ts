// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import {Model} from '@luma.gl/engine/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

/** Draws one point at the center of clip space with a constant color. */
const POINT_WGSL = /* WGSL */ `
@vertex fn vertexMain() -> @builtin(position) vec4<f32> {
  return vec4<f32>(0.0, 0.0, 0.5, 1.0);
}

@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0, 1.0, 1.0, 1.0);
}
`;

it.each([
  false,
  true
])('Model matches a multisampled WebGPU canvas with alpha-to-coverage %s', async sampleAlphaToCoverageEnabled => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const reportedErrors = vi.spyOn(device, 'reportError');
  const canvasContext = device.createCanvasContext({
    canvas: new OffscreenCanvas(1, 1),
    samples: 4
  });
  const model = new Model(device, {
    id: 'model-canvas-sample-count-test',
    source: POINT_WGSL,
    topology: 'point-list',
    vertexCount: 1,
    parameters: {depthWriteEnabled: true, depthCompare: 'less-equal', sampleAlphaToCoverageEnabled}
  });
  try {
    // Initial pipeline creation must be valid even before the first pass supplies its sample count.
    if (sampleAlphaToCoverageEnabled) expect(model.pipeline.props.parameters?.sampleCount).toBe(4);
    const renderPass = device.beginRenderPass({
      framebuffer: canvasContext.getCurrentFramebuffer(),
      clearColor: [0, 0, 0, 1],
      clearDepth: 1
    });
    expect(model.draw(renderPass)).toBe(true);
    // Per-draw pipeline overrides select another pipeline, which must match the canvas too.
    expect(model.draw(renderPass, {pipelineParameters: {cullMode: 'back'}})).toBe(true);
    renderPass.end();
    device.submit();
    await device.handle.queue.onSubmittedWorkDone();
    // A pipeline whose sample count differs from the pass fails SetPipeline.
    expect(reportedErrors.mock.calls.map(([error]) => error.message)).toEqual([]);
  } finally {
    reportedErrors.mockRestore();
    model.destroy();
    canvasContext.destroy();
  }
});

it('Model keeps an explicit sampleCount on WebGPU', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const reportedErrors = vi.spyOn(device, 'reportError');
  // The application owns the multisampled texture and resolves it itself, so the framebuffer
  // reports one sample per pixel and only the model's own sampleCount matches the attachment.
  const multisampledTexture = device.createTexture({
    width: 1,
    height: 1,
    samples: 4,
    format: 'rgba8unorm',
    usage: Texture.RENDER_ATTACHMENT
  });
  const resolveTexture = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    width: 1,
    height: 1,
    colorAttachments: [multisampledTexture]
  });
  const model = new Model(device, {
    id: 'model-explicit-sample-count-test',
    source: POINT_WGSL,
    topology: 'point-list',
    vertexCount: 1,
    parameters: {sampleCount: 4}
  });
  try {
    const renderPass = device.beginRenderPass({
      framebuffer,
      resolveTargets: [resolveTexture.view],
      clearColor: [0, 0, 0, 0]
    });
    expect(model.draw(renderPass)).toBe(true);
    renderPass.end();
    device.submit();
    expect(await readRedChannel(resolveTexture)).toBe(255);
    expect(reportedErrors.mock.calls.map(([error]) => error.message)).toEqual([]);
  } finally {
    reportedErrors.mockRestore();
    model.destroy();
    framebuffer.destroy();
    resolveTexture.destroy();
    multisampledTexture.destroy();
  }
});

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
