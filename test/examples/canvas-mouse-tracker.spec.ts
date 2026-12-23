// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {CanvasMouseTracker} from '../../examples/canvas-mouse-tracker';

it('tracks CSS offsets and releases the shared canvas on finalization', () => {
  const canvas = document.createElement('canvas');
  const added = vi.spyOn(canvas, 'addEventListener');
  const removed = vi.spyOn(canvas, 'removeEventListener');
  const tracker = new CanvasMouseTracker();
  expect(added).not.toHaveBeenCalled();
  const move = new MouseEvent('mousemove', {clientX: 13, clientY: 27});
  expect(tracker.getPosition(canvas)).toBeNull();
  canvas.dispatchEvent(move);
  expect(tracker.getPosition(canvas)).toEqual([13, 27]);
  canvas.dispatchEvent(new MouseEvent('mouseleave'));
  expect(tracker.getPosition(canvas)).toBeNull();
  expect(added).toHaveBeenCalledTimes(2);
  tracker.destroy();
  expect(removed.mock.calls).toEqual(added.mock.calls);

  const next = new CanvasMouseTracker();
  expect(next.getPosition(canvas)).toBeNull();
  canvas.dispatchEvent(move);
  expect(next.getPosition(canvas)).toEqual([13, 27]);
  next.destroy();
  added.mockRestore();
  removed.mockRestore();
});
