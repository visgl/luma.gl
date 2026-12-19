// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Model} from '@luma.gl/engine/api';
import {expect, it} from 'vitest';
import {DrawCommandBuffer} from '../../../src/api/graph/commands/draw-command-buffer';
import {
  GPUCommandGraph,
  type GPUGraphDataView
} from '../../../src/api/graph/commands/gpu-command-graph';
import {GPUBucketPartition} from '../../../src/api/scene/gpu-bucket-partition';

const UINT32_BYTE_LENGTH = 4;

it('GPUBucketPartition matches a CPU reference for random keys', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;

  // Not a multiple of the 256-lane workgroup. Keys 4 and 5 reject the row.
  const rowCount = 10_007;
  const bucketCount = 4;
  const random = makeRandom(1);
  const keys = Uint32Array.from({length: rowCount}, () => Math.floor(random() * 6));
  const fixture = createFixture(device, {
    rowCount,
    bucketCount,
    input: {format: 'uint32', data: keys},
    sharedOutputBuffer: true
  });
  try {
    for (const pass of ['first', 'second']) {
      await encodeAndSubmit(device, fixture.compiled, `random-keys-${pass}`);
      const expected = getKeyBuckets(keys, bucketCount);
      // A second encoding clears the counts before it adds to them.
      expect(await fixture.readCounts(), `${pass} counts`).toEqual(
        expected.map(bucket => bucket.length)
      );
      expect(await fixture.readBuckets(), `${pass} bucket contents as sets`).toEqual(expected);
    }
  } finally {
    fixture.destroy();
  }
});

it('GPUBucketPartition matches a CPU reference for metric thresholds', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;

  const rowCount = 5_000;
  const thresholds = [1.5, 10];
  const random = makeRandom(2);
  const makeMetrics = () =>
    Float32Array.from({length: rowCount}, (_, index) => {
      if (index % 97 === 0) return Number.NaN;
      if (index % 89 === 0) return 10;
      return random() * 24 - 4;
    });
  let metrics = makeMetrics();
  const fixture = createFixture(device, {
    rowCount,
    bucketCount: 3,
    input: {format: 'float32', data: metrics},
    thresholds
  });
  try {
    await encodeAndSubmit(device, fixture.compiled, 'metric-first');
    let expected = getMetricBuckets(metrics, thresholds);
    expect(await fixture.readCounts()).toEqual(expected.map(bucket => bucket.length));
    expect(await fixture.readBuckets()).toEqual(expected);

    // New metrics on the same compiled graph give new lists and counts.
    metrics = makeMetrics();
    fixture.input.write(metrics);
    await encodeAndSubmit(device, fixture.compiled, 'metric-second');
    expected = getMetricBuckets(metrics, thresholds);
    expect(await fixture.readCounts()).toEqual(expected.map(bucket => bucket.length));
    expect(await fixture.readBuckets()).toEqual(expected);
  } finally {
    fixture.destroy();
  }
});

it('GPUBucketPartition handles empty input, one bucket, and one full bucket', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;

  // Empty input: the counts from an earlier frame go back to zero.
  const empty = createFixture(device, {
    rowCount: 0,
    bucketCount: 2,
    input: {format: 'uint32', data: new Uint32Array(0)},
    initialInstanceCount: 99
  });
  try {
    await encodeAndSubmit(device, empty.compiled, 'empty');
    expect(await empty.readCounts()).toEqual([0, 0]);
  } finally {
    empty.destroy();
  }

  // All rows in one bucket.
  const rowCount = 513;
  const allInOne = createFixture(device, {
    rowCount,
    bucketCount: 3,
    input: {format: 'uint32', data: new Uint32Array(rowCount).fill(2)}
  });
  try {
    await encodeAndSubmit(device, allInOne.compiled, 'all-in-one');
    expect(await allInOne.readCounts()).toEqual([0, 0, rowCount]);
    expect(await allInOne.readBuckets()).toEqual([[], [], range(rowCount)]);
  } finally {
    allInOne.destroy();
  }

  // K = 1 with metrics and no thresholds: only negative and NaN metrics are rejected.
  const metrics = Float32Array.from({length: 300}, (_, index) =>
    index % 3 === 0 ? -1 : index % 7 === 0 ? Number.NaN : index
  );
  const single = createFixture(device, {
    rowCount: metrics.length,
    bucketCount: 1,
    input: {format: 'float32', data: metrics},
    thresholds: []
  });
  try {
    await encodeAndSubmit(device, single.compiled, 'single-bucket');
    const expected = getMetricBuckets(metrics, []);
    expect(await single.readCounts()).toEqual([expected[0].length]);
    expect(await single.readBuckets()).toEqual(expected);
  } finally {
    single.destroy();
  }
});

