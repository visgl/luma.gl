// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

const CLIPPING = [
  {label: 'Unclipped rectangle', readMask: 0, reference: 1},
  {label: 'Show mask', readMask: 1, reference: 1},
  {label: 'Inside circle', readMask: 1, reference: 1},
  {label: 'Outside circle', readMask: 1, reference: 0}
];
const BITS = [
  {label: 'Clip bit', readMask: 1, reference: 1},
  {label: 'Selection bit', readMask: 128, reference: 128},
  {label: 'Both bits', readMask: 129, reference: 129},
  {label: 'Selection only', readMask: 129, reference: 128}
];

/** Values for the two stencil comparisons and their shared mask geometry. */
export type StencilSettings = {
  bits: boolean;
  showMask: boolean;
  offset: number;
  readMask: number;
  reference: number;
};

async function loadStencilRenderer() {
  const {createStencilRenderer} = await import('./stencil-renderer');
  return createStencilRenderer;
}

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
  const code = `const masks = [
  {model: circle, bit: 0x01}${bits ? ',\n  {model: selection, bit: 0x80}' : ''}
];
for (const {model, bit} of masks) {
  model.setParameters({
    colorMask: 0,
    stencilPassOperation: 'replace',
    stencilWriteMask: bit
  });
  pass.setParameters({
    stencilReference: bit
  });
  model.draw(pass);
}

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
