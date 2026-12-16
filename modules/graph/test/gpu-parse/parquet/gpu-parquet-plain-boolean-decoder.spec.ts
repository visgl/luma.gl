import {expect, it} from 'vitest';
// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {parquetCase} from '../../api/graph/gpu-module-interop-cases';
import {captureGraphWork} from '../../api/graph/graph-performance';
import {GPUCompaction} from '@luma.gl/graph/gpu-primitives';
import {Buffer} from '@luma.gl/core/api';
import {
  gpuDecodeParquetPlainBoolean,
  GPUParquetPlainBooleanDecoder,
  type GPUDecodeParquetPlainBooleanResult
} from '@luma.gl/graph/gpu-parse';
import {
  column,
  GPUDataFrame,
  literal,
  type GPUDataFrameQueryContribution,
  type GPUDataFrameQueryParameters
} from '@luma.gl/graph/gpu-dataframe';
import {GPUCommandGraph} from '../../../src/api/graph/commands/gpu-command-graph';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';

it('GPUParquetPlainBooleanDecoder expands booleans across word boundaries', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }
  const expected = Array.from({length: 40}, (_, valueIndex) =>
    valueIndex % 3 === 0 || valueIndex === 31 || valueIndex === 32 ? 1 : 0
  );
  const packed = new Uint32Array(2);
  for (let valueIndex = 0; valueIndex < expected.length; valueIndex++) {
    packed[Math.floor(valueIndex / 32)] |= expected[valueIndex] << (valueIndex % 32);
  }
  const inputBuffer = device.createBuffer({data: packed, usage: Buffer.STORAGE | Buffer.COPY_DST});
  const outputBuffer = device.createBuffer({
    byteLength: expected.length * Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const graph = new GPUCommandGraph(device);
  const inputHandle = graph.importBuffer(
    {id: 'input', byteLength: inputBuffer.byteLength, usage: inputBuffer.usage},
    inputBuffer
  );
  const outputHandle = graph.importBuffer(
    {id: 'output', byteLength: outputBuffer.byteLength, usage: outputBuffer.usage},
    outputBuffer
  );
  new GPUParquetPlainBooleanDecoder({
    input: graph.createDataView(inputHandle, {format: 'uint32', length: 2}),
    output: graph.createDataView(outputHandle, {format: 'uint32', length: expected.length}),
    valueCount: expected.length
  }).addToGraph(graph);
  const compiled = graph.compile();
  try {
    const commandEncoder = device.createCommandEncoder({id: 'gpu-parquet-plain-boolean-test'});
    compiled.encode(commandEncoder, {parameters: undefined});
    device.submit(commandEncoder.finish());
    const result = await outputBuffer.readAsync();
    expect(Array.from(new Uint32Array(result.buffer, result.byteOffset, expected.length))).toEqual(
      expected
    );
  } finally {
    compiled.destroy();
    inputBuffer.destroy();
    outputBuffer.destroy();
  }
});

/** Borrow one packed column from the surrounding query graph. */
function importWords(
  graph: GPUCommandGraph<GPUDataFrameQueryParameters>,
  id: string,
  buffer: Buffer
) {
  const handle = graph.importBuffer(
    {id, byteLength: buffer.byteLength, usage: buffer.usage},
    buffer
  );
  return graph.createDataView(handle, {format: 'uint32', length: buffer.byteLength / 4});
}

