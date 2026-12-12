// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {getNullTestDevice, getResourceCounts} from '@luma.gl/core/test-utils';
import {Matrix4} from '@math.gl/core/matrix';
import {BoxGeometry} from '@math.gl/geometry/primitives';
import {Geometry} from '@luma.gl/engine/api';
import {
  Scenegraph,
  GroupNode,
  GeometryNode,
  createScenegraphAssetFromGeometry,
  type GeometryAssetOptions,
  type ScenegraphView
} from '@luma.gl/engine/scenegraph';
import {describe, expect, test} from 'vitest';

/** Two named branches share one source mesh. */
function example() {
  const geometry = new Geometry(new BoxGeometry());
  const root = new GroupNode({id: 'desk'});
  for (const id of ['left', 'right']) {
    const group = new GroupNode({id, position: [id === 'left' ? -1 : 1, 0, 0]});
    group.add(new GeometryNode({id: 'leg', geometry, scale: [0.1, 2, 0.1]}));
    root.add(group);
  }
  root.add(
    new GroupNode({
      id: 'hidden',
      display: false,
      children: [new GeometryNode({id: 'leg', geometry})]
    })
  );
  return root;
}

/** Test surface. */
const options: GeometryAssetOptions = {
  capacity: 2,
  getMaterial: () => ({color: [0.5, 0.2, 0.1], metallic: 0, roughness: 0.8})
};
/** Camera for draw submission. */
const view: ScenegraphView = {viewProjectionMatrix: new Matrix4(), cameraPosition: [0, 0, 4]};

describe('Geometry asset', () => {
  for (const strategy of ['instance', 'merge-static'] as const) {
    test(strategy + ' retains paths and shares geometry across graphs', async () => {
      const device = await getNullTestDevice();
      const start = getResourceCounts();
      const root = example();
      const asset = createScenegraphAssetFromGeometry(device, root, {...options, strategy});
      root.destroy();
      const first = new Scenegraph(),
        second = new Scenegraph();
      const pass = device.beginRenderPass({});
      try {
        expect(asset.groups).toHaveLength(1);
        const group = asset.groups[0];
        expect(group.slots).toBe(strategy === 'instance' ? 2 : 1);
        expect(group.triangles).toBe(24);
        expect(group.instanceBytes).toBe(options.capacity * group.slots * 128);
        expect(group.getPartPath(0, 0)).toEqual(['desk', 'left', 'leg']);
        expect(
          group.getPartPath(strategy === 'instance' ? 1 : 0, strategy === 'instance' ? 0 : 12)
        ).toEqual(['desk', 'right', 'leg']);
        expect(group.getPartPath(0, 24)).toBeUndefined();
        const one = first.instantiate(asset),
          two = first.instantiate(asset);
        second.instantiate(asset);
        expect(first.draw(pass, view)).toBe(1);
        const ready = getResourceCounts();
        two.setMatrix(new Matrix4().translate([4, 0, 1]));
        expect(first.draw(pass, view)).toBe(1);
        expect(getResourceCounts()).toEqual(ready);
        const excess = first.instantiate(asset);
        expect(() => first.draw(pass, view)).toThrow(/Required 3, capacity 2/);
        excess.display = false;
        expect(first.draw(pass, view)).toBe(1);
        one.destroy();
        two.destroy();
        excess.destroy();
        expect(first.draw(pass, view)).toBe(0);
        expect(second.draw(pass, view)).toBe(1);
      } finally {
        pass.end();
        first.destroy();
        second.destroy();
        asset.destroy();
      }
      expect(getResourceCounts()).toEqual(start);
    });
  }
  test('rejects invalid input without leaking buffers', async () => {
    const device = await getNullTestDevice(),
      root = example();
    const start = getResourceCounts();
    try {
      expect(() =>
        createScenegraphAssetFromGeometry(device, root, {...options, capacity: 0})
      ).toThrow(/capacity/);
      expect(() =>
        createScenegraphAssetFromGeometry(device, root, {
          ...options,
          capacity: Number.MAX_SAFE_INTEGER
        })
      ).toThrow(/too large/);
      expect(() =>
        createScenegraphAssetFromGeometry(device, root, {...options, getMaterial: () => undefined})
      ).toThrow(/desk\/left\/leg/);
      root.setMatrix(new Matrix4().scale([-1, 1, 1]));
      expect(() => createScenegraphAssetFromGeometry(device, root, options)).toThrow(/transform/);
      root.setMatrix(new Matrix4());
      root.add(new GroupNode({id: 'left'}));
      expect(() => createScenegraphAssetFromGeometry(device, root, options)).toThrow(/Duplicate/);
    } finally {
      root.destroy();
    }
    expect(getResourceCounts()).toEqual(start);
  });
});

test('merging unindexed triangles promotes large indices and retains the last range', async () => {
  const device = await getNullTestDevice();
  const start = getResourceCounts();
  const positions = new Float32Array(3 * 32769);
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 9) {
    positions.set([0, 0, 0, 1, 0, 0, 0, 1, 0], i);
    normals.set([0, 0, 1, 0, 0, 1, 0, 0, 1], i);
  }
  const geometry = new Geometry({
    topology: 'triangle-list',
    attributes: {POSITION: {size: 3, value: positions}, NORMAL: {size: 3, value: normals}}
  });
  const root = new GroupNode({
    id: 'assembly',
    children: ['a', 'b'].map(id => new GeometryNode({geometry, id}))
  });
  const asset = createScenegraphAssetFromGeometry(device, root, {
    ...options,
    strategy: 'merge-static'
  });
  try {
    expect(asset.groups[0].geometryBytes).toBe(65538 * (24 + 4));
    expect(asset.groups[0].getPartPath(0, 21845)).toEqual(['assembly', 'b']);
  } finally {
    root.destroy();
    asset.destroy();
  }
  expect(getResourceCounts()).toEqual(start);
});
