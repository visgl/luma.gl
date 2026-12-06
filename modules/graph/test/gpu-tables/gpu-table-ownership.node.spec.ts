// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Resource} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {GPUData, GPURecordBatch, GPUTable} from '@luma.gl/graph/api';
import {expect, it} from 'vitest';

/** Creates three batch views backed by a single allocation under the supplied owner. */
function makeSharedBatches(storageOwner: Resource) {
  const device = new NullDevice({});
  const buffer = storageOwner.takeOwnershipOf(
    device.createBuffer({
      data: new Uint32Array([10, 20, 30, 40]),
      usage: Buffer.COPY_SRC | Buffer.COPY_DST
    })
  );
  const batches = [1, 1, 2].map(
    (length, batchIndex) =>
      new GPURecordBatch({
        gpuData: {
          values: new GPUData({
            buffer,
            bufferOwnership: 'borrow',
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
