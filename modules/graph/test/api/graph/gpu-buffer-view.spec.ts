// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUCommandGraph, Kernel} from '@luma.gl/graph/api';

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
          const kernel = new Kernel(device, {
            source: getGatherSource(useBufferView),
            shaderLayout: {
              bindings: [
                {name: 'packed', type: 'read-only-storage', group: 0, location: 0},
                {name: 'result', type: 'storage', group: 0, location: 1}
              ]
            }
          });
          return {
            encode: ({computePass, getBuffer}) =>
              kernel.dispatch(computePass, {
                bindings: {packed: getBuffer(sourceTable), result: getBuffer(result)},
                x: 1
              }),
            destroy: () => kernel.destroy()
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

/** Generate the same packed gather using typed views or portable word loads. */
function getGatherSource(useBufferView: boolean): string {
  return `
${useBufferView ? 'requires buffer_view;' : ''}
@group(0) @binding(0) var<storage, read> packed: ${useBufferView ? 'buffer' : 'array<u32>'};
@group(0) @binding(1) var<storage, read_write> result: array<f32>;

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation: vec3u) {
  let row = invocation.x;
  ${
    useBufferView
      ? `
  let count = *bufferView<u32>(&packed, 0u);
  if (row >= count) { return; }
  let columnBytes = 4u * count;
  let indices = bufferArrayView<array<u32>>(&packed, 4u, columnBytes);
  let values = bufferArrayView<array<f32>>(&packed, 4u + columnBytes, columnBytes);
  result[row] = (*values)[(*indices)[row]];`
      : `
  let count = packed[0];
  if (row >= count) { return; }
  result[row] = bitcast<f32>(packed[1u + count + packed[1u + row]]);`
  }
}`;
}
