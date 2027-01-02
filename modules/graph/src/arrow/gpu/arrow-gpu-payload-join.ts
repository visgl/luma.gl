// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core';
import {takeArrowTableRows} from '@math.gl/core/arrow';
import type {Table} from 'apache-arrow';
import {
  assertArrowGPUExternalSize,
  joinArrowTablesWithGPU,
  partitionArrowJoinRows,
  type ArrowGPUExternalJoinOptions,
  type ArrowGPUExternalJoinPairs
} from './arrow-gpu-external';
import {
  readPayloadPage,
  storePayloadPage,
  type StoredPage,
  releaseArrowGPUPayloadPages,
  type ArrowGPUPayloadPage,
  type ArrowGPUPayloadSpill
} from './arrow-gpu-payload-sort';

/** Host Arrow page and GPU tile limits for a spill-backed input join. */
export type ArrowGPUPayloadJoinOptions = ArrowGPUExternalJoinOptions & {
  /** Maximum rows in one stored input page. */
  pageRows: number;
  /** Storage for the partitioned input payload pages. */
  payloadSpill: ArrowGPUPayloadSpill;
};

/** Pair IDs are local to the accompanying Arrow payload pages. */
export type ArrowGPUPayloadJoinBatch = {
  /** Payload page containing the left rows. */
  left: Table;
  /** Payload page containing the matched right rows, when emitted. */
  right?: Table;
  /** Local row IDs. Negative right IDs denote missing or unprojected right rows. */
  pairs: ArrowGPUExternalJoinPairs;
};

/** Partition one stream, retaining only handles and row counts between batches. */
async function partitionPayloads(
  input: AsyncIterable<Table> | Iterable<Table>,
  columns: readonly string[],
  options: ArrowGPUPayloadJoinOptions,
  live: Set<ArrowGPUPayloadPage>
): Promise<StoredPage[][]> {
  /** Use the same partition domain for both sources. */
  const {partitions = 16, pageRows, payloadSpill, signal} = options;
  signal?.throwIfAborted();
  /** Page handles in insertion order within each partition. */
  const output: StoredPage[][] = Array.from({length: partitions}, () => []);
  for await (const table of input) {
    signal?.throwIfAborted();
    for (let first = 0; first < table.numRows; first += pageRows) {
      signal?.throwIfAborted();
      /** Bounded input before hashing or spill allocation. */
      const page = table.slice(first, first + pageRows);
      /** Partition-local list of row identities within this page. */
      const buckets = partitionArrowJoinRows(page, columns, partitions, signal);
      for (const [index, rows] of buckets.entries()) {
        if (!rows.length) continue;
        signal?.throwIfAborted();
        /** Committed payload page for this nonempty bucket. */
        const stored = await storePayloadPage(
          takeArrowTableRows(page, Int32Array.from(rows)),
          payloadSpill,
          live,
          signal
        );
        output[index].push(stored);
      }
    }
  }
  return output;
}

/**
 * Hashes two incremental Arrow sources into spill-backed payload partitions, then joins
 * one pair of pages at a time. Outer matches are finalized only after the right partition
 * has been scanned. The join keeps at most one page and match bitset per active left page.
 */
export async function* joinArrowBatchesWithGPU(
  device: Device,
  left: AsyncIterable<Table> | Iterable<Table>,
  right: AsyncIterable<Table> | Iterable<Table>,
  options: ArrowGPUPayloadJoinOptions
): AsyncGenerator<ArrowGPUPayloadJoinBatch> {
  /** Input partition and publication limits for one execution. */
  const {keys, pageRows, partitions = 16, type = 'inner', signal} = options;
  assertArrowGPUExternalSize(partitions, 'partitions');
  assertArrowGPUExternalSize(pageRows, 'pageRows');
  assertArrowGPUExternalSize(options.tileRows, 'tileRows');
  assertArrowGPUExternalSize(options.pairCapacity, 'pairCapacity');
  if (!keys.length || keys.length > 4)
    throw new Error('External GPU join requires one to four key components');

  /** Owned spill handles not yet retired. */
  const live = new Set<ArrowGPUPayloadPage>();
  try {
    /** Partitioned left pages after the first stream is exhausted. */
    const leftPartitions = await partitionPayloads(
      left,
      keys.map(key => key.left),
      options,
      live
    );
    /** Right pages hashed into the same partition domain. */
    const rightPartitions = await partitionPayloads(
      right,
      keys.map(key => key.right),
      options,
      live
    );
    for (const [index, leftPages] of leftPartitions.entries()) {
      /** All candidate pages for the current left partition. */
      const rightPages = rightPartitions[index];
      for (const leftPage of leftPages) {
        /** One left payload page retained while probing the right partition. */
        const leftTable = await readPayloadPage(leftPage, signal);
        /** Tracks outer or existence results across all right pages. */
        const matched = type !== 'inner' ? new Uint8Array(leftTable.numRows) : undefined;
        /** Number of distinct matched left rows for early existence termination. */
        let matchedCount = 0;
        for (const rightPage of rightPages) {
          /** Only one right payload page is loaded for the current probe. */
          const rightTable = await readPayloadPage(rightPage, signal);
          for await (const pairs of joinArrowTablesWithGPU(device, leftTable, rightTable, {
            ...options,
            partitions: 1,
            type: 'inner'
          })) {
            if (matched) {
              for (const row of pairs.left) {
                if (matched[row]) continue;
                matched[row] = 1;
                matchedCount++;
              }
            }
            if (type === 'inner' || type === 'left')
              yield {left: leftTable, right: rightTable, pairs};
          }
          if ((type === 'semi' || type === 'anti') && matchedCount === leftTable.numRows) break;
        }
        if (matched) {
          // Match state spans all right pages. Bound these output pairs independently as well.
          for (let first = 0; first < matched.length; first += options.pairCapacity) {
            signal?.throwIfAborted();
            /** Left-local row IDs to publish for this bounded chunk. */
            const rows: number[] = [];
            /** Stops each unmatched or existence chunk at the pair cap. */
            const end = Math.min(first + options.pairCapacity, matched.length);
            for (let row = first; row < end; row++) {
              if (Boolean(matched[row]) === (type === 'semi')) rows.push(row);
            }
            if (rows.length)
              yield {
                left: leftTable,
                pairs: {left: Int32Array.from(rows), right: new Int32Array(rows.length).fill(-1)}
              };
          }
        }
        await releaseArrowGPUPayloadPages([leftPage.handle], live);
      }
      for (const rightPage of rightPages)
        await releaseArrowGPUPayloadPages([rightPage.handle], live);
    }
  } finally {
    await releaseArrowGPUPayloadPages(live, live);
  }
}
