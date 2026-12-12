// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Model} from '@luma.gl/engine/api';
import {
  GPUGraph,
  CPUVector,
  CPUData,
  GPUVector,
  GPUData,
  GPURenderInputs,
  gpuRender,
  gpuExpression,
  gpuCopy,
  gpuDrawFullscreen,
  gpuUpload,
  gpuCompact,
  type GPUGraphExecutionReport
} from '@luma.gl/graph/api';
import {gpuGather, gpuInterleave, gpuSegmentMap} from '@luma.gl/graph/gpu-primitives';
import {captureGraphWork, summarizeGraphReport} from './graph-performance';

const ROW_COUNT = 4096;
const USAGE = Buffer.STORAGE | Buffer.VERTEX | Buffer.COPY_SRC | Buffer.COPY_DST;

function makeColumn(device: Device, partitions = 1) {
  return new GPUVector({
    name: 'column',
    type: 'data',
    format: 'float32',
    ownsData: true,
    data: Array.from(
      {length: partitions},
      (_, index) =>
        new GPUData({
          length: ROW_COUNT / partitions,
          format: 'float32',
          buffer: device.createBuffer({
            usage: USAGE,
            data: new Float32Array(ROW_COUNT / partitions).fill(index + 1)
          })
        })
    )
  });
}

