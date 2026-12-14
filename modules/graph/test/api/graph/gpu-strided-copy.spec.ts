// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUCommandGraph} from '@luma.gl/graph/api';
import {captureGraphWork} from './graph-performance';

for (const [sourceWords, destinationWords, storage] of [
  [3, 4, true],
  [4, 3, true],
  [5, 6, true],
  [3, 3, true],
  [3, 4, false]
] as const) {
  test(
    'row copy with strides ' + sourceWords + '/' + destinationWords + ' and storage ' + storage,
    async ({skip}) => {
      const device = await getWebGPUTestDevice();
      if (!device) return skip();
      const length = 257;
      const sourceOffset = 67;
      const destinationOffset = 131;
      const data = Uint32Array.from(
        {length: sourceOffset + length * sourceWords},
        (_, index) => 0x7f800000 + index
      );
      const sentinel = new Uint32Array(destinationOffset + length * destinationWords).fill(
        0xdeadbeef
      );
      const expected = sentinel.slice();
      for (let row = 0; row < length; row++) {
        const start = sourceOffset + row * sourceWords;
        expected.set(data.subarray(start, start + 3), destinationOffset + row * destinationWords);
      }
      const graph = new GPUCommandGraph(device);
      const usage = Buffer.COPY_SRC | Buffer.COPY_DST | (storage ? Buffer.STORAGE : 0);
      const input = device.createBuffer({data, usage});
      const output = device.createBuffer({data: sentinel, usage});
      try {
        const source = graph.createDataView(
          graph.importBuffer({id: 'input', byteLength: data.byteLength, usage}, input),
          {format: 'float32x3', length, byteOffset: sourceOffset * 4, byteStride: sourceWords * 4}
        );
        const destination = graph.createDataView(
          graph.importBuffer({id: 'output', byteLength: sentinel.byteLength, usage}, output),
          {
            format: 'float32x3',
            length,
            byteOffset: destinationOffset * 4,
            byteStride: destinationWords * 4
          }
        );
        graph.add({id: 'rows', command: 'copyRows', source, destination});
        const compiled = graph.compile();
        try {
          const compute = storage && (sourceWords !== 3 || destinationWords !== 3);
          const copies = compute ? 0 : storage ? 1 : length;
          expect(compiled.preflight.nodes[0]).toMatchObject({
            type: compute ? 'compute' : 'copy',
            commandCount: compute ? 1 : copies,
            readByteLength: length * 12,
            writeByteLength: length * 12
          });
          const {counts} = await captureGraphWork(device, () => {
            const encoder = device.createCommandEncoder();
            try {
              compiled.encode(encoder, {parameters: undefined});
              device.submit(encoder.finish());
            } finally {
              encoder.destroy();
            }
          });
          expect(counts).toMatchObject({dispatches: Number(compute), copyCommands: copies});
          const bytes = await output.readAsync();
          expect(new Uint32Array(bytes.buffer, bytes.byteOffset, expected.length)).toEqual(
            expected
          );
        } finally {
          compiled.destroy();
        }
      } finally {
        graph.destroy();
        input.destroy();
        output.destroy();
      }
    }
  );
}

test('one million float32x3 rows use one scatter dispatch with intact padding', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const length = 1_000_000;
  const graph = new GPUCommandGraph(device);
  const usage = Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST;
  const input = device.createBuffer({data: new Float32Array(length * 3).fill(7), usage});
  const output = device.createBuffer({data: new Float32Array(length * 4).fill(-1), usage});
  try {
    const source = graph.createDataView(
      graph.importBuffer({id: 'input', byteLength: input.byteLength, usage}, input),
      {format: 'float32x3', length}
    );
    const destination = graph.createDataView(
      graph.importBuffer({id: 'output', byteLength: output.byteLength, usage}, output),
      {format: 'float32x3', length, byteStride: 16}
    );
    graph.add({id: 'scatter', command: 'copyRows', source, destination});
    const compiled = graph.compile();
    try {
      expect(compiled.preflight.nodes[0]).toMatchObject({type: 'compute', commandCount: 1});
      const {counts} = await captureGraphWork(device, () => {
        const encoder = device.createCommandEncoder();
        try {
          compiled.encode(encoder, {parameters: undefined});
          device.submit(encoder.finish());
        } finally {
          encoder.destroy();
        }
      });
      expect(counts).toMatchObject({dispatches: 1, copyCommands: 0});
      for (const row of [0, length / 2, length - 1]) {
        const bytes = await output.readAsync(row * 16, 16);
        expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 4))).toEqual([
          7, 7, 7, -1
        ]);
      }
    } finally {
      compiled.destroy();
    }
  } finally {
    graph.destroy();
    input.destroy();
    output.destroy();
  }
});
