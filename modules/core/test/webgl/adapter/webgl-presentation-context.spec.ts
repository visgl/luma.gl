// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {webgl2Adapter} from '@luma.gl/core/webgl';
import {expect, it, vi} from 'vitest';

import {
  getNullTestDevice,
  getPresentationWebGLTestDevice,
  getWebGLTestDevice,
  getWebGPUTestDevice
} from '@luma.gl/core/test-utils';

it('WebGLPresentationContext delegates framebuffer sizing and present()', async () => {
  const device = await getPresentationWebGLTestDevice();
  if (!device) {
    expect(
      Boolean('OffscreenCanvas unavailable, skipped WebGL presentation-context test'),
      ''
    ).toBe(true);
    void 0;
    return;
  }

  const defaultCanvasContext = device.getDefaultCanvasContext();
  const defaultCanvas = defaultCanvasContext.canvas as OffscreenCanvas;
  const destinationCanvas = document.createElement('canvas');
  destinationCanvas.width = 64;
  destinationCanvas.height = 32;

  const originalGetContext = destinationCanvas.getContext.bind(destinationCanvas);
  const drawImageCalls: unknown[][] = [];
  destinationCanvas.getContext = ((contextId: '2d', options?: CanvasRenderingContext2DSettings) => {
    const context = originalGetContext(contextId, options);
    if (contextId === '2d' && context) {
      const originalDrawImage = context.drawImage.bind(context);
      context.drawImage = ((...args: Parameters<typeof context.drawImage>) => {
        drawImageCalls.push(args);
        return originalDrawImage(...args);
      }) as typeof context.drawImage;
    }
    return context;
  }) as typeof destinationCanvas.getContext;

  const presentationContext = device.createPresentationContext({canvas: destinationCanvas});
  const framebuffer = presentationContext.getCurrentFramebuffer();
  if (!framebuffer) throw new Error('Expected a drawable test canvas');

  expect(Boolean(framebuffer), 'presentation context returns a framebuffer').toBe(true);
  expect(defaultCanvas.width, 'default canvas width matches presentation width').toBe(64);
  expect(defaultCanvas.height, 'default canvas height matches presentation height').toBe(32);

  presentationContext.present();

  expect(drawImageCalls.length, 'present copies once into the destination canvas').toBe(1);
  expect(drawImageCalls[0][0], 'present copies from the default canvas').toBe(defaultCanvas);

  void 0;
});

it('WebGLPresentationContext supports sequential presentation contexts', async () => {
  const device = await getPresentationWebGLTestDevice();
  if (!device) {
    expect(
      Boolean('OffscreenCanvas unavailable, skipped sequential presentation-context test'),
      ''
    ).toBe(true);
    void 0;
    return;
  }

  const defaultCanvas = device.getDefaultCanvasContext().canvas as OffscreenCanvas;

  const firstCanvas = document.createElement('canvas');
  firstCanvas.width = 32;
  firstCanvas.height = 16;

  const secondCanvas = document.createElement('canvas');
  secondCanvas.width = 96;
  secondCanvas.height = 48;

  const firstPresentationContext = device.createPresentationContext({canvas: firstCanvas});
  firstPresentationContext.getCurrentFramebuffer();
  firstPresentationContext.present();

  expect(defaultCanvas.width, 'first presentation context resizes default canvas width').toBe(32);
  expect(defaultCanvas.height, 'first presentation context resizes default canvas height').toBe(16);

  const secondPresentationContext = device.createPresentationContext({canvas: secondCanvas});
  secondPresentationContext.getCurrentFramebuffer();
  secondPresentationContext.present();

  expect(defaultCanvas.width, 'second presentation context resizes default canvas width').toBe(96);
  expect(defaultCanvas.height, 'second presentation context resizes default canvas height').toBe(
    48
  );

  void 0;
});

it('WebGLPresentationContext skips present() for zero-sized destinations', async () => {
  const device = await getPresentationWebGLTestDevice();
  if (!device) {
    expect(
      Boolean('OffscreenCanvas unavailable, skipped zero-size presentation-context test'),
      ''
    ).toBe(true);
    void 0;
    return;
  }

  const destinationCanvas = document.createElement('canvas');
  destinationCanvas.width = 0;
  destinationCanvas.height = 0;

  const presentationContext = device.createPresentationContext({
    canvas: destinationCanvas,
    autoResize: false,
    width: 0,
    height: 0,
    useDevicePixels: false
  });

  expect(
    () => presentationContext.present(),
    'present is a no-op when the presentation canvas is zero-sized'
  ).not.toThrow();

  void 0;
});

it('WebGLPresentationContext fails without a default canvas context', async () => {
  const device = await getPresentationWebGLTestDevice();
  if (!device) {
    expect(Boolean('OffscreenCanvas unavailable, skipped missing-default-context test'), '').toBe(
      true
    );
    void 0;
    return;
  }

  const destinationCanvas = document.createElement('canvas');
  destinationCanvas.width = 8;
  destinationCanvas.height = 8;

  const originalCanvasContext = device.canvasContext;
  // @ts-expect-error testing failure path
  device.canvasContext = null;

  try {
    expect(
      () => device.createPresentationContext({canvas: destinationCanvas}),
      'constructor requires a default canvas context'
    ).toThrow(/Device has no default CanvasContext/);
  } finally {
    // @ts-expect-error restoring test state
    device.canvasContext = originalCanvasContext;
  }

  void 0;
});

