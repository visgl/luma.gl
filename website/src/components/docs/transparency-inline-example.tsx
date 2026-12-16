// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Selects the ordering comparison and the opacity shared by both views. */
export type TransparencySettings = {
  method: 'material' | 'sorted' | 'weighted' | 'instances';
  opacity: number;
};

/** Loads the OIT renderers only when a preview approaches the viewport. */
async function loadTransparencyRenderer() {
  const {createTransparencyRenderer} = await import('./transparency-renderer');
  return createTransparencyRenderer;
}

const WEIGHTED_CODE = `const weighted =
  new WBOITRenderer(device);
weighted.render({
  sourceTexture, drawOpaqueDepth,
  prepareTranslucent: prepareWeighted,
  drawTranslucent: drawWeighted
});`;

/** Shows how compositing changes with opacity and viewing angle. */
export function TransparencyInlineExample({
  method
}: Pick<TransparencySettings, 'method'>): React.JSX.Element {
  const [opacity, setOpacity] = useState(0.72);
  const label = {
    instances: 'Unsorted vs. depth-sorted instances',
    material: 'Material order vs. depth order',
    sorted: 'Sorted alpha vs. weighted blending',
    weighted: 'Weighted blending vs. A-buffer'
  }[method];
  const code = {
    instances: `// Left: fixed instance IDs
const unsorted = [2, 0, 1];

// Right: farthest first
const order = [...unsorted].sort(
  (first, second) =>
    depth[second] - depth[first]
);
model.shaderInputs.setProps({
  discs: {order}
});`,
    material: `// Left: group by material.
draw([farRed, nearRed, blue]);

// Right: sort back to front.
draw([farRed, blue, nearRed]);`,
    sorted: `// Left: sorted alpha
const order = [0, 1, 2].sort(
  (first, second) =>
    depth[second] - depth[first]
);
model.shaderInputs.setProps({
  discs: {order}
});

// Right: weighted blending
${WEIGHTED_CODE}`,
    weighted: `// Left: weighted blending
${WEIGHTED_CODE}

// Right: per-pixel depth sorting
const exact = new ABufferRenderer(
  device, {
    averageFragmentsPerPixel: 3,
    maxFragmentsPerPixel: 3
  }
);
exact.render({
  sourceTexture, opaqueDepthTexture,
  prepareTranslucent: prepareABuffer,
  drawTranslucent: drawABuffer
});`
  }[method];

  return (
    <InlineGPUExample
      label={label}
      canvasInstructions="Drag or use arrow keys to orbit. Hold Command or Ctrl while scrolling to zoom."
      settings={{method, opacity}}
      code={code}
      loadRenderer={loadTransparencyRenderer}
      controls={
        <label>
          Opacity
          <input
            type="range"
            min={0.05}
            max={1}
            step={0.01}
            value={opacity}
            onChange={event => setOpacity(event.currentTarget.valueAsNumber)}
          />
          <output>{Math.round(opacity * 100)}%</output>
        </label>
      }
    />
  );
}
