// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {NullDevice} from '@luma.gl/core/test-utils';
import {CubeGeometry, GPUGeometry} from '@luma.gl/engine/api';
import {makeGPUGeometry} from '../../../src/api/geometry/gpu-geometry';
import {
  makeGPUVectorGeometry,
  makeGPUVectorGeometryFromGPUGeometry
} from '../../../src/api/geometry/gpu-vector-geometry-adapter';

it('destroys the backing geometry and its buffers once for uploaded vector geometry', () => {
  const device = new NullDevice({});
  const geometry = makeGPUVectorGeometry(device, new CubeGeometry({indices: true}));
  try {
    expect(geometry.ownedResources).toHaveLength(1);
    const backing = geometry.ownedResources[0] as GPUGeometry;
    expect(backing).toBeInstanceOf(GPUGeometry);
    expect(backing.owner).toBe(geometry);
    const destroyVertex = vi.spyOn(backing.attributes.geometry, 'destroy');
    const destroyIndex = vi.spyOn(backing.indices!, 'destroy');

    geometry.destroy();
    geometry.destroy();

    expect(backing.destroyed).toBe(true);
    expect(backing.attributes.geometry.destroyed).toBe(true);
    expect(backing.indices!.destroyed).toBe(true);
    expect(destroyVertex).toHaveBeenCalledTimes(1);
    expect(destroyIndex).toHaveBeenCalledTimes(1);
  } finally {
    geometry.destroy();
    device.destroy();
  }
});

it('leaves borrowed buffers live when a vector geometry view is destroyed', () => {
  const device = new NullDevice({});
  const backing = makeGPUGeometry(device, new CubeGeometry({indices: true}));
  const firstView = makeGPUVectorGeometryFromGPUGeometry(backing);
  const secondView = makeGPUVectorGeometryFromGPUGeometry(backing);
  try {
    expect(firstView.ownedResources).toEqual([]);
    firstView.destroy();

    expect(backing.destroyed).toBe(false);
    expect(backing.attributes.geometry.destroyed).toBe(false);
    expect(backing.indices!.destroyed).toBe(false);
    expect(secondView.indices!.data[0].buffer).toBe(backing.indices);
  } finally {
    firstView.destroy();
    secondView.destroy();
    backing.destroy();
    device.destroy();
  }
});