it('WebGLPresentationContext fails when default canvas is not offscreen', async () => {
  const device = await getWebGLTestDevice();
  const destinationCanvas = document.createElement('canvas');

  expect(
    () => device.createPresentationContext({canvas: destinationCanvas}),
    'constructor requires an offscreen default canvas context'
  ).toThrow(/requires the default CanvasContext canvas to be an OffscreenCanvas/);

  void 0;
});

it('WebGLPresentationContext fails when destination canvas has no 2d context', async () => {
  const device = await getPresentationWebGLTestDevice();
  if (!device) {
    expect(
      Boolean('OffscreenCanvas unavailable, skipped destination-context failure test'),
      ''
    ).toBe(true);
    void 0;
    return;
  }

  const destinationCanvas = document.createElement('canvas');
  const originalGetContext = destinationCanvas.getContext.bind(destinationCanvas);

  destinationCanvas.getContext = ((contextId: string, options?: unknown) => {
    if (contextId === '2d') {
      return null;
    }
    return originalGetContext(contextId as any, options as any);
  }) as typeof destinationCanvas.getContext;

  expect(
    () => device.createPresentationContext({canvas: destinationCanvas}),
    'constructor requires a destination 2d context'
  ).toThrow(/Failed to create 2d presentation context/);

  void 0;
});

it('WebGPUPresentationContext renders directly to its destination canvas', async () => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    expect(Boolean('WebGPU unavailable, skipped WebGPU presentation-context test'), '').toBe(true);
    void 0;
    return;
  }

  const destinationCanvas = document.createElement('canvas');
  destinationCanvas.width = 32;
  destinationCanvas.height = 16;

  const presentationContext = webgpuDevice.createPresentationContext({
    canvas: destinationCanvas,
    width: 32,
    height: 16,
    autoResize: false,
    useDevicePixels: false
  });
  const framebuffer = presentationContext.getCurrentFramebuffer() as any;
  const secondFramebuffer = presentationContext.getCurrentFramebuffer() as any;

  expect(Boolean(framebuffer), 'WebGPU presentation context returns a framebuffer').toBe(true);
  expect(secondFramebuffer, 'WebGPU presentation context reuses its framebuffer wrapper').toBe(
    framebuffer
  );
  expect(
    secondFramebuffer.colorAttachments[0],
    'WebGPU presentation context reuses its texture view wrapper'
  ).toBe(framebuffer.colorAttachments[0]);
  expect(
    secondFramebuffer.colorAttachments[0].texture,
    'WebGPU presentation context reuses its texture wrapper'
  ).toBe(framebuffer.colorAttachments[0].texture);
  expect(destinationCanvas.width, 'destination canvas width is preserved').toBe(32);
  expect(destinationCanvas.height, 'destination canvas height is preserved').toBe(16);

  destinationCanvas.width = 48;
  expect(presentationContext.getDrawingBufferSize()).toEqual([48, 16]);
  const resized = presentationContext.getCurrentFramebuffer();
  if (!resized) throw new Error('Expected a drawable test canvas');
  expect(resized.colorAttachments[0].texture.width).toBe(48);
  expect(resized.depthStencilAttachment?.texture.width).toBe(48);

  expect(() => presentationContext.present(), 'present submits without copy step').not.toThrow();

  presentationContext.destroy();
  void 0;
});

it('WebGPUPresentationContext destroy() releases its depth attachment', async () => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    expect(Boolean('WebGPU unavailable, skipped WebGPU depth-attachment cleanup test'), '').toBe(
      true
    );
    void 0;
    return;
  }

  const destinationCanvas = document.createElement('canvas');
  destinationCanvas.width = 32;
  destinationCanvas.height = 16;

  const presentationContext = webgpuDevice.createPresentationContext({
    canvas: destinationCanvas,
    width: 32,
    height: 16,
    autoResize: false,
    useDevicePixels: false
  });

  const framebuffer = presentationContext.getCurrentFramebuffer();
  if (!framebuffer) throw new Error('Expected a drawable test canvas');
  const destroyDepth = vi.spyOn(framebuffer.depthStencilAttachment!.texture, 'destroy');
  const destroyColor = vi.spyOn(framebuffer.colorAttachments[0].texture, 'destroy');
  const destroyFramebuffer = vi.spyOn(framebuffer, 'destroy');
  presentationContext.destroy();
  expect(destroyDepth).toHaveBeenCalledTimes(1);
  expect(destroyColor).toHaveBeenCalledTimes(1);
  expect(destroyFramebuffer).toHaveBeenCalledTimes(1);
});
it('PresentationContext is unsupported on NullDevice', async () => {
  const nullDevice = await getNullTestDevice();
  expect(
    () => nullDevice.createPresentationContext({width: 1, height: 1}),
    'NullDevice rejects presentation contexts'
  ).toThrow(/not supported/);

  void 0;
});

