// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {expect, it} from 'vitest';
import {createEmitterFixture, SOFTWARE_WEBGPU_TIMEOUT} from './ray-secondary-emitter-mis';

// On SwiftShader, compiling both cutout variants in one test can exhaust its time budget.
it.for(['diffuse', 'pbr'] as const)(
  'blocks %s emitter radiance without cutout filtering',
  async (transportMode, {skip}) => {
    if (!webgpuAdapter.isSupported()) return skip();
    const {options, estimate, setCutoutEmitter, destroy} =
      await createEmitterFixture(transportMode);
    try {
      options.emitterSampling = true;
      options.emitterSelection = 'power';
      setCutoutEmitter();
      expect(await estimate()).toBe(0);
    } finally {
      destroy();
    }
  },
  SOFTWARE_WEBGPU_TIMEOUT
);
