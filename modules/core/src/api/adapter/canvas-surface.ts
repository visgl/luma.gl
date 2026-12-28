// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {isBrowser} from 'probe.gl/env';
import type {Device} from './device';
import type {CanvasContext} from './canvas-context';
import {CanvasObserver} from './canvas-observer';
import type {PresentationContext} from './presentation-context';
import type {Framebuffer} from './resources/framebuffer';
import type {TextureFormatDepthStencil} from '../../shadertypes/texture-types/texture-formats';
import {uid} from '../utils/uid';
import {withResolvers} from '../utils/promise-utils';
import {assertDefined} from '../utils/assert';

/** Properties for a CanvasContext */
export type CanvasContextProps = {
  /** Identifier, for debugging */
  id?: string;
  /** If a canvas not supplied, one will be created and added to the DOM. If a string, a canvas with that id will be looked up in the DOM */
  canvas?: HTMLCanvasElement | OffscreenCanvas | string | null;
  /** If new canvas is created, it will be created in the specified container, otherwise is appended as a child of document.body */
  container?: HTMLElement | string | null;
  /** Width in pixels of the canvas - used when creating a new canvas */
  width?: number;
  /** Height in pixels of the canvas - used when creating a new canvas */
  height?: number;
  /** Visibility (only used if new canvas is created). */
  visible?: boolean;
  /** Whether to size the drawing buffer to the pixel size during auto resize. If a number is provided it is used as a static pixel ratio */
  useDevicePixels?: boolean | number;
  /**
   * How to derive the tracked device pixel size for HTML canvases when auto-resizing.
   *
   * - `'exact'` uses `ResizeObserver.devicePixelContentBoxSize` when available to match the
   *   browser's exact physical pixel coverage.
   * - `'css-dpr'` uses `Math.floor(cssSize * devicePixelRatio)` to match overlays and external
   *   canvases that size their drawing buffer via implicit truncation (e.g. `canvas.width = css * dpr`).
   */
  pixelSizeSource?: 'exact' | 'css-dpr';
  /** Whether CSS and pixel ratio changes request drawing buffer resizes. Defaults to true. */
  autoResize?: boolean;
  /** @see https://developer.mozilla.org/en-US/docs/Web/API/GPUCanvasContext/configure#alphamode */
  alphaMode?: 'opaque' | 'premultiplied';
  /** @see https://developer.mozilla.org/en-US/docs/Web/API/GPUCanvasContext/configure#colorspace */
  colorSpace?: 'srgb' | 'display-p3' | 'srgb-linear' | 'display-p3-linear';
  /** Optional WebGPU presentation texture format. Use rgba16float for HDR presentation. */
  colorFormat?: 'rgba8unorm' | 'bgra8unorm' | 'rgba16float';
  /** Whether WebGPU presentation preserves colors brighter than SDR white. */
  toneMapping?: 'standard' | 'extended';
  /** Whether to track position changes. Calls this.device.onPositionChange */
  trackPosition?: boolean;
};

export type MutableCanvasContextProps = {
  /** Whether to size the drawing buffer to the pixel size during auto resize. If a number is provided it is used as a static pixel ratio */
  useDevicePixels?: boolean | number;
};

type DevicePixelSize = {
  devicePixelWidth: number;
  devicePixelHeight: number;
};

/**
 * Shared tracked-canvas lifecycle used by both renderable and presentation contexts.
 * - Creates a new canvas or looks up a canvas from the DOM
 * - Provides check for DOM loaded
 * @todo commit() @see https://github.com/w3ctag/design-reviews/issues/288
 * @todo transferControlToOffscreen: @see https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/transferControlToOffscreen
 */
export abstract class CanvasSurface {
  static isHTMLCanvas(canvas: unknown): canvas is HTMLCanvasElement {
    return typeof HTMLCanvasElement !== 'undefined' && canvas instanceof HTMLCanvasElement;
  }