it(parquetCase + ' preserves batches in the same submission', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();

  const graph = new GPUCommandGraph<GPUDataFrameQueryParameters>(device);
  const input = device.createBuffer({
    data: new Uint32Array([0b101, 0b10]),
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  const sourceIds = Uint32Array.of(80, 3, 80, 6, 42);
  const identifiers = device.createBuffer({data: sourceIds, usage: Buffer.STORAGE});
  const selected = device.createBuffer({
    byteLength: sourceIds.byteLength,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const count = device.createBuffer({byteLength: 4, usage: Buffer.STORAGE | Buffer.COPY_SRC});
  const readback = device.createBuffer({
    byteLength: 5 * Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    const packed = graph.importBuffer(
      {id: 'packed-pages', byteLength: input.byteLength, usage: input.usage},
      input
    );
    const shortPage = graph.createDataView(packed, {format: 'uint32', length: 1});
    const copyOnly = graph.createDataView(
      graph.createTransientBuffer({id: 'copy-only', byteLength: 4, usage: Buffer.COPY_DST}),
      {format: 'uint32', length: 1}
    );
    const rejected = await captureGraphWork(device, () => {
      expect(() =>
        graph.add(gpuDecodeParquetPlainBoolean, {
          id: 'parquet',
          column: 'visible',
          pages: [
            {input: shortPage, valueCount: 3},
            {input: shortPage, valueCount: 33}
          ]
        })
      ).toThrow(/parquet-page-1 input is shorter/);
      expect(() =>
        graph.add(gpuDecodeParquetPlainBoolean, {
          id: 'parquet',
          column: 'visible',
          pages: [
            {input: shortPage, valueCount: 3},
            {input: copyOnly, valueCount: 2}
          ]
        })
      ).toThrow(/parquet-page-1.*STORAGE/);
    });
    expect(rejected.counts).toMatchObject({bufferAllocations: 0, submissions: 0});
    const sourceInfo = {sourceBatchIndex: 8, sourceRowIndexOffset: 20, sourceRowCount: 2};
    graph.add(gpuDecodeParquetPlainBoolean, {
      id: 'parquet',
      column: 'visible',
      pages: [
        {input: graph.createDataView(packed, {format: 'uint32', length: 1}), valueCount: 3},
        {
          input: graph.createDataView(packed, {format: 'uint32', length: 1, byteOffset: 4}),
          valueCount: 2,
          sourceInfo
        }
      ]
    });
    const {table} = graph.getContribution<GPUDecodeParquetPlainBooleanResult<'visible'>>('parquet');
    const frame = new GPUDataFrame({table});
    try {
      graph.add(frame.query().filter(column('visible').greaterThan(literal(0))), {id: 'filtered'});
    } finally {
      frame.destroy();
    }

    expect(table.batches.map(batch => batch.numRows)).toEqual([3, 2]);
    expect(table.batches[1].sourceInfo).toEqual(sourceInfo);
    const decodedBuffers = table.batches.map(batch => batch.gpuData['visible'].buffer as Buffer);
    const {selectionMask} = graph.getContribution<GPUDataFrameQueryContribution>('filtered');
    expect(selectionMask.data.map(view => view.length)).toEqual([3, 2]);
    // Align the two mask chunks to one borrowed ID column without packing them on the host.
    graph.add(
      new GPUCompaction({
        input: importWords(graph, 'ids', identifiers),
        flags: selectionMask,
        output: importWords(graph, 'selected', selected),
        count: importWords(graph, 'count', count)
      })
    );
    const destination = graph.importBuffer(
      {id: 'selection-readback', byteLength: readback.byteLength, usage: readback.usage},
      readback
    );
    graph.addCopyPass({
      id: 'copy-selection',
      resources: [
        ...selectionMask.data.map(view => ({buffer: view, usage: 'copy-source' as const})),
        {buffer: destination, usage: 'copy-destination'}
      ],
      compile: () => ({
        encode: ({commandEncoder, getBuffer}) => {
          let destinationOffset = 0;
          for (const view of selectionMask.data) {
            const size = view.length * Uint32Array.BYTES_PER_ELEMENT;
            commandEncoder.copyBufferToBuffer({
              sourceBuffer: getBuffer(view),
              sourceOffset: view.byteOffset,
              destinationBuffer: getBuffer(destination),
              destinationOffset,
              size
            });
            destinationOffset += size;
          }
        }
      })
    });

    const compiled = graph.compile();
    try {
      for (const words of [
        [5, 2],
        [2, 1],
        [0, 0],
        [5, 2]
      ]) {
        input.write(Uint32Array.from(words));
        const {counts} = await captureGraphWork(device, () => {
          const encoder = device.createCommandEncoder();
          try {
            compiled.encode(encoder, {parameters: {}});
            device.submit(encoder.finish());
          } finally {
            encoder.destroy();
          }
        });
        // Include the two mask copies for validation in the encoder totals.
        expect(counts).toMatchObject({
          submissions: 1,
          commandCompilations: 0,
          bufferAllocations: 0,
          copyCommands: 3,
          deviceCopyBytes: 28
        });
        const bytes = await readback.readAsync();
        const expected = words.flatMap((word, index) =>
          Array.from({length: index === 0 ? 3 : 2}, (_, bit) => (word >>> bit) & 1)
        );
        expect(Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, 5))).toEqual(expected);
        const expectedIds = Array.from(sourceIds).filter((_, index) => expected[index]);
        const countBytes = await count.readAsync();
        const length = new Uint32Array(countBytes.buffer, countBytes.byteOffset, 1)[0];
        expect(length).toBe(expectedIds.length);
        const selectedBytes = await selected.readAsync();
        expect(
          Array.from(new Uint32Array(selectedBytes.buffer, selectedBytes.byteOffset, length))
        ).toEqual(expectedIds);
      }
    } finally {
      compiled.destroy();
    }
    expect(decodedBuffers.every(buffer => buffer.destroyed)).toBe(true);
    expect(input.destroyed).toBe(false);
  } finally {
    graph.destroy();
    identifiers.destroy();
    count.destroy();
    selected.destroy();
    readback.destroy();
    input.destroy();
  }
});
