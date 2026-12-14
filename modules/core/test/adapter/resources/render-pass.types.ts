// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';

/** Check both the input and the stored target of a render pass. */
export function checkRenderTargets(device: Device): void {
  // @ts-expect-error Explicit null is never a request for the default canvas.
  device.beginRenderPass({framebuffer: null});
  const pass = device.beginRenderPass({framebuffer: undefined});
  // @ts-expect-error Default passes have no explicit framebuffer.
  pass.props.framebuffer.getViewport();
  pass.props.framebuffer?.getViewport();
  pass.end();
}