  static isOffscreenCanvas(canvas: unknown): canvas is OffscreenCanvas {
    return typeof OffscreenCanvas !== 'undefined' && canvas instanceof OffscreenCanvas;
  }

  static defaultProps: Required<CanvasContextProps> = {
    id: undefined!,
    canvas: null,
    width: 800,
    height: 600,
    useDevicePixels: true,
    pixelSizeSource: 'exact',
    autoResize: true,
    container: null,
    visible: true,
    alphaMode: 'opaque',
    colorSpace: 'srgb',
    colorFormat: undefined!,
    toneMapping: 'standard',
    trackPosition: false
  };

  abstract readonly device: Device;
  abstract readonly handle: unknown;
  readonly id: string;

  readonly props: Required<CanvasContextProps>;
  readonly canvas: HTMLCanvasElement | OffscreenCanvas;
  /** Handle to HTML canvas */
  readonly htmlCanvas?: HTMLCanvasElement;
  /** Handle to wrapped OffScreenCanvas */
  readonly offscreenCanvas?: OffscreenCanvas;
  readonly type: 'html-canvas' | 'offscreen-canvas' | 'node';

  /** Resolves after the first HTML measurement or immediately for non-DOM canvases. */
  initialized: Promise<void>;
  isInitialized: boolean = false;

  /** Visibility is automatically updated (via an IntersectionObserver) */
  isVisible: boolean = true;

  /** Width of canvas in CSS units (tracked by a ResizeObserver) */
  cssWidth: number;
  /** Height of canvas in CSS units (tracked by a ResizeObserver) */
  cssHeight: number;

  /** Device pixel ratio. Automatically updated via media queries */
  devicePixelRatio: number;
  /** Exact width of canvas in physical pixels (tracked by a ResizeObserver) */
  devicePixelWidth: number;
  /** Exact height of canvas in physical pixels (tracked by a ResizeObserver) */
  devicePixelHeight: number;

  /** Effective drawing buffer width, including any pending request. */
  get drawingBufferWidth(): number {
    return this.getDrawingBufferSize()[0];
  }

