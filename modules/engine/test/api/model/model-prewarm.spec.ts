// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {luma, PendingRenderPipeline, PipelineFactory} from '@luma.gl/core/api';
import {webgl2Adapter, type WebGLDevice} from '@luma.gl/core/webgl';
import {Model} from '@luma.gl/engine/api';

const VS = `#version 300 es
  void main() { gl_Position = vec4(0.0, 0.0, 0.0, 1.0); }
`;

const FS = `#version 300 es
  precision highp float;
  out vec4 fragColor;
  void main() { fragColor = vec4(1.0); }
`;

async function createPrewarmTestDevice(): Promise<WebGLDevice | null> {
  try {
    return (await luma.createDevice({
      id: 'model-prewarm-test-device',
      type: 'webgl',
      adapters: [webgl2Adapter],
      createCanvasContext: {width: 1, height: 1},
      debug: false,
      _cachePipelines: true,
      _sharePipelines: true
    })) as WebGLDevice;
  } catch {
    return null;
  }
}

it('Model created in a prewarm scope skips its draw, then draws with a real pipeline', async () => {
  const device = await createPrewarmTestDevice();
  if (!device) return;
  const {gl} = device;
  const linkProgram = gl.linkProgram;
  let linkCount = 0;
  gl.linkProgram = function (program) {
    linkCount++;
    return linkProgram.call(this, program);
  };
  try {
    const prewarm = PipelineFactory.beginPrewarm(device);
    if (!prewarm.active) {
      PipelineFactory.endPrewarm(device, prewarm);
      return;
    }
    let model: Model;
    let ready: Promise<void>;
    try {
      model = new Model(device, {id: 'prewarm-model', vs: VS, fs: FS, vertexCount: 1});
      expect(model.pipeline).toBeInstanceOf(PendingRenderPipeline);
      const renderPass = device.beginRenderPass({});
      expect(model.draw(renderPass), 'A prewarm pipeline does not draw').toBe(false);
      renderPass.end();
    } finally {
      ready = PipelineFactory.endPrewarm(device, prewarm);
    }
    expect(linkCount).toBe(1);
    await ready;

    const renderPass = device.beginRenderPass({});
    expect(model.draw(renderPass), 'The first draw after the scope succeeds').toBe(true);
    renderPass.end();
    expect(model.pipeline).not.toBeInstanceOf(PendingRenderPipeline);
    expect(model.pipeline.linkStatus).toBe('success');
    expect(linkCount, 'The real pipeline reuses the linked program').toBe(1);

    model.destroy();
    prewarm.release();
  } finally {
    gl.linkProgram = linkProgram;
    device.destroy();
  }
});
