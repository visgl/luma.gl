// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// biome-ignore format: preserve layout
// / <reference types="@webgpu/types" />

import type {TextureFormatDepthStencil} from '../../api/index';
import {Texture} from '../../api/index';
import type {WebGPUDevice} from './webgpu-device';
import {WebGPUFramebuffer} from './resources/webgpu-framebuffer';
import {WebGPUTexture} from './resources/webgpu-texture';
import {getCpuHotspotProfiler, getTimestamp} from './helpers/cpu-hotspot-profiler';

/** Owns the reusable wrappers and optional depth texture for one configured WebGPU canvas. */
export class WebGPUCanvasAttachments {
  private colorAttachment: WebGPUTexture | null = null;
  private depthStencilAttachment: WebGPUTexture | null = null;
  private framebuffer: WebGPUFramebuffer | null = null;

  constructor(
    private readonly device: WebGPUDevice,
    private readonly id: string,
    private readonly handle: GPUCanvasContext,
    private readonly primary: boolean
  ) {}

  destroy(): void {
    this.framebuffer?.destroy();
    this.colorAttachment?.destroy();
    this.depthStencilAttachment?.destroy();
    this.framebuffer = this.colorAttachment = this.depthStencilAttachment = null;
  }

  /** Update framebuffer with properly resized "swap chain" texture views */
  acquire(
    options: {depthStencilFormat?: TextureFormatDepthStencil | false} = {
      depthStencilFormat: 'depth24plus'
    }
  ): WebGPUFramebuffer {
    const profiler = getCpuHotspotProfiler(this.device);
    const startTime = getTimestamp();
    if (profiler) {
      profiler.framebufferAcquireCount = (profiler.framebufferAcquireCount || 0) + 1;
      if (this.primary) {
        profiler.activeDefaultFramebufferAcquireDepth =
          (profiler.activeDefaultFramebufferAcquireDepth || 0) + 1;
      }
    }

    try {
      // Wrap the current canvas context texture in a luma.gl texture
      const currentColorAttachment = this.getCurrentTexture();
      if (options?.depthStencilFormat) {
        this.getDepthStencilAttachment(options.depthStencilFormat, currentColorAttachment);
      }

      this.framebuffer ||= new WebGPUFramebuffer(
        this.device,
        {
          id: `${this.id}#framebuffer`,
          colorAttachments: [currentColorAttachment],
          depthStencilAttachment: null
        },
        this.primary
      );
      this.framebuffer._reinitialize(
        currentColorAttachment.view,
        options?.depthStencilFormat ? this.depthStencilAttachment?.view || null : null
      );
      return this.framebuffer;
    } finally {
      const acquireTimeMs = getTimestamp() - startTime;
      if (profiler) {
        if (this.primary) {
          profiler.activeDefaultFramebufferAcquireDepth =
            (profiler.activeDefaultFramebufferAcquireDepth || 1) - 1;
        }
        profiler.framebufferAcquireTimeMs =
          (profiler.framebufferAcquireTimeMs || 0) + acquireTimeMs;
      }
    }
  }

  /** Wrap the current canvas context texture in a luma.gl texture */
  getCurrentTexture(): WebGPUTexture {
    const profiler = getCpuHotspotProfiler(this.device);
    const currentTextureStartTime = profiler ? getTimestamp() : 0;
    const handle = this.handle.getCurrentTexture();
    if (profiler) {
      profiler.currentTextureAcquireCount = (profiler.currentTextureAcquireCount || 0) + 1;
      profiler.currentTextureAcquireTimeMs =
        (profiler.currentTextureAcquireTimeMs || 0) + (getTimestamp() - currentTextureStartTime);
    }
    const props = {
      handle,
      format: handle.format as WebGPUTexture['format'],
      width: handle.width,
      height: handle.height
    };
    if (this.colorAttachment) {
      this.colorAttachment._reinitialize(handle, props);
    } else {
      this.colorAttachment = this.device.createTexture({id: this.id + '#color-texture', ...props});
    }
    return this.colorAttachment;
  }

  /** We build render targets on demand (i.e. not when size changes but when about to render) */
  getDepthStencilAttachment(
    depthStencilFormat: TextureFormatDepthStencil,
    {width, height}: {width: number; height: number}
  ): WebGPUTexture {
    const needsNewDepthStencilAttachment =
      !this.depthStencilAttachment ||
      this.depthStencilAttachment.width !== width ||
      this.depthStencilAttachment.height !== height ||
      this.depthStencilAttachment.format !== depthStencilFormat;
    if (needsNewDepthStencilAttachment) {
      this.depthStencilAttachment?.destroy();
      this.depthStencilAttachment = this.device.createTexture({
        id: `${this.id}#depth-stencil-texture`,
        usage: Texture.RENDER_ATTACHMENT | Texture.SAMPLE,
        format: depthStencilFormat,
        width,
        height
      });
    }
    return this.depthStencilAttachment!;
  }
}
