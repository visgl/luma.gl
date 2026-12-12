// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Resource} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {DynamicBuffer, GPUData, GPURecordBatch, GPUTable} from '@luma.gl/graph/api';
import {expect, it, vi} from 'vitest';

/** Creates three batch views backed by a single allocation under the supplied owner. */
function makeSharedBatches(storageOwner?: Resource, useDynamicBuffer = false) {
  const device = new NullDevice({});
  const buffer = device.createBuffer({
    data: new Uint32Array([10, 20, 30, 40]),
    usage: Buffer.COPY_SRC | Buffer.COPY_DST
  });
  const owningBuffer = useDynamicBuffer ? new DynamicBuffer(device, {buffer}) : buffer;
  if (storageOwner) storageOwner.takeOwnershipOf(owningBuffer);
  const batches = [1, 1, 2].map(
    (length, batchIndex) =>
      new GPURecordBatch({
        gpuData: {
          values: new GPUData({
            buffer: batchIndex === 0 ? owningBuffer : buffer,
            bufferOwnership: batchIndex === 0 ? 'adopt' : 'borrow',
            byteOffset: batchIndex * Uint32Array.BYTES_PER_ELEMENT,
            length,
            format: 'uint32'
          })
        }
      })
  );
  return {buffer, batches};
}

it.each([
  true,
  false
])('detaches batches sharing a buffer (destroy table first: %s)', async destroyTableFirst => {
  using storageOwner = new (class extends Resource {})();
  const {buffer, batches} = makeSharedBatches(storageOwner);
  using table = new GPUTable({batches});
  const [detachedBatch] = table.detachBatches({first: 0, last: 1});
  using detachedTable = new GPUTable({batches: [detachedBatch]});

  const [retired, surviving] = destroyTableFirst ? [table, detachedTable] : [detachedTable, table];
  retired.destroy();
  const survivingChunk = surviving.batches[0].gpuData.values;
  expect(buffer.owner).toBe(storageOwner);
  expect(buffer.destroyed).toBe(false);
  expect(Array.from(new Uint32Array((await buffer.readAsync()).buffer))).toEqual([10, 20, 30, 40]);
  expect(survivingChunk.destroyed).toBe(false);
  surviving.destroy();
  expect(buffer.destroyed).toBe(false);
  storageOwner.destroy();
  expect(buffer.destroyed).toBe(true);
});

it('packs shared slices and leaves the unpacked slice live', async () => {
  using storageOwner = new (class extends Resource {})();
  const {buffer, batches} = makeSharedBatches(storageOwner);
  using table = new GPUTable({batches});
  const unpackedBatch = batches[2];
  table.packBatches({minBatchSize: 2});

  expect(table.batches.map(batch => batch.numRows)).toEqual([2, 2]);
  expect(table.batches[1]).toBe(unpackedBatch);
  expect(batches[0].destroyed).toBe(true);
  expect(batches[1].destroyed).toBe(true);
  expect(buffer.destroyed).toBe(false);

  const packed = table.batches[0].gpuData.values.buffer;
  expect(Array.from(new Uint32Array((await packed.readAsync()).buffer))).toEqual([10, 20]);
  expect(Array.from(new Uint32Array((await buffer.readAsync(8, 8)).buffer))).toEqual([30, 40]);
  table.destroy();
  expect(packed.destroyed).toBe(true);
  expect(buffer.destroyed).toBe(false);
});

it('borrows an already-owned batch without editing or destroying it', () => {
  using storageOwner = new (class extends Resource {})();
  const {batches} = makeSharedBatches(storageOwner);
  using ownerTable = new GPUTable({batches});
  const firstBatch = batches[0];
  using borrowingTable = new GPUTable({batches: [firstBatch]});

  expect(() => borrowingTable.select()).toThrow();
  expect(() => borrowingTable.detachVector('values')).toThrow();
  borrowingTable.destroy();
  expect(firstBatch.owner).toBe(ownerTable);
  expect(firstBatch.gpuData.values.destroyed).toBe(false);
  expect(ownerTable.numRows).toBe(4);
});

