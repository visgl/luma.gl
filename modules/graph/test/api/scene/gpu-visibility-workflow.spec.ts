// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {addGPUCommandNodes} from '../../../src/api/graph/commands/gpu-command-node';
import {Buffer, type Device} from '@luma.gl/core/api';
import {Kernel, GPUData, GPUVector} from '@luma.gl/graph/api';
import {DispatchCommandBuffer} from '../../../src/api/graph/commands/dispatch-command-buffer';
import {DrawCommandBuffer} from '../../../src/api/graph/commands/draw-command-buffer';
import {
  GPUCommandGraph,
  type GPUGraphDataView
} from '../../../src/api/graph/commands/gpu-command-graph';
import {GPUVisibilityWorkflow} from '../../../src/api/scene/gpu-visibility-workflow';

import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {expect, it, vi} from 'vitest';
import {getGPUVisibilityWorkflowCommandNodesWithDispatchLimit} from '../../../src/api/scene/gpu-visibility-workflow';

it('GPUVisibilityWorkflow composes predicates and publishes indirect-ready results', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const predicateValues = {
    timeRange: Uint32Array.from([1, 4, 1, 1, 0, 1, 1, 1]),
    bounds: Uint32Array.from([1, 0, 1, 3, 1, 1, 1, 0]),
    lod: Uint32Array.from([1, 1, 8, 0, 1, 1, 1, 1]),
    selection: Uint32Array.from([0, 1, 1, 1, 1, 5, 0, 1])
  };
  const predicateBuffers = Object.fromEntries<Buffer>(
    Object.entries(predicateValues).map(([name, values]) => [
      name,
      device.createBuffer({
        id: `visibility-${name}`,
        data: values,
        usage: Buffer.STORAGE | Buffer.COPY_DST
      })
    ])
  ) as Record<keyof typeof predicateValues, Buffer>;
  const outputBuffer = device.createBuffer({
    id: 'visibility-output',
    byteLength: predicateValues.timeRange.byteLength,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const outputMaskBuffer = device.createBuffer({
    id: 'visibility-output-mask',
    byteLength: predicateValues.timeRange.byteLength,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const drawCommands = new DrawCommandBuffer(device, {
    id: 'visibility-draw-command',
    type: 'draw',
    commands: [{vertexCount: 6, instanceCount: 0}]
  });
  const graph = new GPUCommandGraph(device, {id: 'visibility-workflow'});
  const predicateViews = Object.fromEntries(
    Object.entries(predicateBuffers).map(([name, buffer]) => {
      const handle = graph.importBuffer(
        {id: name, byteLength: buffer.byteLength, usage: buffer.usage},
        buffer
      );
      return [
        name,
        graph.createDataView(handle, {format: 'uint32', length: predicateValues.timeRange.length})
      ];
    })
  ) as Record<keyof typeof predicateValues, GPUGraphDataView<'uint32'>>;
  const output = graph.importGPUData(
    'visible-ids',
    new GPUData({
      buffer: outputBuffer,
      bufferOwnership: 'borrow',
      format: 'uint32',
      length: predicateValues.timeRange.length
    })
  );
  const outputMask = graph.importGPUData(
    'visible-mask',
    new GPUData({
      buffer: outputMaskBuffer,
      bufferOwnership: 'borrow',
      format: 'uint32',
      length: predicateValues.timeRange.length
    })
  );
  const count = graph.importGPUData('visible-count', drawCommands.getInstanceCountData(0));
  const commands = new DispatchCommandBuffer(device, {capacity: 2});
  const record = graph.importGPUData('work', commands.getCommandData(1));
  const counter = device.createBuffer({
    byteLength: 4,
    usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
  });
  const invocations = graph.importBuffer(
    {id: 'invocations', byteLength: 4, usage: counter.usage},
    counter
  );
  const workflow = new GPUVisibilityWorkflow({
    id: 'objects',
    predicates: [
      {kind: 'time-range', mask: predicateViews.timeRange},
      {kind: 'bounds', mask: predicateViews.bounds},
      {kind: 'lod', mask: predicateViews.lod},
      {kind: 'selection', mask: predicateViews.selection}
    ],
    output,
    outputMask,
    count,
    firstSourceIndex: 40,
    dispatch: {record, rowsPerWorkgroup: 3}
  });
  graph.add(workflow);
  graph.add({
    command: 'dispatchIndirect',
    id: 'process-visible',
    buffer: record.buffer,
    byteOffset: record.byteOffset,
    source: `@group(0) @binding(0) var<storage,read_write> invocations:atomic<u32>;
    @compute @workgroup_size(3) fn main(){atomicAdd(&invocations,1u);}`,
    bindings: [{name: 'invocations', buffer: invocations, usage: 'storage-read-write'}]
  });
  const compiled = graph.compile();

  await encodeAndSubmit(device, compiled, 'visibility-first');
  expect(await readUint32(counter, 1)).toEqual([3]);
  expect(await readUint32(commands.buffer, 6)).toEqual([0, 0, 0, 1, 1, 1]);
  expect(await readUint32(outputBuffer, 2), 'stable generated IDs preserve order').toEqual([
    42, 45
  ]);
  expect(
    await readUint32(outputMaskBuffer, predicateValues.timeRange.length),
    'fused nonzero predicates publish one canonical mask'
  ).toEqual([0, 0, 1, 0, 0, 1, 0, 0]);
  expect(await readDrawCount(drawCommands), 'visible count writes the indirect command slot').toBe(
    2
  );

  predicateBuffers.selection.write(Uint32Array.from({length: 8}, () => 1));
  await encodeAndSubmit(device, compiled, 'visibility-updated');
  expect(await readUint32(counter, 1)).toEqual([9]);
  expect(await readUint32(commands.buffer, 6)).toEqual([0, 0, 0, 2, 1, 1]);
  expect(
    await readUint32(outputBuffer, 4),
    'predicate data updates without graph recompilation'
  ).toEqual([40, 42, 45, 46]);
  expect(await readDrawCount(drawCommands), 'the indirect count updates with the predicates').toBe(
    4
  );
  expect(
    Boolean(compiled.stats.nodeOrder.some(id => id === 'objects-identity')),
    'workflow owns stable identity generation'
  ).toBe(true);
  expect(
    Boolean(compiled.stats.nodeOrder.some(id => id === 'objects-compose')),
    'workflow owns predicate composition'
  ).toBe(true);
  expect(
    Boolean(compiled.stats.nodeOrder.some(id => id.startsWith('objects-compact'))),
    'workflow owns scan and stable compaction'
  ).toBe(true);

  predicateBuffers.selection.write(new Uint32Array(8));
  await encodeAndSubmit(device, compiled, 'visibility-empty');
  expect(await readUint32(counter, 1)).toEqual([9]);
  expect(await readUint32(commands.buffer, 6)).toEqual([0, 0, 0, 0, 1, 1]);
  expect(await readDrawCount(drawCommands)).toBe(0);
  compiled.destroy();
  commands.destroy();
  counter.destroy();
  for (const buffer of Object.values(predicateBuffers)) buffer.destroy();
  outputBuffer.destroy();
  outputMaskBuffer.destroy();
  drawCommands.destroy();
});

it('GPUVisibilityWorkflow scales mask, identity, scan, and scatter through bounded 3D dispatches', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const rowCount = 4 * 256 + 1;
  const firstSourceIndex = 40;
  const firstPredicate = Uint32Array.from({length: rowCount}, (_, index) =>
    index % 3 === 0 ? 2 : 0
  );
  const secondPredicate = Uint32Array.from({length: rowCount}, (_, index) =>
    index % 5 === 0 ? 0 : 4
  );
  const expectedMask = Array.from(firstPredicate, (value, index) =>
    value !== 0 && secondPredicate[index] !== 0 ? 1 : 0
  );
  const expectedSourceIds = expectedMask.flatMap((selected, index) =>
    selected ? [firstSourceIndex + index] : []
  );
  const firstPredicateBuffer = device.createBuffer({
    id: 'bounded-visibility-first-predicate',
    data: firstPredicate,
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  const secondPredicateBuffer = device.createBuffer({
    id: 'bounded-visibility-second-predicate',
    data: secondPredicate,
    usage: Buffer.STORAGE | Buffer.COPY_DST
  });
  const outputMaskBuffer = device.createBuffer({
    id: 'bounded-visibility-output-mask',
    byteLength: rowCount * Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const outputBuffer = device.createBuffer({
    id: 'bounded-visibility-output',
    byteLength: rowCount * Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const countBuffer = device.createBuffer({
    id: 'bounded-visibility-count',
    byteLength: Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const graph = new GPUCommandGraph(device, {id: 'bounded-visibility-graph'});
  const importView = (id: string, buffer: Buffer, length: number) =>
    graph.importGPUData(
      id,
      new GPUData({buffer, bufferOwnership: 'borrow', format: 'uint32', length})
    );
  const workflow = new GPUVisibilityWorkflow({
    id: 'bounded-visibility',
    predicates: [
      {kind: 'bounds', mask: importView('first-predicate', firstPredicateBuffer, rowCount)},
      {kind: 'selection', mask: importView('second-predicate', secondPredicateBuffer, rowCount)}
    ],
    outputMask: importView('output-mask', outputMaskBuffer, rowCount),
    output: importView('output', outputBuffer, rowCount),
    count: importView('count', countBuffer, 1),
    firstSourceIndex
  });
  addGPUCommandNodes(
    graph,
    getGPUVisibilityWorkflowCommandNodesWithDispatchLimit(workflow, graph, 2)
  );
  const compiled = graph.compile();
  const dispatchSpy = vi.spyOn(Kernel.prototype, 'dispatch');

  try {
    await encodeAndSubmit(device, compiled, 'bounded-visibility-encoding');

    expect(
      await readUint32(outputMaskBuffer, rowCount),
      'multidimensional mask composition visits each source row exactly once'
    ).toEqual(expectedMask);
    expect(
      await readUint32(outputBuffer, expectedSourceIds.length),
      'bounded identity generation and scatter preserve stable source-row order'
    ).toEqual(expectedSourceIds);
    expect(
      await readUint32(countBuffer, 1),
      'padded multidimensional workgroups never inflate the selected count'
    ).toEqual([expectedSourceIds.length]);

    const dispatches = dispatchSpy.mock.instances.map((kernel, index) => ({
      id: (kernel as Kernel).id,
      dimensions: dispatchSpy.mock.calls[index][1]
    }));
    for (const passId of [
      'bounded-visibility-compose',
      'bounded-visibility-identity',
      'bounded-visibility-compact-scan-level-0-scan',
      'bounded-visibility-compact-scan-level-0-add-offsets',
      'bounded-visibility-compact-scatter'
    ]) {
      expect(
        dispatches.find(dispatch => dispatch.id === passId)?.dimensions,
        `${passId} inherits the same bounded three-dimensional dispatch limit`
      ).toMatchObject({x: 2, y: 2, z: 2});
    }
  } finally {
    dispatchSpy.mockRestore();
    compiled.destroy();
    firstPredicateBuffer.destroy();
    secondPredicateBuffer.destroy();
    outputMaskBuffer.destroy();
    outputBuffer.destroy();
    countBuffer.destroy();
  }
});

it('GPUVisibilityWorkflow clears only the selected indirect record for zero input rows', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) return;
  const graph = new GPUCommandGraph(device, {id: 'empty-visibility'});
  const commands = new DispatchCommandBuffer(device, {capacity: 2});
  commands.buffer.write(new Uint32Array([7, 8, 9, 4, 5, 6]));
  const record = graph.importGPUData('commands', commands.getCommandData(1));
  const countBuffer = device.createBuffer({
    data: new Uint32Array([42]),
    usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
  });
  const countHandle = graph.importBuffer(
    {id: 'count', byteLength: 4, usage: countBuffer.usage},
    countBuffer
  );
  function emptyView(id: string) {
    const buffer = graph.createTransientBuffer({id, byteLength: 4, usage: Buffer.STORAGE});
    return graph.createDataView(buffer, {format: 'uint32', length: 0});
  }
  graph.add(
    new GPUVisibilityWorkflow({
      predicates: [{kind: 'bounds', mask: emptyView('predicate')}],
      output: emptyView('output'),
      count: graph.createDataView(countHandle, {format: 'uint32', length: 1}),
      dispatch: {record, rowsPerWorkgroup: 3}
    })
  );
  const compiled = graph.compile();
  try {
    await encodeAndSubmit(device, compiled, 'empty-visibility');
    expect(await readUint32(countBuffer, 1)).toEqual([0]);
    expect(await readUint32(commands.buffer, 6)).toEqual([7, 8, 9, 0, 1, 1]);
  } finally {
    compiled.destroy();
    commands.destroy();
    countBuffer.destroy();
  }
});

it('GPUVisibilityWorkflow preserves chunk topology while generating global IDs', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const maskFixture = createVectorFixture(device, 'mask', [
    Uint32Array.from([2, 0, 3]),
    new Uint32Array(0),
    Uint32Array.from([4, 1])
  ]);
  const outputFixture = createVectorFixture(
    device,
    'output',
    [new Uint32Array(3), new Uint32Array(0), new Uint32Array(2)],
    0xffffffff
  );
  const countBuffer = device.createBuffer({
    byteLength: Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const graph = new GPUCommandGraph(device, {id: 'chunked-visibility'});
  const commands = new DispatchCommandBuffer(device, {capacity: 1});
  const record = graph.importGPUData('work', commands.getCommandData(0));
  const mask = graph.importGPUVector('mask', maskFixture.vector);
  const output = graph.importGPUVector('output', outputFixture.vector);
  const countHandle = graph.importBuffer(
    {id: 'count', byteLength: countBuffer.byteLength, usage: countBuffer.usage},
    countBuffer
  );
  graph.add(
    new GPUVisibilityWorkflow({
      predicates: [{kind: 'bounds', mask}],
      dispatch: {record, rowsPerWorkgroup: 3},
      output,
      count: graph.createDataView(countHandle, {format: 'uint32', length: 1})
    })
  );
  const compiled = graph.compile();
  await encodeAndSubmit(device, compiled, 'chunked-visibility');

  expect(
    await readVectorFixture(outputFixture),
    'identity generation and compaction preserve global order across chunks'
  ).toEqual([[0, 2, 3], [], [4, 0xffffffff]]);
  expect(await readUint32(countBuffer, 1), 'one count spans the complete vector').toEqual([4]);
  expect(
    compiled.stats.nodeOrder.filter(id => id.includes('compose')),
    'one noncanonical predicate is normalized before compaction'
  ).toEqual(['gpu-visibility-compose-chunk-0', 'gpu-visibility-compose-chunk-1']);
  expect(
    compiled.stats.nodeOrder.filter(id => id.includes('identity')),
    'empty chunks retain topology without an unnecessary dispatch'
  ).toEqual(['gpu-visibility-identity-chunk-0', 'gpu-visibility-identity-chunk-2']);

  compiled.destroy();
  expect(await readUint32(commands.buffer, 3)).toEqual([2, 1, 1]);
  commands.destroy();
  destroyVectorFixture(maskFixture);
  destroyVectorFixture(outputFixture);
  countBuffer.destroy();
});

it('GPUVisibilityWorkflow aligns predicate vectors and preserves an independent output topology', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const firstPredicateFixture = createVectorFixture(device, 'first-predicate', [
    Uint32Array.from([2, 3, 0]),
    Uint32Array.from([4, 5])
  ]);
  const secondPredicateFixture = createVectorFixture(device, 'second-predicate', [
    Uint32Array.from([1]),
    Uint32Array.from([1, 1, 0, 1])
  ]);
  const outputFixture = createVectorFixture(
    device,
    'independent-output',
    [new Uint32Array(2), new Uint32Array(3)],
    0xffffffff
  );
  const countBuffer = device.createBuffer({
    byteLength: Uint32Array.BYTES_PER_ELEMENT,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const graph = new GPUCommandGraph(device, {id: 'independent-visibility'});
  const firstPredicate = graph.importGPUVector('first-predicate', firstPredicateFixture.vector);
  const secondPredicate = graph.importGPUVector('second-predicate', secondPredicateFixture.vector);
  const output = graph.importGPUVector('independent-output', outputFixture.vector);
  const countHandle = graph.importBuffer(
    {id: 'count', byteLength: countBuffer.byteLength, usage: countBuffer.usage},
    countBuffer
  );
  graph.add(
    new GPUVisibilityWorkflow({
      id: 'independent-visibility',
      predicates: [
        {kind: 'bounds', mask: firstPredicate},
        {kind: 'selection', mask: secondPredicate}
      ],
      output,
      count: graph.createDataView(countHandle, {format: 'uint32', length: 1}),
      firstSourceIndex: 10
    })
  );
  const compiled = graph.compile();
  await encodeAndSubmit(device, compiled, 'independent-visibility');

  expect(await readVectorFixture(outputFixture)).toEqual([
    [10, 11],
    [14, 0xffffffff, 0xffffffff]
  ]);
  expect(await readUint32(countBuffer, 1)).toEqual([3]);

  compiled.destroy();
  destroyVectorFixture(firstPredicateFixture);
  destroyVectorFixture(secondPredicateFixture);
  destroyVectorFixture(outputFixture);
  countBuffer.destroy();
});

it('GPUVisibilityWorkflow rejects incompatible contracts', async () => {
  const device = await getWebGPUTestDevice();
  if (!device) {
    return;
  }

  const graph = new GPUCommandGraph(device, {id: 'visibility-validation'});
  const firstBuffer = graph.createTransientBuffer({
    id: 'first',
    byteLength: 16,
    usage: Buffer.STORAGE
  });
  const secondBuffer = graph.createTransientBuffer({
    id: 'second',
    byteLength: 16,
    usage: Buffer.STORAGE
  });
  const first = graph.createDataView(firstBuffer, {format: 'uint32', length: 4});
  const short = graph.createDataView(secondBuffer, {format: 'uint32', length: 3});
  const output = graph.createDataView(secondBuffer, {format: 'uint32', length: 4});
  const count = graph.createDataView(firstBuffer, {format: 'uint32', length: 1});

  expect(
    () => new GPUVisibilityWorkflow({predicates: [], output, count}),
    'at least one fixed-contract predicate is required'
  ).toThrow(/at least one visibility predicate/);
  expect(
    () =>
      new GPUVisibilityWorkflow({
        predicates: [
          {kind: 'bounds', mask: first},
          {kind: 'selection', mask: short}
        ],
        output,
        count
      }),
    'predicate masks remain source aligned'
  ).toThrow(/length must match/);
  expect(
    () =>
      new GPUVisibilityWorkflow({
        predicates: [{kind: 'bounds', mask: first}],
        output,
        count,
        firstSourceIndex: 0xffffffff
      }),
    'generated identities cannot overflow uint32'
  ).toThrow(/exceed uint32 range/);
  expect(
    () =>
      new GPUVisibilityWorkflow({
        predicates: [{kind: 'bounds', mask: first}],
        output,
        count,
        sourceIds: first,
        firstSourceIndex: 1
      }),
    'explicit source IDs and generated offsets are mutually exclusive'
  ).toThrow(/cannot be used with explicit source IDs/);
});

async function encodeAndSubmit(
  device: Device,
  compiled: ReturnType<GPUCommandGraph<void>['compile']>,
  id: string
): Promise<void> {
  const commandEncoder = device.createCommandEncoder({id});
  compiled.encode(commandEncoder, {parameters: undefined});
  device.submit(commandEncoder.finish());
}

async function readUint32(buffer: Buffer, length: number): Promise<number[]> {
  const bytes = await buffer.readAsync(0, Math.max(length, 1) * Uint32Array.BYTES_PER_ELEMENT);
  return Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, length));
}

async function readDrawCount(drawCommands: DrawCommandBuffer): Promise<number> {
  const bytes = await drawCommands.buffer.readAsync(
    drawCommands.getInstanceCountByteOffset(0),
    Uint32Array.BYTES_PER_ELEMENT
  );
  return new Uint32Array(bytes.buffer, bytes.byteOffset, 1)[0];
}

type VectorFixture = {
  vector: GPUVector<'uint32'>;
  buffers: Buffer[];
  lengths: number[];
};

function createVectorFixture(
  device: Device,
  name: string,
  chunks: Uint32Array[],
  fill?: number
): VectorFixture {
  const lengths = chunks.map(chunk => chunk.length);
  const buffers = chunks.map(chunk =>
    device.createBuffer({
      data:
        fill === undefined
          ? chunk.length > 0
            ? chunk
            : new Uint32Array(1)
          : Uint32Array.from({length: Math.max(chunk.length, 1)}, () => fill),
      usage: Buffer.STORAGE | Buffer.COPY_DST | (fill === undefined ? 0 : Buffer.COPY_SRC)
    })
  );
  const vector = new GPUVector({
    type: 'data',
    name,
    format: 'uint32',
    data: buffers.map(
      (buffer, chunkIndex) =>
        new GPUData({
          buffer,
          bufferOwnership: 'borrow',
          format: 'uint32',
          length: lengths[chunkIndex]
        })
    ),
    ownsData: false
  });
  return {vector, buffers, lengths};
}

async function readVectorFixture(fixture: VectorFixture): Promise<number[][]> {
  return Promise.all(
    fixture.buffers.map((buffer, chunkIndex) => readUint32(buffer, fixture.lengths[chunkIndex]))
  );
}

function destroyVectorFixture(fixture: VectorFixture): void {
  fixture.vector.destroy();
  for (const buffer of fixture.buffers) buffer.destroy();
}