async function readFloats(vector: GPUVector) {
  const values: number[] = [];
  for (const chunk of vector.data) {
    const bytes = await chunk.buffer.readAsync(
      chunk.byteOffset,
      chunk.length * chunk.rowByteLength
    );
    values.push(...new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
  }
  return values;
}

async function measure(
  device: Device,
  workload: string,
  compile: () => {
    run: (gpuTiming: boolean) => Promise<GPUGraphExecutionReport>;
    destroy: () => void;
  },
  annotate: (text: string) => Promise<unknown>
) {
  const {result: program, counts: setup} = await captureGraphWork(device, compile);
  try {
    const cold = await captureGraphWork(device, () => program.run(false));
    const warm = await captureGraphWork(device, () => program.run(false));
    for (const sample of [cold, warm]) {
      expect(sample.result.cpuReadbackCount).toBe(0);
      expect(sample.counts.submissions).toBe(1);
      expect(sample.counts.commandCompilations).toBe(sample.result.commandGraphCompilationCount);
    }
    const samples = [];
    for (let frame = 0; frame < 8; frame++)
      samples.push(summarizeGraphReport(await program.run(false)));
    const timing = summarizeGraphReport(await program.run(true));
    const summary = JSON.stringify({
      workload,
      backend: device.type,
      setup,
      cold: {...cold.counts, ...summarizeGraphReport(cold.result)},
      warm: {...warm.counts, ...summarizeGraphReport(warm.result)},
      samples,
      measuredGpuMilliseconds: timing.measuredGpuMilliseconds
    });
    await annotate(summary);
    console.info(summary);
    return warm.counts;
  } finally {
    program.destroy();
  }
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(backend + ' calculator and repeated particle updates', async ({skip, annotate}) => {
    const device = await getDevice();
    if (!device) return skip();
    const values = makeColumn(device);
    const result = makeColumn(device);
    try {
      const calculator = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
      calculator.add(gpuExpression, {output: 'result', expression: 'values * 3 + 2'});
      const warm = await measure(
        device,
        'calculator',
        () => {
          const compiled = calculator.compile(device, {
            outputs: {result: {type: 'vector', format: 'float32'}}
          });
          return {
            run: async gpuTiming =>
              (
                await compiled.runWithReport(
                  {inputs: {values}, outputTargets: {result}},
                  {gpuTiming}
                )
              ).report,
            destroy: () => compiled.destroy()
          };
        },
        annotate
      );
      expect(warm).toMatchObject({
        commandCompilations: 0,
        bufferAllocations: 0,
        textureAllocations: 0,
        pipelineCreations: 0,
        copyCommands: 0
      });
      expect(warm.draws + warm.dispatches).toBe(1);
      expect(await readFloats(result)).toEqual(Array(ROW_COUNT).fill(5));

      const particles = new GPUGraph({state: {positions: {type: 'vector', format: 'float32'}}});
      particles.add(gpuExpression, {output: 'next', expression: 'positions + 1'});
      particles.add(gpuCopy, {input: 'next', target: 'positions'});
      let frames = 0;
      await measure(
        device,
        'particles',
        () => {
          const compiled = particles.compile(device, {outputs: []});
          return {
            run: async gpuTiming => {
              frames++;
              return (await compiled.runWithReport({state: {positions: values}}, {gpuTiming}))
                .report;
            },
            destroy: () => compiled.destroy()
          };
        },
        annotate
      );
      expect(await readFloats(values)).toEqual(Array(ROW_COUNT).fill(1 + frames));
    } finally {
      values.destroy();
      result.destroy();
    }
  });

  test(backend + ' interleaves columns and expands segments', async ({skip, annotate}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'starts',
      format: 'uint32',
      data: new Uint32Array([0, ROW_COUNT / 2])
    });
    graph.add(gpuUpload, {output: 'colors', format: 'float32', data: new Float32Array([3, 7])});
    graph.add(gpuSegmentMap, {starts: 'starts', length: ROW_COUNT, output: 'mapping'});
    graph.add(gpuExpression, {output: 'keys', expression: 'mapping.x'});
    graph.add(gpuGather, {input: 'colors', indices: 'keys', output: 'expanded'});
    graph.add(gpuInterleave, {inputs: ['expanded', 'expanded'], output: 'packed'});
    let last: GPUVector | undefined;
    try {
      await measure(
        device,
        'segment-gather-interleave',
        () => {
          const compiled = graph.compile(device, {
            outputs: {packed: {type: 'vector', format: 'float32x2'}}
          });
          return {
            run: async gpuTiming => {
              last?.destroy();
              const {outputs, report} = await compiled.runWithReport({}, {gpuTiming});
              last = outputs.packed;
              return report;
            },
            destroy: () => compiled.destroy()
          };
        },
        annotate
      );
      expect(await readFloats(last!)).toEqual([
        ...Array(ROW_COUNT).fill(3),
        ...Array(ROW_COUNT).fill(7)
      ]);
    } finally {
      last?.destroy();
    }
  });

  test(backend + ' streaming chunk layouts', async ({skip, annotate}) => {
    const device = await getDevice();
    if (!device) return skip();
    const inputs = [makeColumn(device), makeColumn(device, 4), makeColumn(device, 16)];
    const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
    graph.add(gpuExpression, {output: 'result', expression: 'values * 2'});
    let frame = 0;
    let last: GPUVector | undefined;
    try {
      await measure(
        device,
        'streaming',
        () => {
          const compiled = graph.compile(device, {
            outputs: {result: {type: 'vector', format: 'float32'}},
            maxCachedExecutables: 3
          });
          return {
            run: async gpuTiming => {
              last?.destroy();
              const values = inputs[frame++ % inputs.length];
              const {outputs, report} = await compiled.runWithReport(
                {inputs: {values}},
                {gpuTiming}
              );
              last = outputs.result;
              expect(last.data.length).toBe(values.data.length);
              if (frame > 3) expect(report.commandGraphCompilationCount).toBe(0);
              return report;
            },
            destroy: () => compiled.destroy()
          };
        },
        annotate
      );
      expect(await readFloats(last!)).toEqual(
        (await readFloats(inputs[(frame - 1) % inputs.length])).map(value => value * 2)
      );
    } finally {
      last?.destroy();
      for (const input of inputs) input.destroy();
    }
  });
}

