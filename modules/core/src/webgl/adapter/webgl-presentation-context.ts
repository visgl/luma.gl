// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {
  PresentationContextProps,
  TextureFormatDepthStencil,
  Framebuffer
} from '../../api/index';
import {PresentationContext} from '../../api/index';
import type {WebGLDevice} from './webgl-device';

type PresentationCanvasRenderingContext2D =
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D;

/**
 * Tracks a non-WebGL destination canvas while rendering into the device's default canvas context.
 */
export class WebGLPresentationContext extends PresentationContext {
  readonly device: WebGLDevice;
  readonly handle = null;
  readonly context2d: PresentationCanvasRenderingContext2D;

  get [Symbol.toStringTag](): string {
    return 'WebGLPresentationContext';
  }

  constructor(device: WebGLDevice, props: PresentationContextProps = {}) {
    super(props);
    this.device = device;
    const contextLabel = `${this[Symbol.toStringTag]}(${this.id})`;

    const defaultCanvasContext = this.device.getDefaultCanvasContext();
    if (!defaultCanvasContext.offscreenCanvas) {
      throw new Error(
        `${contextLabel}: WebGL PresentationContext requires the default CanvasContext canvas to be an OffscreenCanvas`
      );
    }

    const context2d = this.canvas.getContext('2d');
    if (!context2d) {
      throw new Error(`${contextLabel}: Failed to create 2d presentation context`);
    }
    this.context2d = context2d;

    this._setAutoCreatedCanvasId(`${this.device.id}-presentation-canvas`);
    this._configureDevice();
    this._startObservers();
  }

  present(): void {
    this._resizeDrawingBufferIfNeeded();
    this.device.submit();

    const defaultCanvasContext = this.device.getDefaultCanvasContext();
    const [sourceWidth, sourceHeight] = defaultCanvasContext.getDrawingBufferSize();
    const {canvas} = defaultCanvasContext;
    const {width, height} = this.canvas;

    // Responsive layouts can transiently collapse presentation canvases to 0x0 during reflow.
    // In that case WebGL has nothing meaningful to present, and drawImage() would throw when the
    // offscreen source canvas has zero width or height.
    if (!width || !height || !sourceWidth || !sourceHeight || !canvas.width || !canvas.height) {
      return;
    }

    // A smaller WebGL allocation is valid only when the source canvas still matches
    // the destination and the reported size is the actual backing store, not a pending resize.
    const {gl} = this.device;
    if (
      canvas.width !== width ||
      canvas.height !== height ||
      sourceWidth > width ||
      sourceHeight > height ||
      (sourceWidth < width && sourceWidth !== gl.drawingBufferWidth) ||
      (sourceHeight < height && sourceHeight !== gl.drawingBufferHeight)
    ) {
      throw new Error(
        `${this[Symbol.toStringTag]}(${this.id}): Default canvas ${canvas.width}x${canvas.height} (buffer ${sourceWidth}x${sourceHeight}) does not match presentation size ${width}x${height}`
      );
    }

    this.context2d.clearRect(0, 0, width, height);
    this.context2d.drawImage(canvas, 0, 0, width, height);
  }

  protected override _configureDevice(): void {}

  protected override _getCurrentFramebuffer(options?: {
    depthStencilFormat?: TextureFormatDepthStencil | false;
  }): Framebuffer {
    const defaultCanvasContext = this.device.getDefaultCanvasContext();
    defaultCanvasContext.setDrawingBufferSize(this.drawingBufferWidth, this.drawingBufferHeight);
    return defaultCanvasContext.getCurrentFramebuffer(options);
  }
}
