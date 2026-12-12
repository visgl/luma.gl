// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Rectangle and single-mask views. */
const CLIPPING = [
  {label: 'Unclipped rectangle', readMask: 0, reference: 1},
  {label: 'Show mask', readMask: 1, reference: 1},
  {label: 'Inside circle', readMask: 1, reference: 1},
  {label: 'Outside circle', readMask: 1, reference: 0}
];
/** Read masks and references for two independent bits. */
const BITS = [
  {label: 'Clip bit', readMask: 1, reference: 1},
  {label: 'Selection bit', readMask: 128, reference: 128},
  {label: 'Both bits', readMask: 129, reference: 129},
  {label: 'Selection only', readMask: 129, reference: 128}
];

/** Values for the two stencil comparisons and their shared mask geometry. */
export type StencilSettings = {
  /** Enable the second circle with its own selection bit. */
  bits: boolean;
  /** Fill the accepted region instead of limiting the draw to a rectangle. */
  showMask: boolean;
  /** Horizontal center of the movable circle in half-height units. */
  offset: number;
  /** Bits included in the equality comparison. */
  readMask: number;
  /** Expected value of the selected bits. */
  reference: number;
};

/** Load the GPU code when the preview is visible. */
async function loadStencilRenderer() {
  const {createStencilRenderer} = await import('./stencil-renderer');
  return createStencilRenderer;
}

/** Format an eight-bit stencil value for the source snippet. */
function hex(value: number): string {
  return '0x' + value.toString(16).padStart(2, '0');
}

/** Explore a circular clip or compare two independent bits in one stencil attachment. */
export function StencilInlineExample({bits = false}: {bits?: boolean}): React.JSX.Element {
  const options = bits ? BITS : CLIPPING;
  const [choice, setChoice] = useState(2);
  const [offset, setOffset] = useState(bits ? 0.4 : -0.25);
  const {readMask, reference} = options[choice];
  const showMask = !bits && choice === 1;
  const code = `// Cyan circle writes bit 0 (0x01).
${bits ? '// Gold circle writes bit 7 (0x80).' : showMask ? '// Draw white across the whole canvas.' : '// Draw the red rectangle.'}
// Test the stored bits
content.setParameters({
  stencilCompare: 'equal',
  stencilReadMask: ${hex(readMask)},
  stencilWriteMask: 0
});
pass.setParameters({
  stencilReference: ${hex(reference)}
});
content.draw(pass);`;

  return (
    <InlineGPUExample
      label={bits ? 'Independent stencil bits' : 'Clip a rectangle with stencil'}
      settings={{bits, showMask, offset, readMask, reference}}
      depthStencilFormat="depth24plus-stencil8"
      code={code}
      loadRenderer={loadStencilRenderer}
      controls={
        <>
          <label>
            {bits ? 'Test' : 'View'}
            <select value={choice} onChange={event => setChoice(Number(event.currentTarget.value))}>
              {options.map(({label}, index) => (
                <option key={label} value={index}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {bits ? 'Selection position' : 'Circle position'}
            <input
              type="range"
              min={-0.65}
              max={0.65}
              step={0.01}
              value={offset}
              onChange={event => setOffset(event.currentTarget.valueAsNumber)}
            />
          </label>
        </>
      }
    />
  );
}