test('WebGPU spatial mask and compaction', async ({skip, annotate}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.add(gpuUpload, {
    output: 'coordinates',
    format: 'float32',
    data: Float32Array.from({length: ROW_COUNT}, (_, index) => index)
  });
  graph.add(gpuUpload, {
    output: 'identifiers',
    format: 'uint32',
    data: Uint32Array.from({length: ROW_COUNT}, (_, index) => index)
  });
  graph.add(gpuExpression, {output: 'flags', expression: 'coordinates > 2047'});
  graph.add(gpuCompact, {input: 'identifiers', flags: 'flags', output: 'selected', count: 'count'});
  let last: {selected: GPUVector; count: GPUVector} | undefined;
  function release() {
    last?.selected.destroy();
    last?.count.destroy();
  }
  try {
    await measure(
      device,
      'spatial-filter',
      () => {
        const compiled = graph.compile<{selected: GPUVector; count: GPUVector}>(device, {
          outputs: ['selected', 'count']
        });
        return {
          run: async gpuTiming => {
            release();
            const {outputs, report} = await compiled.runWithReport({}, {gpuTiming});
            last = outputs;
            return report;
          },
          destroy: () => compiled.destroy()
        };
      },
      annotate
    );
    for (const vector of [last!.selected, last!.count]) {
      const chunk = vector.data[0];
      const bytes = await chunk.buffer.readAsync(chunk.byteOffset, 4);
      expect(new Uint32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(ROW_COUNT / 2);
    }
  } finally {
    release();
  }
});

async function firstPixel(texture: Texture) {
  const buffer = texture.device.createBuffer({
    byteLength: 256,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width: 1, height: 1, depthOrArrayLayers: 1}, buffer);
    return Array.from((await buffer.readAsync()).subarray(0, 4));
  } finally {
    buffer.destroy();
  }
}