it('GPUBucketPartition writes valid draw records that K indirect draws consume', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;

  // One pixel column per source row. Each bucket draws its rows in its own colour.
  const rowCount = 1000;
  const bucketCount = 3;
  const random = makeRandom(3);
  const keys = Uint32Array.from({length: rowCount}, () => Math.floor(random() * 4));
  const fixture = createFixture(device, {
    rowCount,
    bucketCount,
    input: {format: 'uint32', data: keys},
    vertexCount: 4
  });
  const texture = device.createTexture({
    width: rowCount,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    width: rowCount,
    height: 1,
    colorAttachments: [texture]
  });
  const models = fixture.outputBuffers.map(
    (_, bucket) =>
      new Model(device, {
        id: `bucket-${bucket}`,
        source: getColumnShader(rowCount, (bucket + 1) * 60),
        topology: 'triangle-strip',
        isInstanced: true,
        shaderLayout: {
          attributes: [],
          bindings: [{name: 'rows', type: 'read-only-storage', group: 0, location: 0}]
        },
        bindings: {rows: fixture.outputBuffers[bucket]}
      })
  );
  try {
    await encodeAndSubmit(device, fixture.compiled, 'draw-records');
    const expected = getKeyBuckets(keys, bucketCount);
    const words = await readUint32(fixture.commands.buffer, bucketCount * 4);
    for (let bucket = 0; bucket < bucketCount; bucket++) {
      expect(
        words.slice(bucket * 4, bucket * 4 + 4),
        `record ${bucket}: vertexCount, instanceCount, firstVertex, firstInstance`
      ).toEqual([4, expected[bucket].length, 0, 0]);
    }

    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0]});
    for (const [bucket, model] of models.entries()) {
      expect(model.drawCommand(renderPass, fixture.commands, bucket)).toBe(true);
    }
    renderPass.end();
    device.submit();

    const red = await readRedChannel(texture, rowCount);
    const expectedRed = Array.from(keys, key => (key < bucketCount ? (key + 1) * 60 : 0));
    expect(red, 'each row is drawn once, by the draw of its bucket').toEqual(expectedRed);
  } finally {
    for (const model of models) model.destroy();
    framebuffer.destroy();
    texture.destroy();
    fixture.destroy();
  }
});

type FixtureProps = {
  rowCount: number;
  bucketCount: number;
  input: {format: 'uint32'; data: Uint32Array} | {format: 'float32'; data: Float32Array};
  thresholds?: number[];
  /** Put all output lists in one buffer, at offsets that are not 256-byte aligned. */
  sharedOutputBuffer?: boolean;
  vertexCount?: number;
  initialInstanceCount?: number;
};

function createFixture(device: Device, props: FixtureProps) {
  const {rowCount, bucketCount} = props;
  const graph = new GPUCommandGraph(device, {id: 'bucket-partition-test'});
  const ownedBuffers: Buffer[] = [];
  const createBuffer = (byteLength: number, data?: ArrayBufferView) => {
    const buffer = device.createBuffer({
      ...(data && data.byteLength > 0 ? {data} : {byteLength: Math.max(byteLength, 4)}),
      usage: Buffer.STORAGE | Buffer.COPY_DST | Buffer.COPY_SRC
    });
    ownedBuffers.push(buffer);
    return buffer;
  };
  const importView = <Format extends 'uint32' | 'float32'>(
    id: string,
    buffer: Buffer,
    format: Format,
    length: number,
    byteOffset = 0
  ): GPUGraphDataView<Format> => {
    const handle = graph.importBuffer(
      {id, byteLength: buffer.byteLength, usage: buffer.usage},
      buffer
    );
    return graph.createDataView(handle, {format, length, byteOffset});
  };

  const input = createBuffer(props.input.data.byteLength, props.input.data);
  const inputView = importView('input', input, props.input.format, rowCount);
  const thresholds =
    props.thresholds && props.thresholds.length > 0
      ? importView(
          'thresholds',
          createBuffer(0, Float32Array.from(props.thresholds)),
          'float32',
          props.thresholds.length
        )
      : undefined;

  const listByteLength = Math.max(rowCount, 1) * UINT32_BYTE_LENGTH;
  const outputBuffers: Buffer[] = [];
  const outputs: GPUGraphDataView<'uint32'>[] = [];
  if (props.sharedOutputBuffer) {
    const shared = createBuffer(listByteLength * bucketCount);
    const handle = graph.importBuffer(
      {id: 'outputs', byteLength: shared.byteLength, usage: shared.usage},
      shared
    );
    for (let bucket = 0; bucket < bucketCount; bucket++) {
      outputBuffers.push(shared);
      outputs.push(
        graph.createDataView(handle, {
          format: 'uint32',
          length: rowCount,
          byteOffset: bucket * listByteLength
        })
      );
    }
  } else {
    for (let bucket = 0; bucket < bucketCount; bucket++) {
      const buffer = createBuffer(listByteLength);
      outputBuffers.push(buffer);
      outputs.push(importView(`output-${bucket}`, buffer, 'uint32', rowCount));
    }
  }

  const commands = new DrawCommandBuffer(device, {
    type: 'draw',
    commands: Array.from({length: bucketCount}, () => ({
      vertexCount: props.vertexCount ?? 1,
      instanceCount: props.initialInstanceCount ?? 0
    }))
  });
  const records = commands.importToGraph(graph);
  graph.add(
    new GPUBucketPartition({
      id: 'partition',
      ...(props.input.format === 'uint32'
        ? {keys: inputView as GPUGraphDataView<'uint32'>}
        : {metrics: inputView as GPUGraphDataView<'float32'>, thresholds}),
      outputs,
      counts: Array.from(
        {length: bucketCount},
        (_, bucket) => records.getCommand(bucket).instanceCount
      )
    })
  );
  const compiled = graph.compile();

  const readCounts = async () => {
    const words = await readUint32(commands.buffer, bucketCount * 4);
    return Array.from({length: bucketCount}, (_, bucket) => words[bucket * 4 + 1]);
  };
  return {
    compiled,
    commands,
    input,
    outputBuffers,
    readCounts,
    /** Reads each live list and sorts it, so that the comparison is by set. */
    readBuckets: async () => {
      const counts = await readCounts();
      const buckets: number[][] = [];
      for (let bucket = 0; bucket < bucketCount; bucket++) {
        const byteOffset = props.sharedOutputBuffer ? bucket * listByteLength : 0;
        const values =
          counts[bucket] > 0
            ? await readUint32(outputBuffers[bucket], counts[bucket], byteOffset)
            : [];
        buckets.push(values.sort((first, second) => first - second));
      }
      return buckets;
    },
    destroy: () => {
      compiled.destroy();
      commands.destroy();
      for (const buffer of ownedBuffers) buffer.destroy();
    }
  };
}

