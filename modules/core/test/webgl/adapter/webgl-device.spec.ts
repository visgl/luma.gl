// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {webgl2Adapter} from '@luma.gl/core/webgl';
import {expect, it, vi} from 'vitest';

it('WebGLDevice sets signed and unsigned integer constants with fewer than four components', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});
  const {gl} = device;

  try {
    device.setConstantAttributeWebGL(0, new Int32Array([-12, 3]));
    expect(gl.getError()).toBe(gl.NO_ERROR);
    expect(gl.getVertexAttrib(0, gl.CURRENT_VERTEX_ATTRIB)).toEqual(new Int32Array([-12, 3, 0, 1]));

    device.setConstantAttributeWebGL(1, new Uint32Array([0xffffffff]));
    expect(gl.getError()).toBe(gl.NO_ERROR);
    expect(gl.getVertexAttrib(1, gl.CURRENT_VERTEX_ATTRIB)).toEqual(
      new Uint32Array([0xffffffff, 0, 0, 1])
    );
  } finally {
    device.destroy();
  }
});

it('WebGLDevice filters 16-bit float formats without a WebGL 1 extension', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});

  try {
    // OpenGL ES 3.0 makes 16-bit float formats filterable in the core specification.
    expect(device.features.has('float16-filterable-webgl')).toBe(true);
    for (const format of ['r16float', 'rg16float', 'rgba16float'] as const) {
      expect(device.getTextureFormatCapabilities(format).filter, format).toBe(true);
    }
    // 32-bit float filtering still needs OES_texture_float_linear.
    const hasFloat32Linear = Boolean(device.gl.getExtension('OES_texture_float_linear'));
    expect(device.getTextureFormatCapabilities('rgba32float').filter).toBe(hasFloat32Linear);
  } finally {
    device.destroy();
  }
});

// TODO - duplicates core spec?
it('WebGLDevice#lost (Promise)', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});

  // Wrap in a promise to make sure tape waits for us
  await new Promise<void>(resolve => {
    setTimeout(() => {
      void device.lost.then(cause => {
        expect(cause.reason, `Context lost: ${cause.message}`).toBe('destroyed');
        resolve();
      });
    }, 0);
    device.loseDevice();
  });

  device.destroy();
});

it('WebGLDevice#loseDevice marks the wrapper lost before native context loss', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});
  const loseContext = vi.fn();
  device.extensions.WEBGL_lose_context = {loseContext, restoreContext: () => {}};

  try {
    expect(device.loseDevice()).toBe(true);
    expect(loseContext).toHaveBeenCalledOnce();
    expect(device.gl.isContextLost(), 'native context remains active').toBe(false);
    expect(device.isLost, 'wrapper reports loss synchronously').toBe(true);
    await expect(device.lost).resolves.toMatchObject({reason: 'destroyed'});
  } finally {
    device.destroy();
  }
});

it('WebGLDevice#loseDevice remains lost after a simulated context restoration', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});
  const extension = device.gl.getExtension('WEBGL_lose_context');
  expect(extension).not.toBeNull();

  try {
    expect(device.loseDevice(), 'native context loss was requested').toBe(true);
    expect(device.isLost, 'wrapper reports loss synchronously').toBe(true);
    await expect(device.lost).resolves.toMatchObject({reason: 'destroyed'});

    // Simulate native restoration independently of browser-specific restoration timing.
    const isContextLost = vi.spyOn(device.gl, 'isContextLost').mockReturnValue(false);
    device.canvasContext.canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(device.isLost, 'device remains lost after restoration').toBe(true);
    isContextLost.mockRestore();
  } finally {
    device.destroy();
  }
});

it('WebGLDevice#loseDevice marks the wrapper lost without WEBGL_lose_context', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});
  device.extensions.WEBGL_lose_context = null;

  expect(device.isLost, 'device starts active').toBe(false);
  expect(device.loseDevice(), 'native context loss was unavailable').toBe(false);
  expect(device.isLost, 'loseDevice synchronously marks the wrapper lost').toBe(true);
  await expect(device.lost).resolves.toMatchObject({reason: 'destroyed'});
  expect(device.gl.isContextLost(), 'native context remains usable').toBe(false);
  const buffer = device.createBuffer({byteLength: 16});
  buffer.destroy();

  device.destroy();
});

