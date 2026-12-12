// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Names, scale and sampler differences displayed next to each comparison. */
const STUDIES = {
  magnification: {
    label: 'Nearest vs. linear magnification',
    scale: 1,
    code: "// Left: magFilter = 'nearest'\n  magFilter: 'linear'"
  },
  mipmaps: {
    label: 'Base texture vs. mipmaps',
    scale: 4,
    code: "// Left: lodMaxClamp = 0\n  minFilter: 'linear',\n  mipmapFilter: 'linear',\n  lodMaxClamp: 6"
  },
  anisotropy: {
    label: 'Trilinear vs. anisotropic filtering',
    scale: 3,
    code: "// Left: maxAnisotropy = 1\n  magFilter: 'linear',\n  minFilter: 'linear',\n  mipmapFilter: 'linear',\n  maxAnisotropy: 16"
  }
};

/** Sampling mode and texture coordinate scale shared by both sides. */
export type SamplingSettings = {
  /** Determines which sampler parameter changes across the divider. */
  study: keyof typeof STUDIES;
  /** Repetitions per unit of surface. */
  scale: number;
};

/** Defer GPU code until the example is close to the viewport. */
async function loadSamplingRenderer() {
  const {createSamplingRenderer} = await import('./sampling-renderer');
  return createSamplingRenderer;
}

/** Compare two sampling configurations over the same ground plane. */
export function SamplingInlineExample({study}: Pick<SamplingSettings, 'study'>): React.JSX.Element {
  const {label, scale: initialScale, code} = STUDIES[study];
  const [scale, setScale] = useState(initialScale);
  return (
    <InlineGPUExample
      label={label}
      canvasInstructions="Drag or use arrow keys to orbit. Hold Command or Ctrl while scrolling to zoom."
      loadRenderer={loadSamplingRenderer}
      settings={{study, scale}}
      code={`// Right sampler
const sampler = device.createSampler({
  addressModeU: 'repeat',
  addressModeV: 'repeat',
  ${code}
});`}
      controls={
        <label>
          Repeats
          <input
            type="range"
            min={initialScale / 2}
            max={initialScale * 2}
            step={initialScale / 20}
            value={scale}
            onChange={event => setScale(event.currentTarget.valueAsNumber)}
          />
          <output>{scale.toFixed(2)}</output>
        </label>
      }
    />
  );
}
