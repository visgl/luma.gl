// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {GPUCommandGraph} from '@luma.gl/graph/api';
import {captureGraphWork} from './graph-performance';

test('structural counters observe actual copies and restore instrumentation after exceptions', async () => {
  const device = new NullDevice({});
  Object.defineProperty(device, 'type', {value: 'webgpu'});
  const graph = new GPUCommandGraph(device);
  const original = device.createCommandEncoder;
  const usage = Buffer.COPY_SRC | Buffer.COPY_DST;
  const source = device.createBuffer({byteLength: 4096, usage});
  const destination = device.createBuffer({byteLength: 4096, usage});
  try {
    await expect(
      captureGraphWork(device, () => {
        throw new Error('aborted');
      })
    ).rejects.toThrow('aborted');
    expect(device.createCommandEncoder).toBe(original);
    const rows = {format: 'float32', length: 1024} as const;
    graph.add({
      id: 'packed',
      command: 'copyRows',
      source: graph.createDataView(
        graph.importBuffer({id: 'from', byteLength: 4096, usage}, source),
        rows
      ),
      destination: graph.createDataView(
        graph.importBuffer({id: 'to', byteLength: 4096, usage}, destination),
        rows
      )
    });
    const {result: compiled, counts} = await captureGraphWork(device, () => graph.compile());
    try {
      expect(counts.commandCompilations).toBe(1);
      for (let index = 0; index < 3; index++) {
        const sample = await captureGraphWork(device, () => {
          const encoder = device.createCommandEncoder();
          try {
            compiled.encode(encoder, {parameters: undefined});
          } finally {
            encoder.destroy();
          }
        });
        expect(sample.counts).toMatchObject({
          copyCommands: 1,
          deviceCopyBytes: 4096,
          bufferAllocations: 0,
          textureAllocations: 0,
          commandCompilations: 0
        });
        expect(device.createCommandEncoder).toBe(original);
      }
    } finally {
      compiled.destroy();
    }
  } finally {
    graph.destroy();
    source.destroy();
    destination.destroy();
    device.destroy();
  }
});
