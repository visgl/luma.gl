// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useState} from 'react';
import {InlineGPUExample} from './inline-gpu-example';

export type AntialiasingSettings = {
  cutout: boolean;
  angle: number;
};

async function loadRenderer() {
  const {createAntialiasingRenderer} = await import('./antialiasing-renderer');
  return createAntialiasingRenderer;
}

/** Compares two rasterization settings on the same magnified pixel grid. */
export function AntialiasingInlineExample({cutout = false}: {cutout?: boolean}): React.JSX.Element {
  const [angle, setAngle] = useState(12);
  return (
    <InlineGPUExample
      label={cutout ? 'Alpha test vs. alpha-to-coverage' : 'Single sample vs. 4x MSAA'}
      settings={{cutout, angle}}
      loadRenderer={loadRenderer}
      code={
        cutout
          ? `// Both targets use 4x MSAA.
// Left: discard alpha below 0.5.
// Right: output alpha as coverage.
model.setParameters({
  sampleAlphaToCoverageEnabled: true
});`
          : `// Left: 1 sample. Right: 4 samples.
const target = device.createFramebuffer({
  width, height,
  samples: 4,
  colorAttachments: ['rgba8unorm']
});

// Model matches the pass.
const pass = device.beginRenderPass({
  framebuffer: target
});
model.draw(pass);
pass.end();`
      }
      controls={
        <label>
          Rotation
          <input
            type="range"
            min={0}
            max={90}
            value={angle}
            onChange={event => setAngle(event.currentTarget.valueAsNumber)}
          />
          <output>{angle}°</output>
        </label>
      }
    />
  );
}
