// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Tracks the canvas-relative CSS pixel coordinates used by example picking. */
export class CanvasMouseTracker {
  /** Canvas currently receiving mouse events, or null while detached. */
  private canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  /** Last canvas-relative CSS pixel position, cleared on leave or detach. */
  private position: [number, number] | null = null;

  /** Start tracking on the first frame, after asynchronous initialization succeeds. */
  getPosition(canvas: HTMLCanvasElement | OffscreenCanvas): [number, number] | null {
    if (canvas !== this.canvas) {
      this.destroy();
      this.canvas = canvas;
      canvas.addEventListener('mousemove', this.handleMove);
      canvas.addEventListener('mouseleave', this.handleLeave);
    }
    return this.position;
  }

  /** Stop tracking when the example is finalized. */
  destroy(): void {
    this.canvas?.removeEventListener('mousemove', this.handleMove);
    this.canvas?.removeEventListener('mouseleave', this.handleLeave);
    this.canvas = null;
    this.position = null;
  }

  /** Record CSS offsets without applying the device pixel ratio. */
  private handleMove = (event: Event): void => {
    if (event instanceof MouseEvent) {
      this.position = [event.offsetX, event.offsetY];
    }
  };

  /** Clear hover picking when the mouse leaves the canvas. */
  private handleLeave = (): void => {
    this.position = null;
  };
}
