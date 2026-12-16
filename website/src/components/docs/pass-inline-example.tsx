// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Select the last pass and the attachments preserved from the first pass. */
export type PassSettings = {
  /** Run the second draw. */
  second: boolean;
  /** Load the first color attachment. */
  color: boolean;
  /** Load the first depth attachment. */
  depth: boolean;
};

/** Defer the two-pass scene until the preview is visible. */
async function loadPassRenderer() {
  return (await import('./pass-renderer')).createPassRenderer;
}

/** Inspect each contribution to an overlapping pair of shapes. */
export function PassInlineExample(): React.JSX.Element {
  const [second, setSecond] = useState(true);
  const [color, setColor] = useState(true);
  const [depth, setDepth] = useState(true);
  return (
    <InlineGPUExample
      label="Color and depth across passes"
      loadRenderer={loadPassRenderer}
      settings={{second, color, depth}}
      code={`const first = device.beginRenderPass({
  framebuffer, clearDepth: 1,
  clearColor: [0.03, 0.06, 0.12, 1]
});
circle.draw(first);
first.end();${
        second
          ? `

const next = device.beginRenderPass({
  framebuffer,
  clearColor: ${color ? 'false' : '[0.03, 0.06, 0.12, 1]'},
  clearDepth: ${depth ? 'false' : '1'}
});
diamond.draw(next);
next.end();`
          : ''
      }`}
      controls={
        <>
          <label>
            <input
              type="checkbox"
              checked={second}
              onChange={event => setSecond(event.currentTarget.checked)}
            />
            Draw second pass
          </label>
          <label>
            <input
              type="checkbox"
              disabled={!second}
              checked={color}
              onChange={event => setColor(event.currentTarget.checked)}
            />
            Keep color
          </label>
          <label>
            <input
              type="checkbox"
              disabled={!second}
              checked={depth}
              onChange={event => setDepth(event.currentTarget.checked)}
            />
            Keep depth
          </label>
        </>
      }
    />
  );
}