it.each([
  {first: 0, last: 1},
  {first: 1},
  {}
])('moves a chunk-owned buffer out of independently detached batches (%j)', async range => {
  using storageOwner = new (class extends Resource {})();
  const {buffer, batches} = makeSharedBatches();
  using table = new GPUTable({batches});
  const initialOwner = batches[0].gpuData.values;

  expect(() => table.detachBatches(range)).toThrow();
  expect(() => table.detachBatches({...range, storageOwner: table})).toThrow();
  expect(table.batches).toEqual(batches);
  expect(buffer.owner).toBe(initialOwner);

  const detached = table.detachBatches({...range, storageOwner});
  const surviving = batches[2].gpuData.values;
  initialOwner.destroy();
  expect(buffer.owner).toBe(storageOwner);
  expect(buffer.destroyed).toBe(false);
  expect(
    Array.from(new Uint32Array((await surviving.buffer.readAsync(surviving.byteOffset, 8)).buffer))
  ).toEqual([30, 40]);

  table.destroy();
  for (const batch of detached) batch.destroy();
  expect(buffer.destroyed).toBe(false);
  storageOwner.destroy();
  expect(buffer.destroyed).toBe(true);
});

it('moves ownership before packing destroys the chunk that owns an unpacked slice', async () => {
  using storageOwner = new (class extends Resource {})();
  const {buffer, batches} = makeSharedBatches();
  using table = new GPUTable({batches});
  const initialOwner = batches[0].gpuData.values;

  expect(() => table.packBatches({minBatchSize: 2})).toThrow();
  expect(table.batches).toEqual(batches);
  expect(buffer.owner).toBe(initialOwner);
  table.packBatches({minBatchSize: 2, storageOwner});

  expect(initialOwner.destroyed).toBe(true);
  expect(buffer.owner).toBe(storageOwner);
  expect(buffer.destroyed).toBe(false);
  expect(Array.from(new Uint32Array((await buffer.readAsync(8, 8)).buffer))).toEqual([30, 40]);
  expect(
    Array.from(new Uint32Array((await table.batches[0].gpuData.values.buffer.readAsync()).buffer))
  ).toEqual([10, 20]);
});

it('packs a complete shared allocation without a separate owner', () => {
  const {buffer, batches} = makeSharedBatches();
  using table = new GPUTable({batches});
  table.packBatches();
  expect(table.batches.map(batch => batch.numRows)).toEqual([4]);
  expect(buffer.destroyed).toBe(true);
});

it.each([
  'detach',
  'pack'
] as const)('%s transfers an owning DynamicBuffer when another batch borrows its raw backing buffer', async operation => {
  using storageOwner = new (class extends Resource {})();
  const {buffer, batches} = makeSharedBatches(undefined, true);
  using table = new GPUTable({batches});
  const dynamicBuffer = batches[0].gpuData.values.buffer;
  expect(dynamicBuffer).toBeInstanceOf(DynamicBuffer);

  if (operation === 'detach') {
    expect(() => table.detachBatches({last: 1})).toThrow();
    const [ownedBatch] = table.detachBatches({last: 1, storageOwner});
    ownedBatch.destroy();
  } else {
    expect(() => table.packBatches({minBatchSize: 2})).toThrow();
    table.packBatches({minBatchSize: 2, storageOwner});
  }

  expect(dynamicBuffer.owner).toBe(storageOwner);
  expect(buffer.owner).toBe(dynamicBuffer);
  expect(Array.from(new Uint32Array((await buffer.readAsync(8, 8)).buffer))).toEqual([30, 40]);
  table.destroy();
  expect(buffer.destroyed).toBe(false);
  storageOwner.destroy();
  expect(buffer.destroyed).toBe(true);
});

it('leaves batch ownership alone when no shared buffer touches the detached range', () => {
  const {buffer, batches} = makeSharedBatches();
  const isolatedBuffer = buffer.device.createBuffer({
    data: new Uint32Array([50]),
    usage: Buffer.COPY_SRC | Buffer.COPY_DST
  });
  const isolatedChunk = new GPUData({buffer: isolatedBuffer, format: 'uint32', length: 1});
  using isolatedBatch = new GPURecordBatch({gpuData: {values: isolatedChunk}});
  using table = new GPUTable({batches: [...batches, isolatedBatch]});

  expect(table.detachBatches({first: batches.length})).toEqual([isolatedBatch]);
  expect(buffer.owner).toBe(batches[0].gpuData.values);
  expect(isolatedBuffer.owner).toBe(isolatedChunk);
  isolatedBatch.destroy();
  expect(isolatedBuffer.destroyed).toBe(true);
  expect(buffer.destroyed).toBe(false);
});

it('preserves caller-managed backing storage across a split', () => {
  const {buffer, batches} = makeSharedBatches();
  using callerBuffer = buffer.transferOwnershipTo(null);
  using unusedStorageOwner = new (class extends Resource {})();
  using table = new GPUTable({batches});
  const [detached] = table.detachBatches({last: 1, storageOwner: unusedStorageOwner});

  detached.destroy();
  table.destroy();
  expect(callerBuffer.owner).toBe(null);
  expect(callerBuffer.destroyed).toBe(false);
  expect(unusedStorageOwner.ownedResources).toEqual([]);
});