it('WebGLDevice#lost classifies external context loss as unknown', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});

  device.canvasContext.canvas.dispatchEvent(new Event('webglcontextlost'));

  await expect(device.lost).resolves.toMatchObject({reason: 'unknown'});
  device.destroy();
});

it('WebGLDevice#destroy marks the device lost', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});

  expect(device.isLost, 'device starts active').toBe(false);
  device.destroy();
  expect(device.isLost, 'destroy synchronously marks the device lost').toBe(true);
});

it('WebGLDevice async disposal drains a borrowed context and releases its fence', async () => {
  const gl = document.createElement('canvas').getContext('webgl2')!;
  const device = await webgl2Adapter.attach(gl);
  const fence = device.createFence();
  const createFence = vi.spyOn(device, 'createFence').mockReturnValueOnce(fence);

  await device[Symbol.asyncDispose]();

  expect(createFence).toHaveBeenCalledOnce();
  expect(fence.isSignaled()).toBe(true);
  expect(fence.destroyed).toBe(true);
  expect(device.isLost).toBe(true);
  expect(gl.isContextLost()).toBe(false);
});

it('WebGLDevice drains again when a reused wrapper enters another scope', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, _reuseDevices: true});
  const createFence = vi.spyOn(device, 'createFence');

  try {
    await device[Symbol.asyncDispose]();
    expect(device.isLost).toBe(false);
    await device[Symbol.asyncDispose]();
    expect(createFence).toHaveBeenCalledTimes(2);
    expect(device.isLost).toBe(false);
  } finally {
    device.loseDevice();
  }
});

it('WebGLDevice rejects resource creation while its context is lost', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, debug: false});
  const resourceCounts = device.statsManager.getStats('Resource Counts');
  const resourcesBeforeLoss = resourceCounts.get('Resources Active').count;

  try {
    const extension = device.gl.getExtension('WEBGL_lose_context');
    expect(extension).not.toBeNull();
    extension!.loseContext();
    await device.lost;

    const createResources = [
      () => device.createBuffer({byteLength: 16}),
      () => device.createTexture({width: 1, height: 1}),
      () => device.createSampler({}),
      () =>
        device.createShader({
          stage: 'vertex',
          source: 'void main() { gl_Position = vec4(0.0); }'
        })
    ];

    for (const createResource of createResources) {
      expect(createResource).toThrowError('WebGL context is lost');
      expect(resourceCounts.get('Resources Active').count).toBe(resourcesBeforeLoss);
    }
  } finally {
    device.destroy();
  }
});

it('preserves a borrowed context and releases an explicitly owned attachment', async () => {
  const gl = document.createElement('canvas').getContext('webgl2')!;
  const borrowed = await webgl2Adapter.attach(gl);
  expect(borrowed.ownsHandle).toBe(false);
  borrowed.destroy();
  borrowed.destroy();
  expect(gl.isContextLost()).toBe(false);

  const owned = await webgl2Adapter.attach(gl, {ownsHandle: true});
  expect(owned.ownsHandle).toBe(true);
  owned.destroy();
  owned.destroy();
  expect(gl.isContextLost()).toBe(true);
});

it('lets the owner destroy an explicitly owned reusable device', async () => {
  const canvas = document.createElement('canvas');
  const props = {ownsHandle: true, _reuseDevices: true, createCanvasContext: {canvas}};
  const device = await webgl2Adapter.create(props);
  expect(await webgl2Adapter.create(props)).toBe(device);
  device.destroy();
  expect(device.gl.isContextLost()).toBe(true);
});

it('detaches an exclusive wrapper when explicit context loss is unavailable', async () => {
  const canvas = document.createElement('canvas');
  const device = await webgl2Adapter.create({
    createCanvasContext: {canvas},
    ownsHandle: true
  });
  const gl = device.gl;
  const getExtension = vi.spyOn(device, 'getExtension').mockReturnValue({});
  device.destroy();
  expect(getExtension).toHaveBeenCalledWith('WEBGL_lose_context');
  expect(device.isLost).toBe(true);
  expect(gl.isContextLost()).toBe(false);
  const replacement = await webgl2Adapter.attach(gl);
  replacement.destroy();
  gl.getExtension('WEBGL_lose_context')?.loseContext();
});