  /** Request a width change while preserving the requested or current canvas height. */
  set drawingBufferWidth(width: number) {
    this.setDrawingBufferSize(width, this.#getPendingResize()?.height ?? this.canvas.height);
  }

  /** Effective drawing buffer height, including any pending request. */
  get drawingBufferHeight(): number {
    return this.getDrawingBufferSize()[1];
  }

  /** Request a height change while preserving the requested or current canvas width. */
  set drawingBufferHeight(height: number) {
    this.setDrawingBufferSize(this.#getPendingResize()?.width ?? this.canvas.width, height);
  }

  /** Resolves when the canvas is initialized, i.e. when the ResizeObserver has updated the pixel size */
  protected _initializedResolvers = withResolvers<void>();
  protected _canvasObserver: CanvasObserver;
  /** Position of the canvas in the document, updated by a timer */
  protected _position: [number, number] = [0, 0];
  /** Whether this canvas context has been destroyed */
  protected destroyed = false;
  /** A deferred request is valid only while the canvas matches its snapshot. */
  #pendingResize: {
    width: number;
    height: number;
    canvasWidth: number;
    canvasHeight: number;
  } | null = null;
  /** Canvas dimensions last reconciled with the backend. */
  #lastCanvasSize: [number, number];

  abstract get [Symbol.toStringTag](): string;

  toString(): string {
    return `${this[Symbol.toStringTag]}(${this.id})`;
  }

  constructor(props?: CanvasContextProps) {
    this.props = {...CanvasSurface.defaultProps, ...props};
    props = this.props;

    this.initialized = this._initializedResolvers.promise;

    if (!isBrowser()) {
      this.canvas = {width: props.width || 1, height: props.height || 1} as OffscreenCanvas;
    } else if (!props.canvas) {
      this.canvas = createCanvasElement(props);
    } else if (typeof props.canvas === 'string') {
      this.canvas = getCanvasFromDOM(props.canvas);
    } else {
      this.canvas = props.canvas;
    }

    if (CanvasSurface.isHTMLCanvas(this.canvas)) {
      this.id = props.id || this.canvas.id;
      this.type = 'html-canvas';
      this.htmlCanvas = this.canvas;
    } else if (CanvasSurface.isOffscreenCanvas(this.canvas)) {
      this.id = props.id || 'offscreen-canvas';
      this.type = 'offscreen-canvas';
      this.offscreenCanvas = this.canvas;
    } else {
      this.id = props.id || 'node-canvas-context';
      this.type = 'node';
    }

    this.cssWidth = this.htmlCanvas?.clientWidth || this.canvas.width;
    this.cssHeight = this.htmlCanvas?.clientHeight || this.canvas.height;
    this.devicePixelWidth = this.canvas.width;
    this.devicePixelHeight = this.canvas.height;
    this.#lastCanvasSize = [this.canvas.width, this.canvas.height];
    this.devicePixelRatio = globalThis.devicePixelRatio || 1;

    this._canvasObserver = new CanvasObserver({
      canvas: this.htmlCanvas,
      trackPosition: this.props.trackPosition,
      resizeObserverBox:
        this.props.pixelSizeSource === 'css-dpr' ? 'content-box' : 'device-pixel-content-box',
      onResize: entries => this._handleResize(entries),
      onIntersection: entries => this._handleIntersection(entries),
      onDevicePixelRatioChange: () => this._observeDevicePixelRatio(),
      onPositionChange: () => this.updatePosition()
    });
  }

  destroy() {
    if (!this.destroyed) {
      this.destroyed = true;
      this._stopObservers();
      // @ts-expect-error Clear the device to make sure we don't access it after destruction.
      this.device = null;
    }
  }

  setProps(props: MutableCanvasContextProps): this {
    if ('useDevicePixels' in props) {
      this.props.useDevicePixels = props.useDevicePixels || false;
      this._updateDrawingBufferSize();
    }
    return this;
  }

  /**
   * Apply pending resizes and return null for an empty canvas or framebuffer.
   * Acquisition is synchronous. Backend errors still propagate to the caller.
   */
  getCurrentFramebuffer(options?: {
    depthStencilFormat?: TextureFormatDepthStencil | false;
  }): Framebuffer | null {
    this._resizeDrawingBufferIfNeeded();
    // A zero-sized WebGPU canvas cannot supply a valid current texture.
    if (!this.canvas.width || !this.canvas.height) return null;
    const framebuffer = this._getCurrentFramebuffer(options);
    return framebuffer?.width && framebuffer.height ? framebuffer : null;
  }

  /**
   * Supply the host's CSS dimensions before its next ResizeObserver notification.
   * Updates coordinate mapping and, once the canvas is initialized, calls `DeviceProps.onResize` if
   * the dimensions changed. Does not request a drawing buffer resize. The next observed layout
   * replaces these dimensions.
   */
  setCSSSize(width: number, height: number): void {
    const isChanged = width !== this.cssWidth || height !== this.cssHeight;
    this.cssWidth = width;
    this.cssHeight = height;
    // Before initialization, the first measurement reports the size. The device is gone once destroyed.
    if (isChanged && this.isInitialized && !this.destroyed) {
      this.#notifyResize(this.getDevicePixelSize());
    }
  }

  getCSSSize(): [number, number] {
    return [this.cssWidth, this.cssHeight];
  }

  getPosition() {
    return this._position;
  }

  getDevicePixelSize(): [number, number] {
    return [this.devicePixelWidth, this.devicePixelHeight];
  }

  /** Returns the requested size if it still applies, otherwise the current drawing buffer size. */
  getDrawingBufferSize(): [number, number] {
    const request = this.#getPendingResize();
    return request ? [request.width, request.height] : this._getCurrentDrawingBufferSize();
  }

  /** Backends can report an actual drawing buffer size different from the canvas attributes. */
  protected _getCurrentDrawingBufferSize(): [number, number] {
    return [this.canvas.width, this.canvas.height];
  }

  getMaxDrawingBufferSize(): [number, number] {
    const maxTextureDimension = this.device.limits.maxTextureDimension2D;
    return [maxTextureDimension, maxTextureDimension];
  }

  /**
   * Request a deferred resize. If canvas dimensions differ from their values at the latest
   * pending request when it is applied, the current canvas dimensions take precedence.
   */
  setDrawingBufferSize(width: number, height: number) {
    width = Math.floor(width);
    height = Math.floor(height);
    const {width: canvasWidth, height: canvasHeight} = this.canvas;
    // Requesting the current size cancels an earlier request without clearing the canvas.
    this.#pendingResize =
      width === canvasWidth && height === canvasHeight
        ? null
        : {width, height, canvasWidth, canvasHeight};
  }

  getDevicePixelRatio(): number {
    return globalThis.devicePixelRatio || 1;
  }

  /** Map one CSS pixel to its integer bounds in the drawing buffer or a supplied target. */
  cssToDevicePixels(
    cssPixel: [number, number],
    yInvert: boolean = true,
    target?: Pick<Framebuffer, 'width' | 'height'>
  ): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    const [width, height] = target ? [target.width, target.height] : this.getDrawingBufferSize();
    const [x, pixelWidth] = scalePixel(cssPixel[0], this.cssWidth, width);
    const [y, pixelHeight] = scalePixel(cssPixel[1], this.cssHeight, height, yInvert);
    return {x, y, width: pixelWidth, height: pixelHeight};
  }

