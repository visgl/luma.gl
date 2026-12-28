// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Options and callbacks used by {@link CanvasObserver}. */
type CanvasObserverProps = {
  /** HTML canvas element whose DOM lifecycle should be observed. */
  canvas?: HTMLCanvasElement;
  /** Whether to poll for canvas position changes. */
  trackPosition: boolean;
  /** ResizeObserver box type passed to `observe()`. */
  resizeObserverBox: ResizeObserverBoxOptions;
  /** Called with ResizeObserver entries for the observed canvas. */
  onResize: (entries: ResizeObserverEntry[]) => void;
  /** Called with IntersectionObserver entries for the observed canvas. */
  onIntersection: (entries: IntersectionObserverEntry[]) => void;
  /** Called when the window device pixel ratio may have changed. */
  onDevicePixelRatioChange: () => void;
  /** Called while canvas position tracking is enabled. */
  onPositionChange: () => void;
};

/**
 * Internal DOM observer orchestration for HTML canvas surfaces.
 *
 * @remarks
 * CanvasSurface owns the tracked state and device callback dispatch. This helper only manages
 * browser observers, timers, and polling loops, then reports events through callbacks.
 */
export class CanvasObserver {
  /** Observer options and event callbacks. */
  readonly props: CanvasObserverProps;

  protected _resizeObserver: ResizeObserver | undefined;
  protected _intersectionObserver: IntersectionObserver | undefined;
  protected _observeDevicePixelRatioTimeout: ReturnType<typeof setTimeout> | null = null;
  protected _observeDevicePixelRatioMediaQuery: MediaQueryList | null = null;
  protected readonly _handleDevicePixelRatioChange = () => this._refreshDevicePixelRatio();
  protected _trackPositionInterval: ReturnType<typeof setInterval> | null = null;
  protected _started = false;

  /** Whether the DOM observers and polling loops have been started. */
  get started(): boolean {
    return this._started;
  }

  /**
   * Creates an observer coordinator for one HTML canvas.
   *
   * @param props - Observer options and event callbacks.
   */
  constructor(props: CanvasObserverProps) {
    this.props = props;
  }

  /** Starts DOM observation and optional position polling. */
  start(): void {
    if (this._started || !this.props.canvas) {
      return;
    }

    this._started = true;
    this._intersectionObserver ||= new IntersectionObserver(this.props.onIntersection);
    this._resizeObserver ||= new ResizeObserver(this.props.onResize);

    this._intersectionObserver.observe(this.props.canvas);
    const box = this.props.resizeObserverBox;
    try {
      this._resizeObserver.observe(this.props.canvas, {box});
    } catch {
      this._resizeObserver.observe(this.props.canvas, {box: 'content-box'});
    }

    this._observeDevicePixelRatioTimeout = setTimeout(this._handleDevicePixelRatioChange, 0);

    if (this.props.trackPosition) {
      this._trackPositionInterval = setInterval(() => {
        if (this._started) this.props.onPositionChange();
      }, 100);
    }
  }

  /** Stops DOM observation, media-query listeners, and position polling. */
  stop(): void {
    if (!this._started) {
      return;
    }

    this._started = false;

    if (this._observeDevicePixelRatioTimeout) {
      clearTimeout(this._observeDevicePixelRatioTimeout);
      this._observeDevicePixelRatioTimeout = null;
    }

    if (this._observeDevicePixelRatioMediaQuery) {
      this._observeDevicePixelRatioMediaQuery.removeEventListener(
        'change',
        this._handleDevicePixelRatioChange
      );
      this._observeDevicePixelRatioMediaQuery = null;
    }

    if (this._trackPositionInterval) {
      clearInterval(this._trackPositionInterval);
      this._trackPositionInterval = null;
    }

    this._resizeObserver?.disconnect();
    this._intersectionObserver?.disconnect();
  }

  /** Reports the current device pixel ratio and arms the media query for its next change. */
  protected _refreshDevicePixelRatio(): void {
    if (!this._started) {
      return;
    }

    this.props.onDevicePixelRatioChange();
    // The callback may have destroyed the surface.
    if (!this._started) return;

    this._observeDevicePixelRatioMediaQuery?.removeEventListener(
      'change',
      this._handleDevicePixelRatioChange
    );
    this._observeDevicePixelRatioMediaQuery = matchMedia(
      `(resolution: ${window.devicePixelRatio}dppx)`
    );
    this._observeDevicePixelRatioMediaQuery.addEventListener(
      'change',
      this._handleDevicePixelRatioChange,
      {once: true}
    );
  }
}
