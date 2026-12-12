// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {evaluateGraphExpression} from '../../../../../examples/v10/gpgpu/src/graph-expression';
import {expect, it} from 'vitest';
import {GPUDataEvaluator} from '@luma.gl/graph/gpgpu';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  it(`preserves wide expression output readback in the example on ${backend}`, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const coordinates = GPUDataEvaluator.fromArray(new Float32Array([1, 2, 3, 4, 5, 6]), {size: 3});
    const result = await evaluateGraphExpression(device, 'interleave(coordinates, coordinates)', {
      coordinates
    });
    try {
      expect(result.output.size).toBe(6);
      expect(Array.from(await result.output.readValue())).toEqual([
        1, 2, 3, 1, 2, 3, 4, 5, 6, 4, 5, 6
      ]);
    } finally {
      result.destroy();
      coordinates.destroy();
    }
  });

  it('runs the default Arrow calculator expression on ' + backend, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const coordinates = GPUDataEvaluator.fromArray(new Float64Array([3, 4, 0, 0, 0, 6]), {size: 3});
    const ranks = GPUDataEvaluator.fromArray(new Uint8Array([1, 2]), {size: 1});
    const result = await evaluateGraphExpression(device, 'length(fround(coordinates))', {
      coordinates,
      ranks
    });
    try {
      expect(Array.from(await result.output.readValue())).toEqual([5, 6]);
      expect(result.nodeCount).toBe(3);
    } finally {
      result.destroy();
      coordinates.destroy();
      ranks.destroy();
    }
  });
}
