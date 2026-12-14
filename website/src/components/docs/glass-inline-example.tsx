// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Labels and slider ranges for the two independent material studies. */
const EFFECTS = {
  refractionStrength: {
    label: 'Refraction strength',
    comparison: 'Straight vs. refracted light',
    initialValue: 1.35,
    maximum: 2
  },
  dispersion: {
    label: 'Dispersion',
    comparison: 'Glass without and with chromatic dispersion',
    initialValue: 4,
    maximum: 8
  }
};

/** Selects the glass material parameter varied on the right of the divider. */
export type GlassSettings = {
  /** Material property controlled by the slider. */
  effect: keyof typeof EFFECTS;
  /** Current value for the right side. The left side always uses zero. */
  value: number;
};

/** Load the shader and rendering code only when the preview approaches the viewport. */
async function loadGlassRenderer() {
  const {createGlassRenderer} = await import('./glass-renderer');
  return createGlassRenderer;
}

/** Compares a glass parameter against zero using one camera and the same captured background. */
export function GlassInlineExample({effect}: Pick<GlassSettings, 'effect'>): React.JSX.Element {
  const {label, comparison, initialValue, maximum} = EFFECTS[effect];
  const [value, setValue] = useState(initialValue);
  /** Keep the copyable snippet in sync with the adjustable material. */
  const code = `// Left: ${effect} = 0
// Right: adjustable glass
model.shaderInputs.setProps({
  glassMaterial: {
    sceneColorTexture,
    viewportSize: [width, height],
    indexOfRefraction: 1.5,
    thickness: 1.6,
    refractionStrength: ${effect === 'refractionStrength' ? value.toFixed(2) : 1},
    dispersion: ${effect === 'dispersion' ? value.toFixed(2) : 0},
    iridescenceStrength: 0
  }
});`;

  return (
    <InlineGPUExample
      label={comparison}
      canvasInstructions="Drag or use arrow keys to orbit. Hold Command or Ctrl while scrolling to zoom."
      settings={{effect, value}}
      code={code}
      loadRenderer={loadGlassRenderer}
      controls={
        <label>
          {label}
          <input
            type="range"
            min={0}
            max={maximum}
            step={0.01}
            value={value}
            onChange={event => setValue(event.currentTarget.valueAsNumber)}
          />
          <output>{value.toFixed(2)}</output>
        </label>
      }
    />
  );
}
