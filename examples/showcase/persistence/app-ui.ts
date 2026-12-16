// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Explains how the persistence effect creates electron trails. */
export const PERSISTENCE_INFO_HTML = `
<p>The moving electrons leave trails that fade over time.</p>
<p>
  <code>EffectRenderer</code> applies the <code>persistence</code> effect to each frame.
  The effect blends the current frame with the accumulated image from previous frames.
</p>
`;