  /** @deprecated - use .getDevicePixelSize() */
  getPixelSize() {
    return this.getDevicePixelSize();
  }

  /** @deprecated Use the current drawing buffer size for projection setup. */
  getAspect(): number {
    const [width, height] = this.getDrawingBufferSize();
    return width > 0 && height > 0 ? width / height : 1;
  }

  /** @deprecated Use cssToDevicePixels for independent axis scaling. This ratio uses width only. */
  cssToDeviceRatio(): number {
    try {
      const [drawingBufferWidth] = this.getDrawingBufferSize();
      const [cssWidth] = this.getCSSSize();
      return cssWidth ? drawingBufferWidth / cssWidth : 1;
    } catch {
      return 1;
    }
  }

  /** @deprecated Use canvasContext.setDrawingBufferSize() */
  resize(size: {width: number; height: number}): void {
    this.setDrawingBufferSize(size.width, size.height);
  }

  protected abstract _configureDevice(): void;

  /** Reconcile size-dependent resources after the canvas dimensions change. */
  protected _resizeDevice(): void {
    this._configureDevice();
  }

  protected abstract _getCurrentFramebuffer(options?: {
    depthStencilFormat?: TextureFormatDepthStencil | false;
  }): Framebuffer | null;

  protected _setAutoCreatedCanvasId(id: string) {
    if (this.htmlCanvas?.id === 'lumagl-auto-created-canvas') {
      this.htmlCanvas.id = id;
    }
  }

  /**
   * Starts DOM observation after the derived context and its device are fully initialized.
   *
   * `CanvasSurface` construction runs before subclasses can assign `this.device`, and the
   * default WebGL canvas context is created before `WebGLDevice` has initialized `limits`,
   * `features`, and the rest of its runtime state. Deferring observer startup avoids early
   * `ResizeObserver` and DPR callbacks running against a partially initialized device.
   */
  _startObservers(): void {
    if (this.destroyed) {
      return;
    }
    if (this.htmlCanvas) {
      this._canvasObserver.start();
    } else {
      this.#markInitialized();
    }
  }

