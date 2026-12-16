// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Settings shared by both halves of a depth comparison. */
export type DepthSettings = {
  precision: boolean;
  reverseOrder: boolean;
  writeDepth: boolean;
  near: number;
};

async function loadDepthRenderer() {
  const {createDepthRenderer} = await import('./depth-renderer');
  return createDepthRenderer;
}

/** Compare draw order or projection conventions with a shared orbit camera. */
export function DepthInlineExample({precision = false}: {precision?: boolean}): React.JSX.Element {
  const [reverseOrder, setReverseOrder] = useState(false);
  const [writeDepth, setWriteDepth] = useState(true);
  const [nearExponent, setNearExponent] = useState(-1);
  const near = Number((10 ** nearExponent).toPrecision(3));
  const code = precision
    ? `// Left: 1 - near / distance
// Right: near / distance
const near = ${near};
model.setParameters({
  depthFormat: 'depth32float',
  depthWriteEnabled: true,
  depthCompare: reverseZ
    ? 'greater-equal' : 'less-equal'
});
const pass = device.beginRenderPass({
  framebuffer,
  clearDepth: reverseZ ? 0 : 1
});`
    : `// Left: always pass
// Right: test against stored depth
for (const model of [${reverseOrder ? 'gold, blue' : 'blue, gold'}]) {
  model.setParameters({
    depthFormat: 'depth32float',
    depthCompare: right
      ? 'less-equal' : 'always',
    depthWriteEnabled: ${writeDepth}
  });
  model.draw(pass);
}`;
  return (
    <InlineGPUExample
      label={precision ? 'Conventional depth vs. reverse-Z' : 'Draw order vs. depth testing'}
      canvasInstructions="Drag or use arrow keys to orbit. Hold Command or Ctrl while scrolling to zoom."
      code={code}
      settings={{precision, reverseOrder, writeDepth, near}}
      depthStencilFormat="depth32float"
      loadRenderer={loadDepthRenderer}
      controls={
        precision ? (
          <label>
            Near plane
            <input
              type="range"
              min={-2}
              max={2}
              step={0.05}
              value={nearExponent}
              aria-valuetext={String(near)}
              onChange={event => setNearExponent(event.currentTarget.valueAsNumber)}
            />
            <output>{near}</output>
          </label>
        ) : (
          <>
            <label>
              <input
                type="checkbox"
                checked={reverseOrder}
                onChange={event => setReverseOrder(event.currentTarget.checked)}
              />
              Reverse draw order
            </label>
            <label>
              <input
                type="checkbox"
                checked={writeDepth}
                onChange={event => setWriteDepth(event.currentTarget.checked)}
              />
              Write depth
            </label>
          </>
        )
      }
    />
  );
}
