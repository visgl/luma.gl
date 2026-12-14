// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {CanvasContextProps} from '../../api/index';
import {CanvasContext} from '../../api/index';
import {WebGLDevice} from './webgl-device';
import {WEBGLFramebuffer} from './resources/webgl-framebuffer';

/**
 * A WebGL Canvas Context which manages the canvas and handles drawing buffer resizing etc
 */
export class WebGLCanvasContext extends CanvasContext {
  readonly device: WebGLDevice;
  readonly handle: unknown = null;

  private _framebuffer: WEBGLFramebuffer | null = null;

  get [Symbol.toStringTag](): string {
    return 'WebGLCanvasContext';
  }

  constructor(device: WebGLDevice, props: CanvasContextProps) {
    // Note: Base class creates / looks up the canvas (unless under Node.js)
    super(props);
    this.device = device;

    // Base class constructor cannot access derived methods/fields, so we need to call these functions in the subclass constructor
    this._setAutoCreatedCanvasId(`${this.device.id}-canvas`);
    this._configureDevice();
  }

  // IMPLEMENTATION OF ABSTRACT METHODS

  override destroy(): void {
    this._framebuffer?.destroy();
    this._framebuffer = null;
    super.destroy();
  }

  /** WebGL may clamp the backing store to a smaller size than the canvas requests. */
  protected override _getCurrentDrawingBufferSize(): [number, number] {
    const {gl} = this.device;
    return gl && this.canvas.width && this.canvas.height
      ? [gl.drawingBufferWidth, gl.drawingBufferHeight]
      : super._getCurrentDrawingBufferSize();
  }

  _configureDevice(): void {
    this._resizeDevice();
  }

  /** Refresh an existing default framebuffer after the backing store changes. */
  protected override _resizeDevice(): void {
    this._framebuffer?.resize(this.getDrawingBufferSize());
  }

  _getCurrentFramebuffer(): WEBGLFramebuffer {
    this._framebuffer ||= new WEBGLFramebuffer(this.device, {
      id: 'canvas-context-framebuffer',
      handle: null, // Setting handle to null returns a reference to the default WebGL framebuffer
      width: this.drawingBufferWidth,
      height: this.drawingBufferHeight
    });
    return this._framebuffer;
  }
}
