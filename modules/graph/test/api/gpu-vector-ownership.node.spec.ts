// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Resource} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {GPUData, GPUVector} from '@luma.gl/graph/api';
import {expect, it} from 'vitest';

class Scope extends Resource {}

it('resets an appendable vector without destroying its borrowed data', () => {
  using device = new NullDevice({});
  using scope = new Scope();
  const owned = new GPUData({
    buffer: device.createBuffer({byteLength: 4}),
    format: 'uint32',
    length: 1
  });
  const borrowed = new GPUData({
    owner: scope,
    buffer: device.createBuffer({byteLength: 4}),
    format: 'uint32',
    length: 1
  });
  using vector = new GPUVector({type: 'appendable', device, name: 'values', format: 'uint32'});

  vector.appendDataChunk(owned).appendDataChunk(borrowed);
  expect(owned.owner).toBe(vector);
  expect(borrowed.owner).toBe(scope);
  vector.resetLastBatch();

  expect(vector.data).toHaveLength(0);
  expect(vector.length).toBe(0);
  expect(vector.appendedByteLength).toBe(0);
  expect(owned.buffer.destroyed).toBe(true);
  expect(borrowed.buffer.destroyed).toBe(false);
});

it('moves owned chunks while preserving the borrowed owner and chunk order', () => {
  using device = new NullDevice({});
  using scope = new Scope();
  const owned = new GPUData({
    buffer: device.createBuffer({byteLength: 4}),
    format: 'uint32',
    length: 1
  });
  const borrowed = new GPUData({
    owner: scope,
    buffer: device.createBuffer({byteLength: 4}),
    format: 'uint32',
    length: 1
  });
  using source = new GPUVector({
    type: 'data',
    name: 'source',
    data: [owned, borrowed],
    ownsData: true
  });
  using target = new GPUVector({type: 'data', name: 'target', format: 'uint32', data: []});

  source.moveDataTo(target);
  expect(source.length).toBe(0);
  expect(source.data).toHaveLength(0);
  expect(target.data).toEqual([owned, borrowed]);
  expect(target.length).toBe(2);
  expect(owned.owner).toBe(target);
  expect(borrowed.owner).toBe(scope);
  source.destroy();
  expect(owned.buffer.destroyed).toBe(false);
  target.destroy();
  expect(target.data).toEqual([owned, borrowed]);
  expect(owned.buffer.destroyed).toBe(true);
  expect(borrowed.buffer.destroyed).toBe(false);
});
