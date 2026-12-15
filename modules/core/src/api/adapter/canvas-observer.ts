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

  #resizeObserver: ResizeObserver | undefined;
  #intersectionObserver: IntersectionObserver | undefined;
  #observeDevicePixelRatioTimeout: ReturnType<typeof setTimeout> | null = null;
  #observeDevicePixelRatioMediaQuery: MediaQueryList | null = null;
  readonly #handleDevicePixelRatioChange = () => this.#refreshDevicePixelRatio();
  #trackPositionInterval: ReturnType<typeof setInterval> | null = null;
  #started = false;

  /** Whether the DOM observers and polling loops have been started. */
  get started(): boolean {
    return this.#started;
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
    if (this.#started || !this.props.canvas) {
      return;
    }

    this.#started = true;
    this.#intersectionObserver ||= new IntersectionObserver(this.props.onIntersection);
    this.#resizeObserver ||= new ResizeObserver(this.props.onResize);

    this.#intersectionObserver.observe(this.props.canvas);
    const box = this.props.resizeObserverBox;
    try {
      this.#resizeObserver.observe(this.props.canvas, {box});
    } catch {
      this.#resizeObserver.observe(this.props.canvas, {box: 'content-box'});
    }

    this.#observeDevicePixelRatioTimeout = setTimeout(this.#handleDevicePixelRatioChange, 0);

    if (this.props.trackPosition) {
      this.#trackPositionInterval = setInterval(() => {
        if (this.#started) this.props.onPositionChange();
      }, 100);
    }
  }

  /** Stops DOM observation, media-query listeners, and position polling. */
  stop(): void {
    if (!this.#started) {
      return;
    }

    this.#started = false;

    if (this.#observeDevicePixelRatioTimeout) {
      clearTimeout(this.#observeDevicePixelRatioTimeout);
      this.#observeDevicePixelRatioTimeout = null;
    }

    if (this.#observeDevicePixelRatioMediaQuery) {
      this.#observeDevicePixelRatioMediaQuery.removeEventListener(
        'change',
        this.#handleDevicePixelRatioChange
      );
      this.#observeDevicePixelRatioMediaQuery = null;
    }

    if (this.#trackPositionInterval) {
      clearInterval(this.#trackPositionInterval);
      this.#trackPositionInterval = null;
    }

    this.#resizeObserver?.disconnect();
    this.#intersectionObserver?.disconnect();
  }

  /** Reports the current device pixel ratio and arms the media query for its next change. */
  #refreshDevicePixelRatio(): void {
    if (!this.#started) {
      return;
    }

    this.props.onDevicePixelRatioChange();
    // The callback may have destroyed the surface.
    if (!this.#started) return;

    this.#observeDevicePixelRatioMediaQuery?.removeEventListener(
      'change',
      this.#handleDevicePixelRatioChange
    );
    this.#observeDevicePixelRatioMediaQuery = matchMedia(
      `(resolution: ${window.devicePixelRatio}dppx)`
    );
    this.#observeDevicePixelRatioMediaQuery.addEventListener(
      'change',
      this.#handleDevicePixelRatioChange,
      {once: true}
    );
  }
}