  #markInitialized(): void {
    this.isInitialized = true;
    this._initializedResolvers.resolve();
  }

  /**
   * Stops all DOM observation and timers associated with a canvas surface.
   *
   * This pairs with `_startObservers()` so teardown uses the same lifecycle whether a context is
   * explicitly destroyed, abandoned during device reuse, or temporarily has not started observing
   * yet. Centralizing shutdown here keeps resize/DPR/position watchers from surviving past the
   * lifetime of the owning device.
   */
  _stopObservers(): void {
    this._canvasObserver.stop();
  }

  protected _handleIntersection(entries: IntersectionObserverEntry[]) {
    if (this.destroyed) {
      return;
    }

    const entry = entries.find(entry_ => entry_.target === this.canvas);
    if (!entry) {
      return;
    }
    const isVisible = entry.isIntersecting;
    if (this.isVisible !== isVisible) {
      this.isVisible = isVisible;
      this.device.props.onVisibilityChange(this as CanvasContext | PresentationContext);
    }
  }

  protected _handleResize(entries: ResizeObserverEntry[]) {
    if (this.destroyed) {
      return;
    }

    const entry = entries.find(entry_ => entry_.target === this.canvas);
    if (!entry) {
      return;
    }

    const contentBoxSize = assertDefined(entry.contentBoxSize?.[0]);
    // Not `setCSSSize`: applying the measurement calls onResize, once the pixel size is known too.
    this.cssWidth = contentBoxSize.inlineSize;
    this.cssHeight = contentBoxSize.blockSize;

    this.#markInitialized();
    this.#applyMeasurement(this._getDevicePixelSizeFromResizeEntry(entry));
  }

  #applyMeasurement(size: DevicePixelSize): void {
    const oldPixelSize = this.getDevicePixelSize();
    this._setDevicePixelSize(size);

    this._updateDrawingBufferSize();

    this.#notifyResize(oldPixelSize);
  }

  /** Calls `DeviceProps.onResize` after the CSS or device pixel size changed. */
  #notifyResize(oldPixelSize: [number, number]): void {
    this.device.props.onResize(this as CanvasContext | PresentationContext, {oldPixelSize});
  }

  protected _updateDrawingBufferSize() {
    if (this.props.autoResize) {
      if (this.props.useDevicePixels === true) {
        this.setDrawingBufferSize(this.devicePixelWidth, this.devicePixelHeight);
      } else {
        const pixelRatio = this.props.useDevicePixels || 1;
        // Hidden canvases can report zero CSS size before the first visible frame.
        this.setDrawingBufferSize(
          Math.max(1, this.cssWidth * pixelRatio),
          Math.max(1, this.cssHeight * pixelRatio)
        );
      }
    }

    this.updatePosition();
  }

  protected _getDevicePixelSizeFromResizeEntry(entry: ResizeObserverEntry): DevicePixelSize {
    const contentBoxSize = assertDefined(entry.contentBoxSize?.[0]);
    const pixels = entry.devicePixelContentBoxSize?.[0];

    if (this.props.pixelSizeSource === 'css-dpr') {
      return this._getDevicePixelSizeFromCSSSize(
        contentBoxSize.inlineSize,
        contentBoxSize.blockSize
      );
    }

    return {
      devicePixelWidth: pixels?.inlineSize || contentBoxSize.inlineSize * devicePixelRatio,
      devicePixelHeight: pixels?.blockSize || contentBoxSize.blockSize * devicePixelRatio
    };
  }

  protected _getDevicePixelSizeFromCSSSize(cssWidth: number, cssHeight: number): DevicePixelSize {
    const devicePixelRatio = this.getDevicePixelRatio();
    return {
      devicePixelWidth: Math.floor(cssWidth * devicePixelRatio),
      devicePixelHeight: Math.floor(cssHeight * devicePixelRatio)
    };
  }

  protected _setDevicePixelSize({devicePixelWidth, devicePixelHeight}: DevicePixelSize): void {
    const [maxDevicePixelWidth, maxDevicePixelHeight] = this.getMaxDrawingBufferSize();
    this.devicePixelWidth = Math.max(1, Math.min(devicePixelWidth, maxDevicePixelWidth));
    this.devicePixelHeight = Math.max(1, Math.min(devicePixelHeight, maxDevicePixelHeight));
  }

  /** Only the latest request can change the canvas. An intervening owner resize takes precedence. */
  #getPendingResize() {
    const request = this.#pendingResize;
    return request &&
      request.canvasWidth === this.canvas.width &&
      request.canvasHeight === this.canvas.height
      ? request
      : null;
  }

  /** Commit a valid request and reconcile the backend even if the owner resized the canvas. */
  _resizeDrawingBufferIfNeeded() {
    const request = this.#getPendingResize();
    this.#pendingResize = null;
    if (request) {
      if (request.width !== this.canvas.width) this.canvas.width = request.width;
      if (request.height !== this.canvas.height) this.canvas.height = request.height;
    }
    const {width, height} = this.canvas;
    if (width !== this.#lastCanvasSize[0] || height !== this.#lastCanvasSize[1]) {
      this._resizeDevice();
      this.#lastCanvasSize = [width, height];
    }
  }

  _observeDevicePixelRatio() {
    if (this.destroyed || !this._canvasObserver.started) {
      return;
    }
    const oldRatio = this.devicePixelRatio;
    this.devicePixelRatio = this.getDevicePixelRatio();

    if (this.props.pixelSizeSource === 'css-dpr') {
      // In css-dpr mode the ResizeObserver watches content-box, which won't fire on a pure DPR
      // change (CSS size unchanged). Recalculate the drawing buffer from the new DPR here.
      this.#applyMeasurement(this._getDevicePixelSizeFromCSSSize(this.cssWidth, this.cssHeight));
    } else {
      this.updatePosition();
    }

    this.device.props.onDevicePixelRatioChange?.(this as CanvasContext | PresentationContext, {
      oldRatio
    });
  }

  updatePosition() {
    if (this.destroyed) {
      return;
    }
    const newRect = this.htmlCanvas?.getBoundingClientRect();
    if (newRect) {
      const position: [number, number] = [newRect.left, newRect.top];

      const positionChanged =
        position[0] !== this._position[0] || position[1] !== this._position[1];
      if (positionChanged) {
        const oldPosition = this._position;
        this._position = position;
        this.device.props.onPositionChange?.(this as CanvasContext | PresentationContext, {
          oldPosition
        });
      }
    }
  }
}

