// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {webgl2Adapter, WebGLDevice} from '@luma.gl/core/webgl';
import {registerWebGLDeveloperTools} from '../../../src/webgl/context/helpers/debug-hooks';

it('concurrent attachments to one WebGL context return the same device', async () => {
  const gl = document.createElement('canvas').getContext('webgl2')!;
  let concurrentDevice: WebGLDevice | undefined;
  // Finish a second attachment while the first awaits debug tools.
  registerWebGLDeveloperTools({
    async load() {
      concurrentDevice = await webgl2Adapter.attach(gl, {debug: false, debugWebGL: false});
    },
    makeDebugContext: context => context
  });

  try {
    const device = await webgl2Adapter.attach(gl, {debug: true});
    expect(device).toBe(concurrentDevice);
    expect(device.ownsHandle).toBe(false);
  } finally {
    WebGLDevice.getDeviceFromContext(gl)?.destroy();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
});
