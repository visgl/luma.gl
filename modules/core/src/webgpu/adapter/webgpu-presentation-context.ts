// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// biome-ignore format: preserve layout
// / <reference types="@webgpu/types" />

import type {PresentationContextProps, TextureFormatDepthStencil} from '../../api/index';
import {PresentationContext} from '../../api/index';
import type {WebGPUDevice} from './webgpu-device';
import type {WebGPUFramebuffer} from './resources/webgpu-framebuffer';
import {WebGPUCanvasAttachments} from './webgpu-canvas-attachments';

/**
 * A WebGPU PresentationContext renders directly into its destination canvas.
 */
export class WebGPUPresentationContext extends PresentationContext {
  readonly device: WebGPUDevice;
  readonly handle: GPUCanvasContext;

  private readonly attachments: WebGPUCanvasAttachments;

  private get colorFormat(): 'rgba8unorm' | 'bgra8unorm' | 'rgba16float' {
    return this.props.colorFormat || this.device.preferredColorFormat;
  }

  get [Symbol.toStringTag](): string {
    return 'WebGPUPresentationContext';
  }

  constructor(device: WebGPUDevice, props: PresentationContextProps = {}) {
    super(props);
    const contextLabel = `${this[Symbol.toStringTag]}(${this.id})`;

    const context = this.canvas.getContext('webgpu');
    if (!context) {
      throw new Error(`${contextLabel}: Failed to create WebGPU presentation context`);
    }
    this.device = device;
    this.handle = context;
    this.attachments = new WebGPUCanvasAttachments(device, this.id, context, false);

    this._setAutoCreatedCanvasId(`${this.device.id}-presentation-canvas`);
    this._configureDevice();
    this._startObservers();
  }

  override destroy(): void {
    this.attachments.destroy();
    this.handle.unconfigure();
    super.destroy();
  }

  present(): void {
    this.device.submit();
  }

  protected override _configureDevice(): void {
    this.attachments.destroy();

    this.handle.configure({
      device: this.device.handle,
      format: this.colorFormat,
      // DOM declarations predate the WebGPU linear color spaces.
      colorSpace: this.props.colorSpace as GPUCanvasConfiguration['colorSpace'],
      alphaMode: this.props.alphaMode,
      toneMapping: {mode: this.props.toneMapping}
    });
  }

  // configure() discards the owner's current texture. Acquisition already sizes depth to color.
  protected override _resizeDevice(): void {}

  protected override _getCurrentFramebuffer(options?: {
    depthStencilFormat?: TextureFormatDepthStencil | false;
  }): WebGPUFramebuffer {
    return this.attachments.acquire(options);
  }
}