it('WebGL presentation accepts a clamped buffer but rejects a different source canvas size', async ({
  skip
}) => {
  const device = await getPresentationWebGLTestDevice();
  if (!device) return skip();
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const context = device.createPresentationContext({canvas, autoResize: false});
  const source = device.getDefaultCanvasContext();
  const drawImage = vi.spyOn(canvas.getContext('2d')!, 'drawImage');
  // Simulate the entire allocation independently of the runner's backing store.
  const width = vi.spyOn(device.gl, 'drawingBufferWidth', 'get').mockReturnValue(48);
  const height = vi.spyOn(device.gl, 'drawingBufferHeight', 'get').mockReturnValue(32);
  try {
    const framebuffer = context.getCurrentFramebuffer();
    if (!framebuffer) throw new Error('Expected a drawable test canvas');
    expect([framebuffer.width, framebuffer.height]).toEqual([48, 32]);
    context.present();
    expect(drawImage).toHaveBeenCalledWith(source.canvas, 0, 0, 64, 32);

    height.mockReturnValue(0);
    context.present();
    expect(drawImage).toHaveBeenCalledTimes(1);
    height.mockReturnValue(32);

    source.setDrawingBufferSize(32, 16);
    expect(() => context.present()).toThrow(/does not match/);
    source.setDrawingBufferSize(64, 32);
    source.canvas.width = 60;
    expect(() => context.present()).toThrow(/does not match/);
    expect(drawImage).toHaveBeenCalledTimes(1);
  } finally {
    width.mockRestore();
    height.mockRestore();
    drawImage.mockRestore();
    context.destroy();
  }
});

for (const kind of ['canvas', 'presentation']) {
  it(`WebGPU ${kind} preserves the owner's current texture after a resize`, async ({skip}) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const canvas = document.createElement('canvas');
    const props = {canvas, autoResize: false};
    const context =
      kind === 'canvas'
        ? device.createCanvasContext(props)
        : device.createPresentationContext(props);
    try {
      context.getCurrentFramebuffer();
      canvas.width = 83;
      canvas.height = 47;
      const handle = canvas.getContext('webgpu')!;
      const ownerTexture = handle.getCurrentTexture();
      const framebuffer = context.getCurrentFramebuffer();
      if (!framebuffer) throw new Error('Expected a drawable test canvas');
      expect(handle.getCurrentTexture()).toBe(ownerTexture);
      expect(framebuffer.colorAttachments[0].texture.handle).toBe(ownerTexture);
      expect(framebuffer.depthStencilAttachment?.texture.width).toBe(83);
      expect(framebuffer.depthStencilAttachment?.texture.height).toBe(47);
      canvas.height = 0;
      const acquire = vi.spyOn(handle, 'getCurrentTexture');
      try {
        expect(context.getCurrentFramebuffer()).toBeNull();
        expect(acquire).not.toHaveBeenCalled();
        canvas.height = 31;
        expect(context.getCurrentFramebuffer()?.getViewport()).toEqual([0, 0, 83, 31]);
      } finally {
        acquire.mockRestore();
      }
    } finally {
      context.destroy();
    }
  });
}

for (const backend of ['webgpu', 'webgl']) {
  it(`${backend} skips collapsed canvases and resumes after a paired resize`, async ({skip}) => {
    // Use a dedicated source so this test never inherits a clamped or lost shared backing store.
    const device =
      backend === 'webgpu'
        ? await getWebGPUTestDevice()
        : typeof OffscreenCanvas === 'undefined'
          ? null
          : await webgl2Adapter.create({
              createCanvasContext: {canvas: new OffscreenCanvas(4, 4)},
              debug: false
            });
    if (!device) return skip();
    const canvas = document.createElement('canvas');
    canvas.width = 0;
    const context = device.createPresentationContext({canvas, autoResize: false});
    const acquire =
      device.type === 'webgpu' ? vi.spyOn(canvas.getContext('webgpu')!, 'getCurrentTexture') : null;
    try {
      expect(context.getCurrentFramebuffer()).toBeNull();
      context.setDrawingBufferSize(12, 0);
      expect(context.getCurrentFramebuffer()).toBeNull();
      expect(canvas.height).toBe(0);

      if (acquire) expect(acquire).not.toHaveBeenCalled();
      context.setDrawingBufferSize(24, 12);
      const framebuffer = context.getCurrentFramebuffer({depthStencilFormat: false});
      expect(framebuffer).not.toBeNull();
      if (acquire) expect(framebuffer?.depthStencilAttachment).toBeFalsy();
      expect([framebuffer?.width, framebuffer?.height]).toEqual([24, 12]);
      context.present();
      expect([canvas.width, canvas.height]).toEqual([24, 12]);
      if (device.type === 'webgl')
        expect(device.getDefaultCanvasContext().getDrawingBufferSize()).toEqual([24, 12]);
    } finally {
      acquire?.mockRestore();
      context.destroy();
      if (device.type === 'webgl') device.destroy();
    }
  });
}
