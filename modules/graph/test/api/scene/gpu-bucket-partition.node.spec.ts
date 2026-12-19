// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {describe, expect, test} from 'vitest';
import {GPUBucketPartition as ExportedGPUBucketPartition} from '@luma.gl/graph/api';
import {GPUCommandGraph} from '../../../src/api/graph/commands/gpu-command-graph';
import {
  GPUBucketPartition,
  getGPUBucketPartitionCommandNodes
} from '../../../src/api/scene/gpu-bucket-partition';

const LIMITS = {
  maxComputeWorkgroupsPerDimension: 65535,
  maxStorageBuffersPerShaderStage: 8,
  maxStorageBufferBindingSize: 134217728
};

describe('GPUBucketPartition', () => {
  test('is exported from the graph API', () => {
    expect(ExportedGPUBucketPartition).toBe(GPUBucketPartition);
  });

  test('adds one clear pass and one partition pass', () => {
    const {device, graph, view} = createFixture();
    try {
      const partition = new GPUBucketPartition({
        id: 'lod',
        keys: view('keys', 1000),
        outputs: [view('a', 1000), view('b', 1000), view('c', 1000)],
        counts: [view('count-a', 1), view('count-b', 1), view('count-c', 1)]
      });
      const nodes = getGPUBucketPartitionCommandNodes(partition, graph, LIMITS);
      expect(nodes.map(node => node.id)).toEqual(['lod-clear', 'lod']);
    } finally {
      device.destroy();
    }
  });

  test('adds only the clear pass for zero rows', () => {
    const {device, graph, view} = createFixture();
    try {
      const partition = new GPUBucketPartition({
        id: 'empty',
        keys: view('keys', 0),
        outputs: [view('a', 0)],
        counts: [view('count', 1)]
      });
      const nodes = getGPUBucketPartitionCommandNodes(partition, graph, LIMITS);
      expect(nodes.map(node => node.id)).toEqual(['empty-clear']);
    } finally {
      device.destroy();
    }
  });

  test('accepts an empty output slice at the end of its buffer for zero rows', () => {
    const {device, graph, view} = createFixture();
    try {
      const outputs = graph.createTransientBuffer({
        id: 'outputs',
        byteLength: 16,
        usage: Buffer.STORAGE
      });
      const partition = new GPUBucketPartition({
        id: 'empty-slice',
        keys: view('keys', 0),
        outputs: [graph.createDataView(outputs, {format: 'uint32', length: 0, byteOffset: 16})],
        counts: [view('count', 1)]
      });
      const nodes = getGPUBucketPartitionCommandNodes(partition, graph, LIMITS);
      expect(nodes.map(node => node.id)).toEqual(['empty-slice-clear']);
    } finally {
      device.destroy();
    }
  });

  test('rejects a shared output binding larger than the storage binding size limit', () => {
    const {device, graph, view} = createFixture();
    try {
      const outputs = graph.createTransientBuffer({
        id: 'outputs',
        byteLength: 3 * 100 * 4,
        usage: Buffer.STORAGE
      });
      const partition = new GPUBucketPartition({
        id: 'large',
        keys: view('keys', 100),
        outputs: [0, 1, 2].map(bucket =>
          graph.createDataView(outputs, {format: 'uint32', length: 100, byteOffset: bucket * 400})
        ),
        counts: [view('count-a', 1), view('count-b', 1), view('count-c', 1)]
      });
      // Each 400-byte list fits the limit. The shared 1,200-byte binding does not.
      expect(() =>
        getGPUBucketPartitionCommandNodes(partition, graph, {
          ...LIMITS,
          maxStorageBufferBindingSize: 1024
        })
      ).toThrow(/large outputs share a 1200-byte binding.*separate buffers/);
    } finally {
      device.destroy();
    }
  });

  test('binds a shared output buffer and a shared count buffer once each', () => {
    const {device, graph} = createFixture();
    try {
      const outputs = graph.createTransientBuffer({
        id: 'outputs',
        byteLength: 3 * 100 * 4,
        usage: Buffer.STORAGE
      });
      const counts = graph.createTransientBuffer({
        id: 'counts',
        byteLength: 3 * 16,
        usage: Buffer.STORAGE
      });
      const keys = graph.createTransientBuffer({
        id: 'keys',
        byteLength: 100 * 4,
        usage: Buffer.STORAGE
      });
      const partition = new GPUBucketPartition({
        keys: graph.createDataView(keys, {format: 'uint32', length: 100}),
        outputs: [0, 1, 2].map(bucket =>
          graph.createDataView(outputs, {format: 'uint32', length: 100, byteOffset: bucket * 400})
        ),
        counts: [0, 1, 2].map(bucket =>
          graph.createDataView(counts, {format: 'uint32', length: 1, byteOffset: bucket * 16 + 4})
        )
      });
      // Three storage bindings fit a limit of three.
      const nodes = getGPUBucketPartitionCommandNodes(partition, graph, {
        ...LIMITS,
        maxStorageBuffersPerShaderStage: 3
      });
      expect(nodes).toHaveLength(2);
    } finally {
      device.destroy();
    }
  });

  test('rejects more distinct buffers than the storage binding limit', () => {
    const {device, graph, view} = createFixture();
    try {
      const partition = new GPUBucketPartition({
        keys: view('keys', 10),
        outputs: [view('a', 10), view('b', 10)],
        counts: [view('count-a', 1), view('count-b', 1)]
      });
      expect(() =>
        getGPUBucketPartitionCommandNodes(partition, graph, {
          ...LIMITS,
          maxStorageBuffersPerShaderStage: 4
        })
      ).toThrow(/needs 5 storage buffers/);
    } finally {
      device.destroy();
    }
  });

  test('validates its inputs', () => {
    const {device, graph, view, floatView} = createFixture();
    try {
      const keys = view('keys', 8);
      const output = view('output', 8);
      const count = view('count', 1);
      expect(() => new GPUBucketPartition({outputs: [output], counts: [count]})).toThrow(
        /either keys or metrics/
      );
      expect(
        () =>
          new GPUBucketPartition({
            keys,
            metrics: floatView('metrics', 8),
            outputs: [output],
            counts: [count]
          })
      ).toThrow(/either keys or metrics/);
      expect(() => new GPUBucketPartition({keys, outputs: [], counts: []})).toThrow(
        /1 to 256 outputs/
      );
      expect(() => new GPUBucketPartition({keys, outputs: [output], counts: []})).toThrow(
        /one count per output/
      );
      expect(
        () => new GPUBucketPartition({keys, outputs: [view('short', 7)], counts: [count]})
      ).toThrow(/one row per source row/);
      expect(
        () => new GPUBucketPartition({keys, outputs: [output], counts: [view('wide', 2)]})
      ).toThrow(/one uint32 row/);
      expect(
        () =>
          new GPUBucketPartition({
            metrics: floatView('metrics-2', 8),
            thresholds: floatView('thresholds', 2),
            outputs: [output, view('second', 8)],
            counts: [count, view('second-count', 1)]
          })
      ).toThrow(/one threshold fewer/);
      expect(
        () => new GPUBucketPartition({keys, outputs: [output, output], counts: [count, count]})
      ).toThrow(/must not overlap/);
      expect(
        () =>
          new GPUBucketPartition({
            keys,
            outputs: [output],
            counts: [graph.createDataView(output.buffer, {format: 'uint32', length: 1})]
          })
      ).toThrow(/must not overlap/);
      expect(
        () =>
          new GPUBucketPartition({
            keys,
            outputs: [
              graph.createDataView(keys.buffer, {format: 'uint32', length: 8, byteOffset: 0})
            ],
            counts: [count]
          })
      ).toThrow(/must not overlap|share a buffer with inputs/);
    } finally {
      device.destroy();
    }
  });
});

function createFixture() {
  const device = new NullDevice({id: 'bucket-partition-node-device'});
  Object.defineProperty(device, 'type', {value: 'webgpu'});
  const graph = new GPUCommandGraph(device, {id: 'bucket-partition-node-graph'});
  const createBuffer = (id: string, length: number) =>
    graph.createTransientBuffer({
      id,
      byteLength: Math.max(length, 1) * 4,
      usage: Buffer.STORAGE
    });
  return {
    device,
    graph,
    view: (id: string, length: number) =>
      graph.createDataView(createBuffer(id, length), {format: 'uint32', length}),
    floatView: (id: string, length: number) =>
      graph.createDataView(createBuffer(id, length), {format: 'float32', length})
  };
}
