// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {
  Buffer,
  luma,
  type CanvasContextProps,
  type Framebuffer,
  type Texture
} from '@luma.gl/core/api';
import {webgpuAdapter, type WebGPUDevice} from '@luma.gl/core/webgpu';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

/**
 * Covers the left half of a 1x1 target. The vertical edge passes through the pixel center. One
 * sample per pixel gives all or nothing, and two of the four standard sample positions hit it.
 */
const HALF_PIXEL_WGSL = /* WGSL */ `
@vertex fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> @builtin(position) vec4<f32> {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(-3.0, -1.0),
    vec2<f32>(0.0, -1.0),
    vec2<f32>(0.0, 3.0)
  );
  return vec4<f32>(positions[vertexIndex], 0.5, 1.0);
}

@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0, 0.0, 0.0, 1.0);
}
`;

/** Half-float bits for 1.0. Positive half floats sort in the same order as their bit patterns. */
const HALF_FLOAT_ONE = 0x3c00;

it('WebGPUCanvasContext with samples: 4 resolves multisampled draws into the canvas', async () => {
  // rgba16float canvases can be copied, so the test can read the resolved pixel.
  const device = await createWebGPUDevice({
    canvas: new OffscreenCanvas(1, 1),
    colorFormat: 'rgba16float',
    samples: 4
  });
  if (!device) return;
  const reportedErrors = vi.spyOn(device, 'reportError');
  try {
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    expect(framebuffer.props.samples).toBe(4);
    expect(framebuffer.depthStencilAttachment?.texture.samples).toBe(4);
    const canvasTexture = framebuffer.colorAttachments[0].texture;
    expect(canvasTexture.samples, 'the canvas texture is the resolve target').toBe(1);

    drawHalfPixel(device, framebuffer, 'rgba16float');
    const red = await readRedHalfFloatBits(canvasTexture);
    expect(red, 'the edge pixel is partially covered').toBeGreaterThan(0);
    expect(red).toBeLessThan(HALF_FLOAT_ONE);
    expect(reportedErrors.mock.calls.map(([error]) => error.message)).toEqual([]);
  } finally {
    reportedErrors.mockRestore();
    device.destroy();
  }
});

it('WebGPU canvas and presentation contexts resize and clone multisampled framebuffers', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const reportedErrors = vi.spyOn(device, 'reportError');
  const props: CanvasContextProps = {canvas: new OffscreenCanvas(1, 1), samples: 4};
  const contexts = [
    device.createCanvasContext(props),
    device.createPresentationContext({...props, canvas: new OffscreenCanvas(1, 1)})
  ];
  try {
    for (const context of contexts) {
      drawHalfPixel(device, context.getCurrentFramebuffer(), device.preferredColorFormat);
      context.setDrawingBufferSize(3, 2);
      const framebuffer = context.getCurrentFramebuffer();
      expect([framebuffer.width, framebuffer.height]).toEqual([3, 2]);
      drawHalfPixel(device, framebuffer, device.preferredColorFormat);

      const clone = framebuffer.clone({width: 2, height: 4});
      try {
        expect([clone.width, clone.height]).toEqual([2, 4]);
        expect(clone.props.samples).toBe(4);
        const clonedColor = clone.colorAttachments[0].texture;
        expect([clonedColor.width, clonedColor.height, clonedColor.samples]).toEqual([2, 4, 1]);
        expect(clonedColor.handle).not.toBe(framebuffer.colorAttachments[0].texture.handle);
        const clonedDepth = clone.depthStencilAttachment?.texture;
        expect(clonedDepth?.format).toBe(framebuffer.depthStencilAttachment?.texture.format);
        expect(clonedDepth?.samples).toBe(4);
        expect(clonedDepth?.owner).toBe(clone);
        expect(clonedDepth).not.toBe(framebuffer.depthStencilAttachment?.texture);
        drawHalfPixel(device, clone, device.preferredColorFormat);
      } finally {
        clone.destroy();
      }

      const colorOnlyClone = context.getCurrentFramebuffer({depthStencilFormat: false}).clone();
      try {
        expect(colorOnlyClone.depthStencilAttachment).toBeNull();
      } finally {
        colorOnlyClone.destroy();
      }
    }
    await device.handle.queue.onSubmittedWorkDone();
    // A sample count or size mismatch between attachments fails the render pass.
    expect(reportedErrors.mock.calls.map(([error]) => error.message)).toEqual([]);
  } finally {
    reportedErrors.mockRestore();
    for (const context of contexts) context.destroy();
  }
});

/** Creates a WebGPU device with its own default canvas context, or null without WebGPU. */
async function createWebGPUDevice(
  createCanvasContext: CanvasContextProps
): Promise<WebGPUDevice | null> {
  try {
    return (await luma.createDevice({
      type: 'webgpu',
      adapters: [webgpuAdapter],
      createCanvasContext
    })) as WebGPUDevice;
  } catch {
    return null;
  }
}

/** Clears the framebuffer and draws the half-pixel triangle with a four-sample pipeline. */
function drawHalfPixel(
  device: WebGPUDevice,
  framebuffer: Framebuffer,
  colorFormat: 'rgba8unorm' | 'bgra8unorm' | 'rgba16float'
): void {
  const shader = device.createShader({source: HALF_PIXEL_WGSL});
  const pipeline = device.createRenderPipeline({
    vs: shader,
    fs: shader,
    shaderLayout: {attributes: [], bindings: []},
    colorAttachmentFormats: [colorFormat],
    depthStencilAttachmentFormat: 'depth24plus',
    parameters: {sampleCount: 4, depthCompare: 'less', depthWriteEnabled: true}
  });
  try {
    const renderPass = device.beginRenderPass({
      framebuffer,
      clearColor: [0, 0, 0, 1],
      clearDepth: 1
    });
    renderPass.setPipeline(pipeline);
    renderPass.draw({vertexCount: 3});
    renderPass.end();
    device.submit();
  } finally {
    pipeline.destroy();
    shader.destroy();
  }
}

/** Reads the bits of the red channel of the single pixel of an rgba16float texture. */
async function readRedHalfFloatBits(texture: Texture): Promise<number> {
  const layout = texture.computeMemoryLayout({width: 1, height: 1});
  const buffer = texture.device.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width: 1, height: 1}, buffer);
    const bytes = await buffer.readAsync(0, layout.byteLength);
    return bytes[0] | (bytes[1] << 8);
  } finally {
    buffer.destroy();
  }
}
