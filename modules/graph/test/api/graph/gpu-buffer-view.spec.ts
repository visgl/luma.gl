// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUCommandGraph} from '@luma.gl/graph/api';
import {createPackedGather} from './packed-gather';

// One packed table with a row count, unsigned gather indices and float values.
for (const useBufferView of [false, true]) {
  it(`gathers packed columns using ${useBufferView ? 'buffer_view' : 'word loads'}`, async ({
    skip
  }) => {
    const device = await getWebGPUTestDevice();
    if (!device) skip('WebGPU unavailable');
    if (useBufferView && !device.wgslLanguageFeatures.has('buffer_view')) skip('No buffer_view');
    const words = new Uint32Array([3, 2, 0, 1, 0, 0, 0]);
    new Float32Array(words.buffer, 16).set([-2.5, 7, 0.125]);
    const input = device.createBuffer({data: words, usage: Buffer.STORAGE});
    const output = device.createBuffer({byteLength: 12, usage: Buffer.STORAGE | Buffer.COPY_SRC});
    try {
      const graph = new GPUCommandGraph(device);
      const sourceTable = graph.importBuffer(
        {id: 'table', byteLength: input.byteLength, usage: Buffer.STORAGE},
        input
      );
      const result = graph.importBuffer(
        {id: 'result', byteLength: output.byteLength, usage: Buffer.STORAGE | Buffer.COPY_SRC},
        output
      );
      graph.addComputePass({
        id: 'gather',
        resources: [
          {buffer: sourceTable, usage: 'storage-read'},
          {buffer: result, usage: 'storage-write'}
        ],
        compile: () => {
          const gather = createPackedGather(device, {capacity: 3, preferTypedReads: useBufferView});
          return {
            encode: ({computePass, getBuffer}) =>
              gather.dispatch(computePass, getBuffer(sourceTable), getBuffer(result)),
            destroy: gather.destroy
          };
        }
      });
      const compiled = graph.compile();
      try {
        const encoder = device.createCommandEncoder();
        compiled.encode(encoder, {parameters: undefined});
        device.submit(encoder.finish());
        const bytes = await output.readAsync();
        expect([...new Float32Array(bytes.buffer, bytes.byteOffset, 3)]).toEqual([0.125, -2.5, 7]);
      } finally {
        compiled.destroy();
      }
    } finally {
      input.destroy();
      output.destroy();
    }
  });
}

/** Reuse both shaders across changing counts and deliberately malformed GPU data. */
it('packed gather validates ranges and reads a padded table at an aligned offset', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) skip('WebGPU unavailable');
  const capacity = 257;
  const headerWords = 3;
  const byteOffset = device.limits.minStorageBufferOffsetAlignment;
  const words = new Uint32Array(headerWords + 2 * capacity);
  using packed = device.createBuffer({
    byteLength: byteOffset + words.byteLength,
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  using output = device.createBuffer({
    byteLength: 4 * capacity,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  for (const preferTypedReads of [false, true]) {
    const gather = createPackedGather(device, {capacity, headerWords, preferTypedReads});
    try {
      expect(gather.typed).toBe(preferTypedReads && device.wgslLanguageFeatures.has('buffer_view'));
      for (const count of [capacity, 0xffffffff, 1, 0]) {
        words.fill(0xffffffff);
        words[0] = count;
        const expected = new Float32Array(capacity);
        if (count <= capacity) {
          const values = new Float32Array(words.buffer, 4 * (headerWords + count), count);
          for (let row = 0; row < count; row++) values[row] = row - 110.5;
          for (let row = 0; row < count; row++) {
            const index = row === 3 ? count : row < 2 ? count - 1 : (row * 37) % count;
            words[headerWords + row] = index;
            if (index < count) expected[row] = values[index];
          }
        }
        packed.write(words, byteOffset);
        const pass = device.beginComputePass();
        try {
          expect(() => gather.dispatch(pass, packed, output, 1)).toThrow(RangeError);
          expect(() => gather.dispatch(pass, packed, output, byteOffset * 2)).toThrow(RangeError);
          expect(() => gather.dispatch(pass, packed, packed, 0)).toThrow(RangeError);
          gather.dispatch(pass, packed, output, byteOffset);
        } finally {
          pass.end();
        }
        device.submit();
        const bytes = await output.readAsync();
        expect(new Float32Array(bytes.buffer, bytes.byteOffset, capacity)).toEqual(expected);
      }
    } finally {
      gather.destroy();
    }
  }
});
