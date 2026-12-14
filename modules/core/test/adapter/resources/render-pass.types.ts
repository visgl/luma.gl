// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';

/** Check both the input and the stored target of a render pass. */
export function checkRenderTargets(device: Device): void {
  // @ts-expect-error Pass options are required.
  device.beginRenderPass();
  // @ts-expect-error A discard pass must explicitly specify its target.
  device.commandEncoder.beginRenderPass({discard: true});
  // @ts-expect-error Undefined does not select a canvas.
  device.beginRenderPass({framebuffer: undefined});
  const pass = device.beginRenderPass({framebuffer: null, discard: true});
  // @ts-expect-error A discard pass may have no framebuffer.
  pass.props.framebuffer.getViewport();
  pass.end();
}
