// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Camera distance from the world origin and sub-unit pan. */
export type PrecisionSettings = {
  /** Magnitude of the scene coordinates. */
  origin: number;
  /** Horizontal camera offset. */
  pan: number;
};

/** Load the precision comparison on demand. */
async function loadPrecisionRenderer() {
  return (await import('./precision-renderer')).createPrecisionRenderer;
}

/** Compare rounding before and after subtracting a shared origin. */
export function PrecisionInlineExample(): React.JSX.Element {
  const [power, setPower] = useState(24);
  const [pan, setPan] = useState(0.4);
  const origin = 2 ** power;
  return (
    <InlineGPUExample
      label="World coordinates vs. origin rebasing"
      settings={{origin, pan}}
      loadRenderer={loadPrecisionRenderer}
      code={`const origin = 2 ** ${power};
const camera = origin + ${pan.toFixed(2)};
const point = origin + 1;

// Left: convert before subtracting
Math.fround(point) - Math.fround(camera)
// = ${Math.fround(origin + 1) - Math.fround(origin + pan)}

// Right: subtract in JavaScript first
Math.fround(point - camera)
// ≈ ${(1 - pan).toFixed(2)}`}
      controls={
        <>
          <label>
            Origin
            <input
              type="range"
              min={8}
              max={26}
              value={power}
              aria-valuetext={String(origin)}
              onChange={event => setPower(event.currentTarget.valueAsNumber)}
            />
            <output>{origin.toLocaleString('en-US')}</output>
          </label>
          <label>
            Pan
            <input
              type="range"
              min={-2}
              max={2}
              step={0.01}
              value={pan}
              onChange={event => setPan(event.currentTarget.valueAsNumber)}
            />
            <output>{pan.toFixed(2)}</output>
          </label>
        </>
      }
    />
  );
}
