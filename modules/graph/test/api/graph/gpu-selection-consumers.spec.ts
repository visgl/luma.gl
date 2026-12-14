// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture, type CommandEncoder, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Model, gpuModel, type GPUModelProps} from '@luma.gl/engine/api';
import {
  GPUCommandGraph,
  GPUData,
  DrawCommandBuffer,
  GPURowSelection,
  GPUGraphVectorView,
  GPURenderInputs,
  getGPUVectorFormatInfo
} from '@luma.gl/graph/api';
import {GPUGroupAggregation} from '@luma.gl/graph/gpu-primitives';
import {gpuPointCloudRadiusFilter} from '@luma.gl/graph/gpu-pointcloud';
import {
  gpuCrossfilterSelection,
  type GPUCrossfilterSelectionResult
} from '@luma.gl/graph/gpu-crossfilter';
import {gpuTraceTimeWindow} from '@luma.gl/graph/gpu-trace';
import {gpuTimeSeriesEnvelope} from '@luma.gl/graph/gpu-timeseries';
import {selectionCases} from './gpu-module-interop-cases';
import {captureGraphWork} from './graph-performance';

/** Poison unused capacity so accidental tail reads and writes are observable. */
const SENTINEL = 0xdeadbeef;

/** Own the source buffers and graph used by one selection workflow. */
function createFixture(device: Device) {
  const graph = new GPUCommandGraph(device);
  const buffers: Buffer[] = [];
  return {
    graph,
    /** Upload a packed column and expose both vector and atomic views. */
    column<Format extends 'uint32' | 'uint32x2' | 'float32' | 'float32x3' | 'float32x4'>(
      id: string,
      format: Format,
      values: number[]
    ) {
      const data = format.startsWith('float')
        ? Float32Array.from(values)
        : Uint32Array.from(values);
      const buffer = device.createBuffer({
        data,
        usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
      });
      buffers.push(buffer);
      const length = data.byteLength / getGPUVectorFormatInfo(format).byteLength;
      const vector = graph.importGPUVector(id, {
        format,
        length,
        data: [new GPUData({format, length, buffer, bufferOwnership: 'borrow'})]
      });
      return {vector, view: vector.data[0], buffer};
    },
    /** Release borrowed storage after destroying the graph. */
    destroy() {
      graph.destroy();
      for (const buffer of buffers) buffer.destroy();
    }
  };
}

/** Assert that each encoded frame reuses the compiled resources. */
async function submitFrame(device: Device, encode: (encoder: CommandEncoder) => void) {
  const {counts} = await captureGraphWork(device, () => {
    const encoder = device.createCommandEncoder();
    try {
      encode(encoder);
      device.submit(encoder.finish());
    } finally {
      encoder.destroy();
    }
  });
  expect(counts).toMatchObject({
    submissions: 1,
    commandCompilations: 0,
    copyCommands: 0,
    bufferAllocations: 0,
    textureAllocations: 0
  });
  return counts;
}

/** Decode the complete buffer, including inactive sentinel rows. */
async function read(buffer: Buffer, floating = false) {
  const bytes = await buffer.readAsync();
  return floating
    ? Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4))
    : Array.from(new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
}

