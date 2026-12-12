// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useRef, useState} from 'react';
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

/** Mask positions and selection shared by the slider and canvas. */
type Masks = {
  /** Cyan and gold centers in half-height units. */
  centers: [number, number][];
  /** Circle controlled by the keyboard and slider. */
  active: number;
};

/** Clamp the entire circle inside the canvas. */
function moveMask(masks: Masks, index: number, horizontal: number, vertical: number): Masks {
  const centers = masks.centers.slice();
  centers[index] = [
    Math.max(-0.65, Math.min(0.65, horizontal)),
    Math.max(-0.35, Math.min(0.35, vertical))
  ];
  return {centers, active: index};
}

/** Values for the two stencil comparisons and their shared mask geometry. */
export type StencilSettings = {
  /** Enable the second circle with its own selection bit. */
  bits: boolean;
  /** Fill the accepted region instead of limiting the draw to a rectangle. */
  showMask: boolean;
  /** Positions to render this frame. */
  centers: Masks['centers'];
  /** Read the latest input even before a redraw. */
  getMasks: () => Masks;
  /** Update the selected circle and its position slider together. */
  move: (index: number, x: number, y: number) => void;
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
  const [masks, setMasks] = useState<Masks>({
    centers: [
      [bits ? -0.35 : -0.25, 0],
      [0.4, 0]
    ],
    active: bits ? 1 : 0
  });
  const {centers, active} = masks;
  const latest = useRef(masks);
  /** Publish input synchronously so consecutive keys accumulate before React paints. */
  const move: StencilSettings['move'] = (index, horizontal, vertical) => {
    latest.current = moveMask(latest.current, index, horizontal, vertical);
    setMasks(latest.current);
  };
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
      settings={{
        bits,
        showMask,
        centers,
        getMasks: () => latest.current,
        move,
        readMask,
        reference
      }}
      canvasInstructions="Drag a circle or use the arrow keys to move it. Press Space to switch circles when two are visible."
      depthStencilFormat="depth24plus-stencil8"
      code={code}
      loadRenderer={loadStencilRenderer}
      controls={
        <>
          <small>
            {bits
              ? 'Drag either circle. Space switches circles for the arrow keys.'
              : 'Drag the circle or move it with the arrow keys.'}
          </small>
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
            {bits ? (active ? 'Gold position' : 'Cyan position') : 'Circle position'}
            <input
              type="range"
              min={-0.65}
              max={0.65}
              step={0.01}
              value={centers[active][0]}
              onChange={event =>
                move(active, event.currentTarget.valueAsNumber, centers[active][1])
              }
            />
          </label>
        </>
      }
    />
  );
}