function getContainer(container: HTMLElement | string | null): HTMLElement {
  if (typeof container === 'string') {
    const element = document.getElementById(container);
    if (!element) {
      throw new Error(`${container} is not an HTML element`);
    }
    return element;
  }
  return container || document.body;
}

function getCanvasFromDOM(canvasId: string): HTMLCanvasElement {
  const canvas = document.getElementById(canvasId);
  if (!CanvasSurface.isHTMLCanvas(canvas)) {
    throw new Error('Object is not a canvas element');
  }
  return canvas;
}

function createCanvasElement(props: CanvasContextProps) {
  const {width, height} = props;
  const newCanvas = document.createElement('canvas');
  newCanvas.id = uid('lumagl-auto-created-canvas');
  newCanvas.width = width || 1;
  newCanvas.height = height || 1;
  newCanvas.style.width = Number.isFinite(width) ? `${width}px` : '100%';
  newCanvas.style.height = Number.isFinite(height) ? `${height}px` : '100%';
  if (!props.visible) {
    newCanvas.style.visibility = 'hidden';
  }
  const container = getContainer(props.container || null);
  container.insertBefore(newCanvas, container.firstChild);

  return newCanvas;
}

/** Round both pixel edges so adjacent CSS pixels share a boundary. */
function scalePixel(
  position: number,
  cssSize: number,
  size: number,
  invert = false
): [number, number] {
  if (!size) return [0, 0];
  const ratio = cssSize ? size / cssSize : 1;
  const start = Math.max(0, Math.min(Math.round(position * ratio), size - 1));
  const end = Math.max(1, Math.min(Math.round((position + 1) * ratio), size));
  return [invert ? size - end : start, Math.max(1, end - start)];
}
