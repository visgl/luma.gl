// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer} from '@luma.gl/core/api';
import {getNullTestDevice, getResourceCounts} from '@luma.gl/core/test-utils';
import {Matrix4} from '@math.gl/core/matrix';
import {BoxGeometry} from '@math.gl/geometry/primitives';
import {Geometry} from '@luma.gl/engine/api';
import {createPBRMaterial, type PBRMaterial} from '@luma.gl/engine/materials';
import {
  Scenegraph,
  GroupNode,
  GeometryNode,
  createScenegraphAssetFromGeometry,
  type GeometryAssetOptions,
  type ScenegraphView
} from '@luma.gl/engine/scenegraph';
import {afterAll, beforeAll, describe, expect, test, vi} from 'vitest';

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
  getMaterial: () => ({material: paint})
};
/** Two caller-owned finishes. */
let paint: PBRMaterial;
let steel: PBRMaterial;
beforeAll(async () => {
  const device = await getNullTestDevice();
  paint = createPBRMaterial(device, {uniforms: {metallicRoughnessValues: [0, 0.8]}});
  steel = createPBRMaterial(device, {uniforms: {metallicRoughnessValues: [1, 0.2]}});
});
afterAll(() => {
  paint.destroy();
  steel.destroy();
});
/** Camera for draw submission. */
const view: ScenegraphView = {viewProjectionMatrix: new Matrix4(), cameraPosition: [0, 0, 4]};

/** Read the world X translation of each visible placement in a single-slot batch. */
async function readTranslations(buffer: Buffer, count: number): Promise<number[]> {
  const bytes = await buffer.readAsync();
  const records = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  return Array.from({length: count}, (_, index) => records[index * 16 + 12]);
}

describe('Geometry asset', () => {
  for (const strategy of ['instance', 'merge-static'] as const) {
    test(strategy + ' updates visible placements in draw order', async () => {
      const device = await getNullTestDevice();
      const start = getResourceCounts();
      const root = new GroupNode({
        id: 'platform',
        children: [new GeometryNode({id: 'deck', geometry: new Geometry(new BoxGeometry())})]
      });
      const asset = createScenegraphAssetFromGeometry(device, root, {...options, strategy});
      root.destroy();
      const graph = new Scenegraph();
      const pass = device.beginRenderPass({});
      const draw = vi.spyOn(pass, 'draw');
      const createBuffer = vi.spyOn(device, 'createBuffer');
      try {
        const first = graph.instantiate(asset);
        const second = graph.instantiate(asset);
        const allocation = createBuffer.mock.results.find(
          result =>
            result.type === 'return' && result.value.byteLength === asset.groups[0].instanceBytes
        );
        if (allocation?.type !== 'return') throw Error('Missing placement buffer');
        const buffer = allocation.value;
        first.setMatrix(new Matrix4().translate([1, 0, 0]));
        second.setMatrix(new Matrix4().translate([2, 0, 0]));
        expect(graph.draw(pass, view)).toBe(1);
        expect(await readTranslations(buffer, 2)).toEqual([1, 2]);

        second.matrix.translate([3, 0, 0]);
        expect(graph.draw(pass, view)).toBe(1);
        expect(await readTranslations(buffer, 2)).toEqual([1, 5]);
        const movedView = {...view, viewProjectionMatrix: new Matrix4().translate([-2, 0, 0])};
        expect(graph.draw(pass, movedView)).toBe(1);
        expect(await readTranslations(buffer, 2)).toEqual([1, 5]);
        first.display = false;
        expect(graph.draw(pass, view)).toBe(1);
        expect(await readTranslations(buffer, 1)).toEqual([5]);
        second.display = false;
        expect(graph.draw(pass, view)).toBe(0);

        first.display = true;
        second.display = true;
        graph.root.remove(first).add(first);
        graph.root.setMatrix(new Matrix4().translate([10, 0, 0]));
        expect(graph.draw(pass, view)).toBe(1);
        expect(await readTranslations(buffer, 2)).toEqual([15, 11]);
        second.destroy();
        expect(graph.draw(pass, view)).toBe(1);
        expect(await readTranslations(buffer, 1)).toEqual([11]);
        const replacement = graph.instantiate(asset);
        replacement.setMatrix(new Matrix4().translate([7, 0, 0]));
        expect(graph.draw(pass, view)).toBe(1);
        expect(await readTranslations(buffer, 2)).toEqual([11, 17]);
        expect(draw.mock.calls.map(([parameters]) => parameters.instanceCount)).toEqual([
          2, 2, 2, 1, 2, 1, 2
        ]);
        first.destroy();
        expect(buffer.destroyed).toBe(false);
        replacement.destroy();
        expect(buffer.destroyed).toBe(true);
        expect(graph.draw(pass, view)).toBe(0);
      } finally {
        draw.mockRestore();
        createBuffer.mockRestore();
        pass.end();
        graph.destroy();
        asset.destroy();
      }
      expect(getResourceCounts()).toEqual(start);
    });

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
        expect(group.instanceBytes).toBe(options.capacity * group.slots * 64);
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
      root.setMatrix(new Matrix4().scale([0, 1, 1]));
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

test('groups parts by material, sides and winding, and shares their mesh', async () => {
  const device = await getNullTestDevice();
  const geometry = new Geometry(new BoxGeometry());
  const part = (id: string, scale: [number, number, number]) =>
    new GeometryNode({id, geometry, scale});
  const root = new GroupNode({
    id: 'rig',
    children: [
      part('port', [-1, 1, 1]),
      part('starboard', [1, 1, 1]),
      part('port-steel', [1, -1, 1]),
      part('panel', [1, 1, 1]),
      // Two reflections cancel.
      part('turned', [-1, -1, 1])
    ]
  });
  const getMaterial: GeometryAssetOptions['getMaterial'] = node => ({
    material: node.id === 'port-steel' ? steel : paint,
    doubleSided: node.id === 'panel'
  });
  const instanced = createScenegraphAssetFromGeometry(device, root, {capacity: 1, getMaterial});
  const merged = createScenegraphAssetFromGeometry(device, root, {
    capacity: 1,
    getMaterial,
    strategy: 'merge-static'
  });
  root.destroy();
  const names = instanced.groups.map(group =>
    Array.from({length: group.slots}, (_, slot) => group.getPartPath(slot, 0)?.at(-1))
  );
  expect(names).toEqual([['port'], ['starboard', 'turned'], ['port-steel'], ['panel']]);
  expect(instanced.groups.map(group => group.geometryBytes > 0)).toEqual([
    true,
    false,
    false,
    false
  ]);
  expect(merged.groups.map(group => group.triangles)).toEqual([36, 12, 12]);
  instanced.destroy();
  merged.destroy();
});
