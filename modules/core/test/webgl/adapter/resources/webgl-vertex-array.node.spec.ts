// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';

it.each([
  'Chrome',
  'Firefox'
])('checks %s once and preserves attribute zero behavior', async browser => {
  vi.resetModules();
  const getBrowser = vi.fn(() => browser);
  vi.doMock('probe.gl/env', async importOriginal => ({
    ...(await importOriginal<typeof import('probe.gl/env')>()),
    getBrowser
  }));
  try {
    const {WEBGLVertexArray} = await import('@luma.gl/core/webgl');
    const gl = {
      enableVertexAttribArray: vi.fn(),
      disableVertexAttribArray: vi.fn(),
      bindVertexArray: vi.fn()
    };
    const array = Object.create(WEBGLVertexArray.prototype);
    Object.defineProperties(array, {device: {value: {gl}}, handle: {value: {}}});
    getBrowser.mockClear();
    array._enable(0, true);
    array._enable(0, false);
    array._enable(0, false);
    array._enable(1, false);
    expect(gl.enableVertexAttribArray).toHaveBeenCalledWith(0);
    expect(gl.disableVertexAttribArray.mock.calls).toEqual(
      browser === 'Chrome' ? [[0], [0], [1]] : [[1]]
    );
    expect(getBrowser).toHaveBeenCalledTimes(1);
  } finally {
    vi.doUnmock('probe.gl/env');
    vi.resetModules();
  }
});
