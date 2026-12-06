// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Resource} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {DynamicBuffer, GPUData} from '@luma.gl/graph/api';
import {expect, it} from 'vitest';

class Scope extends Resource {}

it('owns a buffer once across offset ranges and allows an explicit transfer', () => {
  using device = new NullDevice({});
  using scope = new Scope();
  const buffer = device.createBuffer({byteLength: 16});
  const first = new GPUData({owner: scope, buffer, format: 'uint32', length: 2});
  using second = new GPUData({buffer, format: 'uint32', length: 2, byteOffset: 8});
  using view = new GPUData({
    bufferOwnership: 'borrow',
    buffer,
    format: 'uint32',
    length: 1,
    byteOffset: 4
  });

  expect(first.owner).toBe(scope);
  expect(buffer.owner).toBe(first);
  view.destroy();
  expect(buffer.destroyed).toBe(false);

  second.takeOwnershipOf(buffer);
  scope.destroy();
  expect(first.destroyed).toBe(true);
  expect(buffer.owner).toBe(second);
  expect(buffer.destroyed).toBe(false);
  second.destroy();
  expect(buffer.destroyed).toBe(true);
});

it('borrows caller-managed buffers and preserves adoptability for explicit views', () => {
  using device = new NullDevice({});
  using callerManaged = device.createBuffer({byteLength: 4}).transferOwnershipTo(null);
  using adoptable = device.createBuffer({byteLength: 4});
  using callerManagedChunk = new GPUData({buffer: callerManaged, format: 'uint32', length: 1});
  using view = new GPUData({
    bufferOwnership: 'borrow',
    buffer: adoptable,
    format: 'uint32',
    length: 1
  });
  expect(callerManaged.owner).toBe(null);
  expect(adoptable.owner).toBeUndefined();
  callerManagedChunk.destroy();
  view.destroy();
  expect(callerManaged.destroyed).toBe(false);
  expect(adoptable.destroyed).toBe(false);
});

it('owns the dynamic wrapper and releases its current allocation', () => {
  using device = new NullDevice({});
  const buffer = new DynamicBuffer(device, {byteLength: 4});
  using chunk = new GPUData({buffer, format: 'uint32', length: 1});
  const original = buffer.buffer;
  buffer.resize({byteLength: 16});
  const replacement = buffer.buffer;
  expect(buffer.owner).toBe(chunk);
  expect(original.destroyed).toBe(true);
  expect(replacement.destroyed).toBe(false);
  chunk.destroy();
  expect(buffer.destroyed).toBe(true);
  expect(replacement.destroyed).toBe(true);
});
