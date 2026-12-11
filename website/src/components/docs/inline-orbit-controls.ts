// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {OrbitControls} from '@luma.gl/engine/api';

/** Connects orbit gestures and keyboard navigation to a demand-driven documentation preview. */
export function bindInlineOrbitControls(
  canvas: HTMLCanvasElement,
  orbit: OrbitControls,
  requestDraw: () => void
): () => void {
  canvas.style.touchAction = 'pan-y';

  /** Redraws the example while a pointer is dragging the orbit camera. */
  const updateOrbit = (event: PointerEvent) => {
    if (event.buttons || event.pointerType === 'touch') {
      requestDraw();
    }
  };
  /** Redraws only when the orbit controls consume a modified scroll gesture. */
  const updateZoom = (event: WheelEvent) => {
    if (event.defaultPrevented) {
      requestDraw();
    }
  };
  /** Applies keyboard orbit movement and requests a frame. */
  const handleOrbitKey = (event: KeyboardEvent) => {
    switch (event.key) {
      case 'ArrowLeft':
        orbit.setProps({yaw: orbit.yaw - 0.08});
        break;
      case 'ArrowRight':
        orbit.setProps({yaw: orbit.yaw + 0.08});
        break;
      case 'ArrowUp':
        orbit.setProps({pitch: orbit.pitch + 0.08});
        break;
      case 'ArrowDown':
        orbit.setProps({pitch: orbit.pitch - 0.08});
        break;
      default:
        return;
    }
    event.preventDefault();
    requestDraw();
  };
  canvas.addEventListener('pointermove', updateOrbit);
  canvas.addEventListener('keydown', handleOrbitKey);
  canvas.addEventListener('wheel', updateZoom, {passive: true});
  return () => {
    canvas.removeEventListener('pointermove', updateOrbit);
    canvas.removeEventListener('keydown', handleOrbitKey);
    canvas.removeEventListener('wheel', updateZoom);
    orbit.destroy();
  };
}