/** CPU reference for keys: a key at or above the bucket count rejects the row. */
function getKeyBuckets(keys: Uint32Array, bucketCount: number): number[][] {
  const buckets: number[][] = Array.from({length: bucketCount}, () => []);
  keys.forEach((key, row) => {
    if (key < bucketCount) buckets[key].push(row);
  });
  return buckets;
}

/** CPU reference for metrics: the bucket is the number of thresholds at or below the metric. */
function getMetricBuckets(metrics: Float32Array, thresholds: number[]): number[][] {
  const buckets: number[][] = Array.from({length: thresholds.length + 1}, () => []);
  const float32Thresholds = Float32Array.from(thresholds);
  metrics.forEach((metric, row) => {
    if (!(metric >= 0)) return;
    const bucket = float32Thresholds.filter(threshold => metric >= threshold).length;
    buckets[bucket].push(row);
  });
  return buckets;
}

/** One pixel column per row, drawn at the row position read from the bucket list. */
function getColumnShader(rowCount: number, red: number): string {
  return /* wgsl */ `
@group(0) @binding(0) var<storage, read> rows: array<u32>;

@vertex fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32
) -> @builtin(position) vec4<f32> {
  let row = rows[instanceIndex];
  let corner = vec2<f32>(f32(vertexIndex & 1u), f32((vertexIndex >> 1u) & 1u));
  let x = (f32(row) + corner.x) / ${rowCount}.0 * 2.0 - 1.0;
  return vec4<f32>(x, corner.y * 2.0 - 1.0, 0.0, 1.0);
}

@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(${red}.0 / 255.0, 0.0, 0.0, 1.0);
}`;
}

function range(length: number): number[] {
  return Array.from({length}, (_, index) => index);
}

/** Small deterministic generator, so that a failure can be reproduced. */
function makeRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

async function encodeAndSubmit(
  device: Device,
  compiled: ReturnType<GPUCommandGraph<void>['compile']>,
  id: string
): Promise<void> {
  const commandEncoder = device.createCommandEncoder({id});
  compiled.encode(commandEncoder, {parameters: undefined});
  device.submit(commandEncoder.finish());
}

async function readUint32(buffer: Buffer, length: number, byteOffset = 0): Promise<number[]> {
  const bytes = await buffer.readAsync(byteOffset, Math.max(length, 1) * UINT32_BYTE_LENGTH);
  return Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, length));
}

async function readRedChannel(texture: Texture, width: number): Promise<number[]> {
  const layout = texture.computeMemoryLayout({width, height: 1});
  const buffer = texture.device.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width, height: 1}, buffer);
    const bytes = await buffer.readAsync(0, layout.byteLength);
    return Array.from({length: width}, (_, pixel) => bytes[pixel * 4]);
  } finally {
    buffer.destroy();
  }
}