it('snapshots native WebGL state and avoids wrapping setters again after reattachment', async () => {
  const gl = document.createElement('canvas').getContext('webgl2')!;
  const read = gl.getParameter.bind(gl);
  const setDepthMask = gl.depthMask.bind(gl);
  setDepthMask(false);
  const first = await webgl2Adapter.attach(gl);
  gl.depthMask(true);
  expect(read(gl.DEPTH_WRITEMASK)).toBe(true);
  first.destroy();

  setDepthMask(true);
  const second = await webgl2Adapter.attach(gl);
  gl.depthMask(false);
  expect(read(gl.DEPTH_WRITEMASK)).toBe(false);
  second.destroy();
  gl.getExtension('WEBGL_lose_context')?.loseContext();
});

it('reports no ownership for implicit WebGL device reuse', async () => {
  const device = await webgl2Adapter.create({createCanvasContext: true, _reuseDevices: true});
  expect(device.ownsHandle).toBe(false);
  device.destroy();
  expect(device.isLost).toBe(false);
  device.loseDevice();
});

it('attached WebGL follows owner resizes across reuse without clearing the canvas', async () => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2')!;
  const device = await webgl2Adapter.attach(gl);
  const context = device.getDefaultCanvasContext();
  try {
    const framebuffer = context.getCurrentFramebuffer();
    if (!framebuffer) throw new Error('Expected a drawable test canvas');
    canvas.width = 128;
    canvas.height = 64;
    const reattached = await webgl2Adapter.attach(gl);
    expect(reattached).toBe(device);
    expect(context.getDrawingBufferSize()).toEqual([128, 64]);
    expect([context.drawingBufferWidth, context.drawingBufferHeight]).toEqual([128, 64]);

    gl.clearColor(1, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    expect(context.getCurrentFramebuffer()).toBe(framebuffer);
    expect([framebuffer.width, framebuffer.height]).toEqual([128, 64]);
    const pixel = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    expect([...pixel]).toEqual([255, 0, 0, 255]);

    context.setDrawingBufferSize(100, 50);
    expect(canvas.width).toBe(128);
    context.getCurrentFramebuffer();
    expect([canvas.width, canvas.height]).toEqual([100, 50]);
    canvas.height = 60;
    expect(context.getCurrentFramebuffer()?.height).toBe(60);
    canvas.width = 0;
    expect(context.getCurrentFramebuffer()).toBeNull();
    expect(canvas.width).toBe(0);
    canvas.width = 42;
    expect(context.getCurrentFramebuffer()?.getViewport()).toEqual([0, 0, 42, 60]);
  } finally {
    device.destroy();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
});

it('WebGL single-axis requests preserve the other canvas dimension or pending request', async () => {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2')!;
  const device = await webgl2Adapter.attach(gl);
  const context = device.getDefaultCanvasContext();
  const width = vi.spyOn(gl, 'drawingBufferWidth', 'get').mockReturnValue(0);
  const height = vi.spyOn(gl, 'drawingBufferHeight', 'get').mockReturnValue(64);
  try {
    context.drawingBufferWidth = 200;
    context._resizeDrawingBufferIfNeeded();
    expect([canvas.width, canvas.height]).toEqual([200, 150]);
    context.drawingBufferHeight = 100;
    context._resizeDrawingBufferIfNeeded();
    expect([canvas.width, canvas.height]).toEqual([200, 100]);

    context.drawingBufferWidth = 250;
    context.drawingBufferHeight = 125;
    expect(context.getDrawingBufferSize()).toEqual([250, 125]);
    canvas.height = 120;
    context.drawingBufferWidth = 240;
    expect(context.getDrawingBufferSize()).toEqual([240, 120]);
  } finally {
    width.mockRestore();
    height.mockRestore();
    device.destroy();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
});