test('WebGPU fullscreen postprocessing chain', async ({skip, annotate}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {image: {type: 'texture', format: 'rgba8unorm'}}});
  for (const [input, output] of [
    ['image', 'first'],
    ['first', 'second'],
    ['second', 'result']
  ]) {
    graph.add(gpuDrawFullscreen, {
      inputs: {imageTexture: input},
      samplers: {imageSampler: {}},
      output,
      outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: input}},
      fragmentSource:
        'fn shade(uv: vec2f) -> vec4f { return vec4f(1.0) - textureSample(imageTexture, imageSampler, uv); }'
    });
  }
  const image = device.createTexture({
    format: 'rgba8unorm',
    width: 64,
    height: 64,
    data: new Uint8Array(64 * 64 * 4).fill(40),
    usage: Texture.SAMPLE | Texture.COPY_DST
  });
  let last: Texture | undefined;
  try {
    const warm = await measure(
      device,
      'postprocessing',
      () => {
        const compiled = graph.compile<{result: Texture}>(device, {outputs: ['result']});
        return {
          run: async gpuTiming => {
            last?.destroy();
            const {outputs, report} = await compiled.runWithReport({inputs: {image}}, {gpuTiming});
            last = outputs.result;
            return report;
          },
          destroy: () => compiled.destroy()
        };
      },
      annotate
    );
    expect(warm.draws).toBe(3);
    expect(await firstPixel(last!)).toEqual([215, 215, 215, 215]);
  } finally {
    last?.destroy();
    image.destroy();
  }
});

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(backend + ' compute to scatterplot', async ({skip, annotate}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
    const values = makeColumn(device);
    const output = device.createTexture({
      width: 64,
      height: 64,
      format: 'rgba8unorm',
      usage: Texture.RENDER | Texture.COPY_SRC
    });
    graph.add(gpuExpression, {output: 'colors', expression: 'values * 0.5'});
    graph.add(gpuRender, {
      id: 'points',
      reusable: true,
      vectors: ['colors'],
      createNodes: (resources, vectors) => {
        const colors = vectors['colors'].data[0];
        const source = resources.createDataView(colors.buffer, {
          format: 'float32',
          length: colors.length,
          byteOffset: colors.byteOffset,
          byteStride: colors.byteStride
        });
        const inputs = new GPURenderInputs({attributes: {colorValue: {source}}});
        const target = resources.importTexture(
          {id: 'scatter', width: 64, height: 64, format: 'rgba8unorm', usage: Texture.RENDER},
          output
        );
        return [
          {
            type: 'render',
            id: 'scatterplot',
            inputs,
            attachments: {colorAttachments: [resources.createTextureView(target)]},
            compile: () => {
              const model = new Model(device, {
                source: `struct VertexOutput { @builtin(position) position: vec4f, @location(0) color: f32 };
@vertex fn vertexMain(@builtin(vertex_index) index: u32, @location(0) colorValue: f32) -> VertexOutput {
  let point = vec2f(f32(index % 64u), f32(index / 64u));
  return VertexOutput(vec4f((point + 0.5) / 32.0 - 1.0, 0.0, 1.0), colorValue);
}
@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f { return vec4f(input.color, 0.0, 0.0, 1.0); }`,
                vs: `#version 300 es
in float colorValue;
out float color;
void main() {
  vec2 point = vec2(gl_VertexID % 64, gl_VertexID / 64);
  gl_Position = vec4((point + 0.5) / 32.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  color = colorValue;
}`,
                fs: `#version 300 es
precision highp float;
in float color;
out vec4 result;
void main() { result = vec4(color,0.,0.,1.); }`,
                topology: 'point-list',
                vertexCount: ROW_COUNT,
                colorAttachmentFormats: ['rgba8unorm'],
                bufferLayout: inputs.bufferLayout,
                shaderLayout: {
                  attributes: [{name: 'colorValue', location: 0, type: 'f32'}],
                  bindings: []
                }
              });
              return {
                encode: context => {
                  inputs.apply(model, context);
                  model.draw(context.renderPass);
                },
                destroy: () => model.destroy()
              };
            }
          }
        ];
      }
    });
    try {
      const warm = await measure(
        device,
        'scatterplot',
        () => {
          const compiled = graph.compile(device, {outputs: []});
          return {
            run: async gpuTiming =>
              (await compiled.runWithReport({inputs: {values}}, {gpuTiming})).report,
            destroy: () => compiled.destroy()
          };
        },
        annotate
      );
      expect(warm.draws + warm.dispatches).toBe(2);
      expect(warm.commandCompilations).toBe(0);
      expect(warm.pipelineCreations).toBe(0);
      expect(await firstPixel(output)).toEqual([128, 0, 0, 255]);
      const compiled = graph.compile(device, {outputs: []});
      const replacement = makeColumn(device);
      replacement.data[0].buffer.write(new Float32Array(ROW_COUNT).fill(2));
      try {
        const executable = compiled.instantiate({inputs: {values}});
        try {
          for (const input of [replacement, values, replacement]) {
            const {counts} = await captureGraphWork(device, () => {
              executable.rebind({inputs: {values: input}});
              executable.execute();
            });
            expect(counts).toMatchObject({
              commandCompilations: 0,
              pipelineCreations: 0,
              submissions: 1
            });
            expect(await firstPixel(output)).toEqual([
              input === replacement ? 255 : 128,
              0,
              0,
              255
            ]);
          }
        } finally {
          executable.destroy();
        }
      } finally {
        compiled.destroy();
        replacement.destroy();
      }
    } finally {
      output.destroy();
      values.destroy();
    }
  });
}

test('mixed residency counts one upload and one terminal readback', async ({skip, annotate}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'result', expression: 'values + 1'});
  const compiled = graph.compile(device, {
    outputs: {result: {type: 'vector', format: 'float32'}},
    outputLocations: {result: 'cpu'}
  });
  const values = new CPUVector({
    format: 'float32',
    data: [
      new CPUData({
        format: 'float32',
        length: ROW_COUNT,
        buffer: new Float32Array(ROW_COUNT).fill(2).buffer
      })
    ]
  });
  try {
    const {outputs, report} = await compiled.runWithReport({inputs: {values}});
    const summary = summarizeGraphReport(report);
    expect(summary).toMatchObject({uploadBytes: ROW_COUNT * 4, readbackBytes: ROW_COUNT * 4});
    expect(report.cpuReadbackCount).toBe(1);
    expect(report.uploadCount).toBe(1);
    expect(new Float32Array(outputs.result.data[0].buffer)).toEqual(
      new Float32Array(ROW_COUNT).fill(3)
    );
    await annotate(JSON.stringify({workload: 'mixed', backend: device.type, ...summary}));
  } finally {
    compiled.destroy();
  }
});