it('rejects a storage owner in teardown before staging a packed batch', () => {
  const {buffer, batches} = makeSharedBatches();
  using table = new GPUTable({batches});
  const createBuffer = vi.spyOn(buffer.device, 'createBuffer');
  const originalOwner = buffer.owner;

  class DestroyingStorage extends Resource {
    /** Tries to pack while Resource regards this owner as unavailable. */
    protected override onBeforeDestroy(): void {
      expect(() => table.packBatches({minBatchSize: 2, storageOwner: this})).toThrow();
    }
  }

  new DestroyingStorage().destroy();
  expect(createBuffer).not.toHaveBeenCalled();
  expect(table.batches).toEqual(batches);
  expect(buffer.owner).toBe(originalOwner);
  expect(buffer.destroyed).toBe(false);
});

it('releases staged copies and restores ownership when a later pack group fails', () => {
  using storageOwner = new (class extends Resource {})();
  const {buffer, batches} = makeSharedBatches();
  const device = buffer.device;
  const middleBatches = [50, 60].map(
    value =>
      new GPURecordBatch({
        gpuData: {
          values: new GPUData({
            buffer: device.createBuffer({
              data: new Uint32Array([value]),
              usage: Buffer.COPY_SRC | Buffer.COPY_DST
            }),
            format: 'uint32',
            length: 1
          })
        }
      })
  );
  const originalBatches = [...batches.slice(0, 2), ...middleBatches, batches[2]];
  using table = new GPUTable({batches: originalBatches});
  const originalOwner = buffer.owner;
  const createCommandEncoder = device.createCommandEncoder.bind(device);
  const createBuffer = vi.spyOn(device, 'createBuffer');
  vi.spyOn(device, 'createCommandEncoder')
    .mockImplementationOnce(createCommandEncoder)
    .mockImplementationOnce(props => {
      const encoder = createCommandEncoder(props);
      vi.spyOn(encoder, 'copyBufferToBuffer').mockImplementationOnce(() => {
        throw new Error('copy failed in second pack group');
      });
      return encoder;
    });

  expect(() => table.packBatches({minBatchSize: 2, storageOwner})).toThrow(/copy failed/);
  expect(table.batches).toEqual(originalBatches);
  expect(buffer.owner).toBe(originalOwner);
  expect(storageOwner.ownedResources).toEqual([]);
  expect(originalBatches.every(batch => !batch.destroyed)).toBe(true);
  expect(createBuffer.mock.results.map(result => result.value.destroyed)).toEqual([true, true]);

  table.packBatches({minBatchSize: 2, storageOwner});
  expect(table.batches.map(batch => batch.numRows)).toEqual([2, 2, 2]);
  expect(buffer.owner).toBe(storageOwner);
});

function makeSharedColumns() {
  const device = new NullDevice({});
  const buffer = device.createBuffer({data: new Uint32Array([10, 20])});
  const owner = new GPUData({buffer, length: 1, format: 'uint32'});
  const borrower = new GPUData({buffer, byteOffset: 4, length: 1, format: 'uint32'});
  const batch = new GPURecordBatch({gpuData: {owner, borrower}});
  return {buffer, owner, borrower, table: new GPUTable({batches: [batch]})};
}

it('keeps a shared buffer live when selecting only its borrowing column', () => {
  const {buffer, owner, borrower, table} = makeSharedColumns();
  table.select('borrower');
  expect(owner.destroyed).toBe(true);
  expect(buffer.owner).toBe(borrower);
  expect(buffer.destroyed).toBe(false);
  table.destroy();
  expect(buffer.destroyed).toBe(true);
});

it.each(['owner', 'borrower'])('detaches a shared column safely: %s', columnName => {
  const {buffer, table} = makeSharedColumns();
  using storageOwner = new (class extends Resource {})();
  expect(() => table.detachVector(columnName)).toThrow();
  expect(table.numCols).toBe(2);
  using detached = table.detachVector(columnName, {storageOwner});
  detached.destroy();
  expect(buffer.owner).toBe(storageOwner);
  expect(buffer.destroyed).toBe(false);
  table.destroy();
  expect(buffer.destroyed).toBe(false);
  storageOwner.destroy();
  expect(buffer.destroyed).toBe(true);
});