test.for([false, true])(selectionCases.points[0] + ' (native draw %s)', async (native, {skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const fixture = createFixture(device);
  const {graph, column} = fixture;
  const rows = [0, 1, 2, 3, 4, 5];
  const identifiers = [17, 93, 17, 61, 9, 240];
  const groups = [0, 1, 1, 0, 1, 0];
  const points = column('points', 'float32x3', Array(18).fill(0));
  const valid = column('valid', 'uint32', [1, 1, 1, 1, 1, 0]);
  const mask = column('mask', 'uint32', rows);
  const totals = column('totals', 'uint32', [0, 0]);
  const selected = column('selected', 'uint32', rows);
  const labels = column('labels', 'uint32', rows);
  const commands = new DrawCommandBuffer(device, {
    type: 'draw',
    commands: [
      {vertexCount: 3, instanceCount: 7},
      {vertexCount: 1, instanceCount: 0}
    ]
  });
  const records = commands.importToGraph(graph);
  const command = records.getCommand(1);
  expect(() => records.getCommand(2)).toThrow();
  // Mixing record 0's count with record 1 would draw an unrelated number of rows.
  expect(
    () =>
      new GPURenderInputs({
        indirect: {...command, instanceCount: records.getCommand(0).instanceCount}
      })
  ).toThrow();
  const selection = new GPURowSelection({
    mask: mask.view,
    indices: selected.view,
    count: command.instanceCount
  });
  expect(selection.capacity).toBe(rows.length);
  graph.add(gpuPointCloudRadiusFilter, {
    id: 'radius',
    positions: points.view,
    validity: valid.view,
    radius: 1,
    minimumNeighbors: 2,
    mask: mask.view
  });
  graph.add(
    new GPUGroupAggregation({
      keys: column('groups', 'uint32', groups).view,
      mask: selection.mask,
      output: totals.view
    })
  );
  graph.add(selection);
  graph.add(
    selection.gather({
      source: column('ids', 'uint32', identifiers).view,
      output: labels.view
    })
  );
  const target = device.createTexture({
    width: 64,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const attachment = graph.importTexture(
    {id: 'pixels', format: 'rgba8unorm', width: 64, height: 1, usage: Texture.RENDER},
    target
  );
  const shader = {
    shaderLayout: {
      attributes: [],
      bindings: [
        {name: 'selected', type: 'read-only-storage', location: 0, group: 0},
        {name: 'labels', type: 'read-only-storage', location: 1, group: 0}
      ]
    },
    topology: 'point-list',
    source: `
 @group(0) @binding(0) var<storage,read> selected:array<u32>;
 @group(0) @binding(1) var<storage,read> labels:array<u32>;
 struct Vertex { @builtin(position) position: vec4f, @location(0) label:f32 };
 @vertex fn vertexMain(@builtin(instance_index) index:u32)->Vertex {
 return Vertex(vec4f((f32(selected[index])+0.5)/32.-1.,0.,0.,1.),f32(labels[index])/255.);
 }
 @fragment fn fragmentMain(input:Vertex)->@location(0) vec4f{return vec4f(1.,input.label,0.,1.);}`
  } satisfies GPUModelProps;
  const storage = {
    selected: {source: selection.indices, access: 'read'},
    labels: {source: labels.view, access: 'read'}
  } as const;
  const output = graph.createTextureView(attachment);
  if (native) {
    graph.add(gpuModel(shader), {
      id: 'scatter',
      storage,
      indirect: command,
      colors: [{output, clear: [0, 0, 0, 1]}]
    });
  } else {
    const inputs = new GPURenderInputs({indirect: command, storage});
    graph.addRenderPass({
      id: 'scatter',
      inputs,
      attachments: {colorAttachments: [output]},
      compile: () => ({
        ...Model.createRenderExecutable(device, inputs, {
          ...shader,
          vertexCount: 1,
          colorAttachmentFormats: ['rgba8unorm']
        }),
        getRenderPassProps: () => ({clearColor: [0, 0, 0, 1]})
      })
    });
  }
  const compiled = graph.compile();
  const pixels = device.createBuffer({byteLength: 256, usage: Buffer.MAP_READ | Buffer.COPY_DST});
  try {
    const dense = [0, 0, 0, 0, 0, 0];
    for (const positions of [dense, [0, 1, 2, 6, 9, 0], [0, 2, 4, 6, 8, 0], dense]) {
      const expected = rows.filter(
        row =>
          row !== 5 &&
          rows.filter(
            other =>
              other !== 5 && other !== row && Math.abs(positions[row] - positions[other]) <= 1
          ).length >= 2
      );
      points.buffer.write(Float32Array.from(positions.flatMap(value => [value, 0, 0])));
      // Poison the index tail with a valid source row. A capacity-wide gather would overwrite it.
      selected.buffer.write(new Uint32Array(rows.length).fill(4));
      labels.buffer.write(new Uint32Array(rows.length).fill(SENTINEL));
      const counts = await submitFrame(device, encoder => {
        compiled.encode(encoder, {parameters: undefined});
      });
      expect(counts.draws).toBe(1);
      expect(await read(commands.buffer)).toEqual([3, 7, 0, 0, 1, expected.length, 0, 0]);
      expect(await read(mask.buffer)).toEqual(rows.map(row => Number(expected.includes(row))));
      expect(await read(totals.buffer)).toEqual(
        [0, 1].map(group => expected.filter(row => groups[row] === group).length)
      );
      expect(await read(selected.buffer)).toEqual([
        ...expected,
        ...Array(rows.length - expected.length).fill(4)
      ]);
      expect(await read(labels.buffer)).toEqual([
        ...expected.map(row => identifiers[row]),
        ...Array(rows.length - expected.length).fill(SENTINEL)
      ]);
      target.readBuffer({width: 64, height: 1}, pixels);
      expect(Array.from(await pixels.readAsync())).toEqual(
        Array.from({length: 64}, (_, row) =>
          expected.includes(row) ? [255, identifiers[row], 0, 255] : [0, 0, 0, 255]
        ).flat()
      );
    }
  } finally {
    pixels.destroy();
    compiled.destroy();
    target.destroy();
    commands.destroy();
    fixture.destroy();
  }
});

test(selectionCases.trace[0], async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const fixture = createFixture(device);
  const {graph, column} = fixture;
  const rows = [0, 1, 2, 3, 4, 5, 6, 7];
  const values = [3, 7, 5, 9, 1, 8, 4, 6];
  const validity = [1, 0, 1, 1, 1, 1, 0, 1];
  const dimension = column('dimension', 'uint32', rows);
  const filterMask = column('filtered', 'uint32', rows);
  graph.add(gpuCrossfilterSelection, {
    id: 'brush',
    kind: 'range',
    input: dimension.vector,
    mask: filterMask.vector
  });
  const brush = graph.getContribution<GPUCrossfilterSelectionResult>('brush');
  const mask = column('visible', 'uint32', rows);
  const samples = column('samples', 'float32', values);
  const summary = column('summary', 'float32x4', Array(8).fill(0));
  const coverage = column('coverage', 'uint32x2', [0, 0, 0, 0]);
  graph.add(gpuTraceTimeWindow, {
    id: 'window',
    startTimes: column('starts', 'float32', rows).vector,
    durations: column(
      'durations',
      'float32',
      rows.map(() => 1)
    ).vector,
    selection: filterMask.vector,
    domain: [1, 7],
    output: mask.vector
  });
  graph.add(gpuTimeSeriesEnvelope, {
    id: 'bins',
    values: samples.vector,
    selection: mask.vector,
    validity: column('validity', 'uint32', validity).vector,
    range: column('range', 'uint32x2', [0, 8]).view,
    bins: 2,
    output: summary.view,
    counts: coverage.view
  });
  const count = column('count', 'uint32', [0]);
  const selected = column('selected', 'uint32', rows);
  const details = column('details', 'float32', rows);
  const selection = new GPURowSelection({
    identity: dimension.vector,
    mask: mask.vector,
    indices: selected.vector,
    count: count.view
  });
  graph.add(selection);
  graph.add(selection.gather({source: samples.vector, output: details.vector}));
  const compiled = graph.compile();
  try {
    for (const range of [
      [0, 7],
      [2, 2],
      [7, 8],
      [0, 7]
    ] as const) {
      brush.setRange(range);
      details.buffer.write(new Float32Array(8).fill(-1));
      const expected = rows.filter(
        row => row >= range[0] && row <= range[1] && row >= 1 && row < 7
      );
      await submitFrame(device, encoder => {
        compiled.encode(encoder, {parameters: undefined});
      });
      expect(await read(count.buffer)).toEqual([expected.length]);
      expect(await read(details.buffer, true)).toEqual([
        ...expected.map(row => values[row]),
        ...Array(rows.length - expected.length).fill(-1)
      ]);
      const bins = [0, 1].map(bin => expected.filter(row => Math.floor(row / 4) === bin));
      const observed = bins.map(bin => bin.filter(row => validity[row]).map(row => values[row]));
      expect(await read(coverage.buffer)).toEqual(
        observed.flatMap((samples, index) => [samples.length, bins[index].length - samples.length])
      );
      expect(await read(summary.buffer, true)).toEqual(
        observed.flatMap(samples =>
          samples.length
            ? [Math.min(...samples), Math.max(...samples), samples[0], samples[samples.length - 1]]
            : [0, 0, 0, 0]
        )
      );
    }
  } finally {
    compiled.destroy();
    fixture.destroy();
  }
});

test('a selection spans uneven chunks and keeps row positions distinct from repeated IDs', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const {graph, column, destroy} = createFixture(device);
  const flags = [column('first', 'uint32', [2, 0]), column('second', 'uint32', [0, 7, 1])];
  const mask = graph.importGPUVector('flags', {
    format: 'uint32',
    length: 5,
    data: flags.map(
      ({buffer, view}) =>
        new GPUData({
          buffer,
          bufferOwnership: 'borrow',
          format: 'uint32',
          length: view.length
        })
    )
  });
  const indices = column('rows', 'uint32', Array(6).fill(SENTINEL));
  const identifiers = column('identifiers', 'uint32', [42, 2, 3, 42, 4000000000]);
  const output = column('results', 'uint32', Array(6).fill(SENTINEL));
  const count = column('count', 'uint32', [0]);
  const props = {mask, indices: indices.view, count: count.view};
  const selection = new GPURowSelection(props);
  const chunk = graph.createDataView(indices.view.buffer, {format: 'uint32', length: 3});
  const overlapping = new GPUGraphVectorView({
    ...mask,
    id: 'overlap',
    length: 6,
    valueLength: 6,
    data: [chunk, chunk]
  });
  expect(() =>
    new GPURowSelection({...props, indices: overlapping}).getCommandNodes(graph)
  ).toThrow(/overlap/);
  expect(() => new GPURowSelection({...props, count: identifiers.view})).toThrow();
  expect(() => new GPURowSelection({...props, indices: mask})).toThrow();
  expect(() => new GPURowSelection({...props, indices: flags[0].view})).toThrow();
  expect(() => selection.gather({source: flags[1].view, output: output.view})).toThrow();
  graph.add(selection);
  graph.add(selection.gather({source: identifiers.view, output: output.view}));
  const compiled = graph.compile();
  try {
    await submitFrame(device, encoder => compiled.encode(encoder, {parameters: undefined}));
    expect(await read(count.buffer)).toEqual([3]);
    expect(await read(indices.buffer)).toEqual([0, 3, 4, SENTINEL, SENTINEL, SENTINEL]);
    expect(await read(output.buffer)).toEqual([42, 42, 4000000000, SENTINEL, SENTINEL, SENTINEL]);
  } finally {
    compiled.destroy();
    destroy();
  }
});
