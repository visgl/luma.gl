// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React from 'react';
import {InlineGPUExample} from './inline-gpu-example';

/** Load the ID pass and display pass only when visible. */
async function loadPickingRenderer() {
  return (await import('./picking-renderer')).createPickingRenderer;
}

/** Compare the color ID buffer and the highlighted scene at the same coordinates. */
export function PickingInlineExample(): React.JSX.Element {
  return (
    <InlineGPUExample
      label="Object IDs and highlighting"
      canvasInstructions="Move the pointer, tap, or use the arrow keys to pick a tile."
      settings={{}}
      loadRenderer={loadPickingRenderer}
      language="wgsl"
      code={`// Read the ID at the pointer
let selected = textureLoad(
  identities, pointer, 0
).rgb;

// Compare each visible pixel
let id = textureLoad(
  identities, pixel, 0
).rgb;
let highlight = any(id != vec3f(0))
  && all(id == selected);`}
    />
  );
}
