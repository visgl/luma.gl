// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// biome-ignore format: preserve layout
// / <reference types="@webgpu/types" />

import type {TextureFormatDepthStencil, CanvasContextProps} from '../../api/index';
import {CanvasContext, Texture} from '../../api/index';
import {WebGPUDevice} from './webgpu-device';
import type {WebGPUFramebuffer} from './resources/webgpu-framebuffer';
import type {WebGPUTexture} from './resources/webgpu-texture';
import {WebGPUCanvasAttachments} from './webgpu-canvas-attachments';

/**
 * Holds a WebGPU Canvas Context
 * The primary job of the CanvasContext is to generate textures for rendering into the current canvas
 * It also manages canvas sizing calculations and resizing.
 */
export class WebGPUCanvasContext extends CanvasContext {
  readonly device: WebGPUDevice;
  readonly handle: GPUCanvasContext;
  colorFormat?: 'rgba8unorm' | 'bgra8unorm' | 'rgba16float';
  colorSpace?: CanvasContextProps['colorSpace'];
  toneMapping?: 'standard' | 'extended';

  /** Configuration the application set on this canvas before luma.gl configured it, restored by `destroy()`. */
  private readonly previousConfiguration: GPUCanvasConfiguration | null;
  private readonly attachments: WebGPUCanvasAttachments;

  get [Symbol.toStringTag](): string {
    return 'WebGPUCanvasContext';
  }

  constructor(device: WebGPUDevice, adapter: GPUAdapter | null, props: CanvasContextProps) {
    super(props);

    const context = this.canvas.getContext('webgpu');
    if (!context) {
      throw new Error(`${this}: Failed to create WebGPU canvas context`);
    }
    this.device = device;
    this.handle = context;
    this.attachments = new WebGPUCanvasAttachments(device, this.id, context, true);
    // An application sharing its GPUDevice may already render to this canvas
    this.previousConfiguration = context.getConfiguration();

    // Base class constructor cannot access derived methods/fields, so we need to call these functions in the subclass constructor
    this._setAutoCreatedCanvasId(`${this.device.id}-canvas`);
    this._configureDevice();
    this._startObservers();
  }

  /** Destroy any textures produced while configured and restore the canvas configuration luma.gl found. */
  override destroy(): void {
    this.attachments.destroy();
    // Return the canvas as luma.gl found it. Unconfiguring releases the canvas textures,
    // which would otherwise stay alive with an application-owned GPUDevice.
    if (this.previousConfiguration) {
      this.handle.configure(this.previousConfiguration);
    } else {
      this.handle.unconfigure();
    }
    super.destroy();
  }

  // IMPLEMENTATION OF ABSTRACT METHODS

  /** @see https://www.w3.org/TR/webgpu/#canvas-configuration */
  _configureDevice(): void {
    this.attachments.destroy();

    const requestedColorFormat =
      this.colorFormat || this.props.colorFormat || this.device.preferredColorFormat;
    const requestedConfiguration: GPUCanvasConfiguration = {
      device: this.device.handle,
      format: requestedColorFormat,
      // Can be used to define e.g. -srgb views
      // viewFormats: [...]
      // DOM declarations predate the WebGPU linear color spaces.
      colorSpace: (this.colorSpace ||
        this.props.colorSpace) as GPUCanvasConfiguration['colorSpace'],
      alphaMode: this.props.alphaMode,
      toneMapping: {mode: this.toneMapping || this.props.toneMapping},
      usage:
        requestedColorFormat === 'rgba16float'
          ? Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
          : Texture.RENDER_ATTACHMENT
    };

    this.handle.configure(requestedConfiguration);

    let configuredConfiguration = requestedConfiguration;
    let acceptedConfiguration = this.handle.getConfiguration();
    if (
      requestedConfiguration.toneMapping?.mode === 'extended' &&
      !isHighDynamicRangeCanvasConfiguration(acceptedConfiguration)
    ) {
      const standardConfiguration: GPUCanvasConfiguration = {
        device: this.device.handle,
        format: navigator.gpu.getPreferredCanvasFormat(),
        colorSpace: 'srgb',
        alphaMode: this.props.alphaMode,
        toneMapping: {mode: 'standard'},
        usage: Texture.RENDER_ATTACHMENT
      };
      this.handle.configure(standardConfiguration);
      configuredConfiguration = standardConfiguration;
      acceptedConfiguration = this.handle.getConfiguration();
    }

    this.colorFormat = (acceptedConfiguration?.format ||
      configuredConfiguration.format) as typeof this.colorFormat;
    this.colorSpace = acceptedConfiguration?.colorSpace || configuredConfiguration.colorSpace;
    this.toneMapping =
      acceptedConfiguration?.toneMapping?.mode || configuredConfiguration.toneMapping?.mode;
  }

  // configure() discards the owner's current texture. Acquisition already sizes depth to color.
  protected override _resizeDevice(): void {}

  /** Update framebuffer with properly resized "swap chain" texture views */
  _getCurrentFramebuffer(options?: {
    depthStencilFormat?: TextureFormatDepthStencil | false;
  }): WebGPUFramebuffer {
    return this.attachments.acquire(options);
  }

  /** Wrap the current swap chain texture. */
  _getCurrentTexture(): WebGPUTexture {
    return this.attachments.getCurrentTexture();
  }

  /** Acquire a matching depth texture on demand. */
  _createDepthStencilAttachment(
    format: TextureFormatDepthStencil,
    size = {width: this.canvas.width, height: this.canvas.height}
  ): WebGPUTexture {
    return this.attachments.getDepthStencilAttachment(format, size);
  }
}

export function isHighDynamicRangeCanvasConfiguration(
  configuration: GPUCanvasConfigurationOut | null
): boolean {
  return configuration?.format === 'rgba16float' && configuration.toneMapping?.mode === 'extended';
}
