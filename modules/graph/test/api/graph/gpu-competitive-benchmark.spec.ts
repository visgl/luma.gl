// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {test, expect, afterAll} from 'vitest';
import {Buffer, type Device, luma, Texture} from '@luma.gl/core/api';
import {WebGPUDevice, webgpuAdapter} from '@luma.gl/core/webgpu';
import {WebGLDevice, webgl2Adapter} from '@luma.gl/core/webgl';
import {
  QuadMesh,
  NodeMaterial,
  DataTexture,
  RenderTarget,
  HalfFloatType,
  RGBAFormat,
  NearestFilter,
  StorageBufferAttribute,
  WebGPUBackend,
  WebGPURenderer,
  REVISION
} from 'three/webgpu';
import {texture, Fn, instanceIndex, storage} from 'three/tsl';
import {
  GPUGraph,
  GPUData,
  GPUVector,
  gpuExpression,
  gpuCopy,
  gpuGroupAggregate,
  GPUIncrementalExecution,
  gpuDrawFullscreen,
  GPURenderInputs,
  GPUCommandGraph,
  GPUVisibilityWorkflow,
  DrawCommandBuffer
} from '@luma.gl/graph/api';
import {gpuTraceTimeWindow} from '@luma.gl/graph/gpu-trace';
import {gpuTimeSeriesEnvelope} from '@luma.gl/graph/gpu-timeseries';
import {GPUMatMul, GPUScan} from '@luma.gl/graph/gpu-primitives';
import {captureGraphWork} from './graph-performance';
import {makeScatter, ROW_COUNT} from './graph-scatter-fixture';
import {gpuModel, Model, type GPUModelProps, type EffectDefinition} from '@luma.gl/engine/api';
import {gpuEffects} from '@luma.gl/engine/effects';

type Case = {
  peakLiveTransientBytes?: number;
  name: string;
  run: () => unknown;
  verify: (frames: number) => Promise<void>;
  destroy: () => void;
};
function distribution(values: number[]) {
  const sorted = [...values].sort((left, right) => left - right);
  const percentile = (fraction: number) => sorted[Math.ceil(sorted.length * fraction) - 1];
  const mean = values.reduce((total, value) => total + value, 0) / values.length;
  return {
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    mean,
    deviation: Math.sqrt(
      values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length
    )
  };
}

async function drain(device: Device) {
  if (device instanceof WebGPUDevice) await device.handle.queue.onSubmittedWorkDone();
  else if (device instanceof WebGLDevice) device.gl.finish();
  else throw new Error('Expected a hardware API');
}

/** Serialize completion for latency, shuffle order every round and verify outside measurements. */
async function compare(
  device: Device,
  workload: string,
  factories: (() => Case | Promise<Case>)[]
) {
  const cases: Case[] = [];
  const samples: {host: number; wait: number; total: number}[][] = [];
  const setup: number[] = [];
  const cold: number[] = [];
  const warmup = 5;
  const rounds = 100;
  let seed = 4312;
  try {
    for (const create of factories) {
      await drain(device);
      const start = performance.now();
      const entry = await create();
      cases.push(entry);
      const ready = performance.now();
      setup.push(ready - start);
      await entry.run();
      await drain(device);
      cold.push(performance.now() - ready);
      await entry.verify(1);
      for (let frame = 1; frame < warmup; frame++) await entry.run();
      await drain(device);
      samples.push([]);
    }
    for (let round = 0; round < rounds; round++) {
      const order = cases.map((_, index) => index);
      for (let index = order.length - 1; index > 0; index--) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const next = Math.floor((seed / 2 ** 32) * (index + 1));
        [order[index], order[next]] = [order[next], order[index]];
      }
      for (const index of order) {
        const start = performance.now();
        await cases[index].run();
        const submitted = performance.now();
        await drain(device);
        const end = performance.now();
        samples[index].push({host: submitted - start, wait: end - submitted, total: end - start});
      }
    }
    for (const [index, entry] of cases.entries()) {
      await entry.verify(warmup + rounds);
      const rows = samples[index];
      const counters =
        entry.name.startsWith('Web') || entry.name.startsWith('Three')
          ? undefined
          : (await captureGraphWork(device, entry.run)).counts;
      if (entry.name.endsWith(' + gpuEffects')) {
        expect(counters).toMatchObject({submissions: 1, commandCompilations: 0});
      }
      if (workload === 'trace-analysis') {
        expect(counters).toMatchObject({
          commandCompilations: 0,
          bufferAllocations: 0,
          copyCommands: 0,
          submissions: 1,
          dispatches: entry.name === 'shared selection' ? 6 : 7
        });
      }
      if (workload === 'particle-update' && entry.name === 'GPUGraph') {
        expect(counters).toMatchObject({
          dispatches: 1,
          copyCommands: 0,
          deviceCopyBytes: 0,
          submissions: 1,
          bufferAllocations: 0
        });
        expect(entry.peakLiveTransientBytes).toBe(0);
      }
      if (device.type === 'webgpu' && entry.name === 'publish dirty slots') {
        expect(counters).toMatchObject({
          commandCompilations: 2,
          copyCommands: 2,
          deviceCopyBytes: 524288,
          submissions: 1
        });
      }
      console.info(
        'GRAPH_RESULT ' +
          JSON.stringify({
            workload,
            counters,
            peakLiveTransientBytes: entry.peakLiveTransientBytes,
            queueSpanPerFrame: await measureQueueSpan(device, entry),
            implementation: entry.name,
            api: device.type,
            adapter:
              device.info.renderer ||
              (device instanceof WebGPUDevice
                ? device.adapterInfo.vendor + ' ' + device.adapterInfo.architecture
                : 'unknown'),
            features:
              device instanceof WebGPUDevice ? Array.from(device.handle.features) : undefined,
            maxBufferSize: device.limits.maxBufferSize,
            browser: navigator.userAgent,
            rounds,
            setup: setup[index],
            cold: cold[index],
            host: distribution(rows.map(row => row.host)),
            wait: distribution(rows.map(row => row.wait)),
            latency: distribution(rows.map(row => row.total)),
            samples: rows
          })
      );
    }
  } finally {
    for (const entry of cases.reverse()) entry.destroy();
  }
}

const length = 1_000_000;
function verifyPositions(values: Float32Array, frames: number) {
  expect(values.length).toBe(length);
  expect(values.findIndex(value => value !== frames)).toBe(-1);
}

function graphParticles(device: WebGPUDevice): Case {
  const buffer = device.createBuffer({
    data: new Float32Array(length),
    usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
  });
  const positions = new GPUVector({
    name: 'positions',
    type: 'data',
    format: 'float32',
    ownsData: true,
    data: [new GPUData({buffer, format: 'float32', length})]
  });
  const graph = new GPUGraph({state: {positions: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'next', expression: 'positions + 1'});
  graph.add(gpuCopy, {input: 'next', target: 'positions'});
  const compiled = graph.compile(device, {outputs: []});
  const executable = compiled.instantiate({state: {positions}});
  return {
    name: 'GPUGraph',
    peakLiveTransientBytes: executable.inspect().memory.peakLiveTransientBytes,
    run: () => executable.execute(),
    verify: async frames => {
      const bytes = await buffer.readAsync();
      verifyPositions(new Float32Array(bytes.buffer, bytes.byteOffset, length), frames);
    },
    destroy() {
      executable.destroy();
      compiled.destroy();
      positions.destroy();
    }
  };
}

/** Hold workgroup width fixed across raw controls to isolate copy traffic. */
function nativeParticles(device: GPUDevice, copyBack = false, workgroupSize = 64): Case {
  const buffer = device.createBuffer({
    size: length * 4,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST
  });
  const scratch = copyBack
    ? device.createBuffer({
        size: length * 4,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
      })
    : undefined;
  const pipeline = device.createComputePipeline({
    layout: 'auto',
    compute: {
      module: device.createShaderModule({
        code: `
@group(0) @binding(0) var<storage,${copyBack ? 'read' : 'read_write'}> positions:array<f32>;
${copyBack ? '@group(0) @binding(1) var<storage,read_write> next:array<f32>;' : ''}
@compute @workgroup_size(${workgroupSize}) fn main(@builtin(global_invocation_id) id:vec3u){
  if(id.x<arrayLength(&positions)){ ${copyBack ? 'next' : 'positions'}[id.x]=positions[id.x]+1.; }
}`
      })
    }
  });
  const bindings = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      {binding: 0, resource: {buffer}},
      ...(scratch ? [{binding: 1, resource: {buffer: scratch}}] : [])
    ]
  });
  return {
    name: copyBack ? 'WebGPU copy-back 64' : `WebGPU in-place ${workgroupSize}`,
    run() {
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindings);
      pass.dispatchWorkgroups(Math.ceil(length / workgroupSize));
      pass.end();
      if (scratch) encoder.copyBufferToBuffer(scratch, 0, buffer, 0, length * 4);
      device.queue.submit([encoder.finish()]);
    },
    async verify(frames) {
      const staging = device.createBuffer({
        size: length * 4,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
      });
      try {
        const encoder = device.createCommandEncoder();
        encoder.copyBufferToBuffer(buffer, 0, staging, 0, length * 4);
        device.queue.submit([encoder.finish()]);
        await staging.mapAsync(GPUMapMode.READ);
        verifyPositions(new Float32Array(staging.getMappedRange()), frames);
      } finally {
        staging.destroy();
      }
    },
    destroy: () => {
      scratch?.destroy();
      buffer.destroy();
    }
  };
}

async function createThreeRenderer(device: GPUDevice) {
  const renderer = new WebGPURenderer({device});
  await renderer.init();
  // Only the supplied queue is drained and timestamped. Reject a backend fallback.
  const backend = renderer.backend;
  if (!(backend instanceof WebGPUBackend) || !('device' in backend) || backend.device !== device) {
    renderer.dispose();
    throw new Error('Three.js must use the benchmark WebGPU device');
  }
  return renderer;
}

async function threeParticles(device: GPUDevice): Promise<Case> {
  const renderer = await createThreeRenderer(device);
  const attribute = new StorageBufferAttribute(new Float32Array(length), 1);
  const values = storage(attribute, 'float', length);
  const compute = Fn(() => {
    values.element(instanceIndex).addAssign(1);
  })().compute(length, [256]);
  return {
    name: 'Three TSL r' + REVISION,
    run: () => renderer.compute(compute),
    async verify(frames) {
      verifyPositions(new Float32Array(await renderer.getArrayBufferAsync(attribute)), frames);
    },
    destroy() {
      compute.dispose();
      renderer.dispose();
    }
  };
}

test('one million particle coordinates', async ({skip}) => {
  const device = await getBenchmarkWebGPUDevice();
  if (!(device instanceof WebGPUDevice)) return skip();
  await compare(device, 'particle-update', [
    () => graphParticles(device),
    () => nativeParticles(device.handle),
    () => nativeParticles(device.handle, false, 256),
    () => nativeParticles(device.handle, true),
    () => threeParticles(device.handle)
  ]);
}, 120000);

const devices = new Map<string, Promise<Device>>();
function createBenchmarkDevice(type: 'webgl' | 'webgpu') {
  let pending = devices.get(type);
  if (!pending) {
    pending = luma.createDevice({
      type,
      adapters: [webgpuAdapter, webgl2Adapter],
      debug: false,
      optionalFeatures: type === 'webgpu' ? ['timestamp-query'] : [],
      createCanvasContext: {canvas: new OffscreenCanvas(64, 64)}
    });
    devices.set(type, pending);
  }
  return pending;
}
async function getBenchmarkWebGPUDevice() {
  return navigator.gpu && (await navigator.gpu.requestAdapter())
    ? createBenchmarkDevice('webgpu')
    : null;
}
async function getBenchmarkWebGLDevice() {
  return createBenchmarkDevice('webgl');
}
afterAll(async () => {
  for (const pending of devices.values()) (await pending).destroy();
});

/** Compare query invalidation, partial reuse and retained output publication. */
function stream(device: Device, full: boolean, retained = false): Case {
  const rows = 65536;
  const batches = Array.from({length: 8}, (_, index) => ({
    id: String(index),
    revision: 0,
    data: new GPUData({
      format: 'uint32',
      length: rows,
      buffer: device.createBuffer({
        data: new Uint32Array(rows).fill(index),
        usage: Buffer.COPY_SRC | Buffer.COPY_DST
      })
    })
  }));
  const destination = batches.map(
    () =>
      new GPUData({
        format: 'uint32',
        length: rows,
        buffer: device.createBuffer({
          byteLength: 4 * rows,
          usage: Buffer.COPY_DST | Buffer.COPY_SRC
        })
      })
  );
  const execution = new GPUIncrementalExecution<GPUData<'uint32'>, GPUData<'uint32'>>(device, {
    createPartial(data, {graph, createData}) {
      const partial = createData('uint32', rows);
      graph.add({
        command: 'copyRows',
        id: 'copy',
        source: graph.importGPUData('input', data),
        destination: graph.importGPUData('cached', partial)
      });
      return partial;
    },
    merge(partials, graph, changedIndices) {
      for (const index of retained ? changedIndices : partials.keys()) {
        const data = partials[index];
        graph.add({
          id: 'publish' + index,
          command: 'copyRows',
          source: graph.importGPUData('source' + index, data),
          destination: graph.importGPUData('target' + index, destination[index])
        });
      }
    }
  });
  let frame = 0;
  return {
    name: full ? 'invalidate all' : retained ? 'publish dirty slots' : 'one dirty batch',
    run() {
      frame++;
      batches[0].revision++;
      batches[0].data.buffer.write(new Uint32Array([frame]));
      execution.update(batches, full ? frame : 0);
    },
    async verify(frames) {
      for (const [index, data] of destination.entries()) {
        const bytes = await data.buffer.readAsync();
        const values = new Uint32Array(bytes.buffer, bytes.byteOffset, rows);
        expect(values[0]).toBe(index || frames);
        expect(values.subarray(1).every(value => value === index)).toBe(true);
      }
    },
    destroy() {
      execution.destroy();
      for (const batch of batches) batch.data.destroy();
      for (const data of destination) data.destroy();
    }
  };
}
for (const [backend, getDevice] of [
  ['webgpu', getBenchmarkWebGPUDevice],
  ['webgl', getBenchmarkWebGLDevice]
] as const) {
  test(backend + ' streaming 8 batches', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    await compare(device, 'streaming', [
      () => stream(device, true),
      () => stream(device, false),
      () => stream(device, false, true)
    ]);
  }, 120000);
}

const side = 512;
const format = 'rgba16float';
async function verifyHDR(device: GPUDevice, texture: GPUTexture) {
  const staging = device.createBuffer({
    size: side * side * 8,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
  });
  try {
    const encoder = device.createCommandEncoder();
    encoder.copyTextureToBuffer({texture}, {buffer: staging, bytesPerRow: side * 8}, [side, side]);
    device.queue.submit([encoder.finish()]);
    await staging.mapAsync(GPUMapMode.READ);
    // 4.0 / 2 / 2 / 2 = 0.5 in binary16.
    expect(new Uint16Array(staging.getMappedRange()).every(value => value === 0x3800)).toBe(true);
  } finally {
    staging.destroy();
  }
}
const pixels = new Uint16Array(side * side * 4).fill(0x4400);
function graphHDR(device: WebGPUDevice): Case {
  const image = device.createTexture({
    width: side,
    height: side,
    format,
    data: pixels,
    usage: Texture.SAMPLE | Texture.COPY_DST
  });
  const result = device.createTexture({
    width: side,
    height: side,
    format,
    usage: Texture.RENDER | Texture.COPY_SRC | Texture.SAMPLE
  });
  const graph = new GPUGraph({inputs: {image: {type: 'texture', format}}});
  for (const [input, output] of [
    ['image', 'first'],
    ['first', 'second'],
    ['second', 'result']
  ]) {
    graph.add(gpuDrawFullscreen, {
      inputs: {imageTexture: input},
      samplers: {imageSampler: {}},
      output,
      outputDescriptor: {type: 'texture', format, extent: {like: input}},
      fragmentSource:
        'fn shade(uv:vec2f)->vec4f{return textureSample(imageTexture,imageSampler,uv)*0.5;}'
    });
  }
  const compiled = graph.compile(device, {outputs: ['result']});
  const executable = compiled.instantiate({inputs: {image}, outputTargets: {result}});
  return {
    name: 'GPUGraph',
    peakLiveTransientBytes: executable.inspect().memory.peakLiveTransientBytes,
    run: () => executable.execute(),
    verify: () => verifyHDR(device.handle, result.handle),
    destroy() {
      executable.destroy();
      compiled.destroy();
      image.destroy();
      result.destroy();
    }
  };
}
const hdrShader = `
  @group(0) @binding(0) var image:texture_2d<f32>;
  @group(0) @binding(1) var imageSampler:sampler;
  @vertex fn vertexMain(@builtin(vertex_index) index:u32)->@builtin(position) vec4f{
    return vec4f(array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3))[index],0,1);
  }
  @fragment fn fragmentMain(@builtin(position) point:vec4f)->@location(0) vec4f{
    return textureSample(image,imageSampler,point.xy/vec2f(textureDimensions(image)))*0.5;
  }`;

/** The same three halvings with a Model draw and two engine postprocessing passes. */
function sceneHDR(device: WebGPUDevice, nativeDraw = false): Case {
  const graph = new GPUCommandGraph(device);
  const descriptor = {
    width: side,
    height: side,
    format,
    usage: Texture.SAMPLE | Texture.RENDER
  } as const;
  const image = device.createTexture({
    ...descriptor,
    data: pixels,
    usage: Texture.SAMPLE | Texture.COPY_DST
  });
  const result = device.createTexture({...descriptor, usage: Texture.RENDER | Texture.COPY_SRC});
  const source = graph.importTexture({...descriptor, id: 'image', usage: Texture.SAMPLE}, image);
  const output = graph.createTextureView(
    graph.importTexture({...descriptor, id: 'result', usage: Texture.RENDER}, result)
  );
  const color = graph.createTextureView(
    graph.createTransientTexture({...descriptor, id: 'capture'})
  );
  const sampler = device.createSampler({});
  const shader = {
    source: hdrShader,
    topology: 'triangle-list',
    shaderLayout: {
      attributes: [],
      bindings: [
        {name: 'image', type: 'texture', location: 0, group: 0},
        {name: 'imageSampler', type: 'sampler', location: 1, group: 0}
      ]
    }
  } satisfies GPUModelProps;
  const bindings = {textures: {image: {source}}, samplers: {imageSampler: sampler}};
  if (nativeDraw) {
    graph.add(gpuModel(shader), {
      id: 'capture-hdr',
      ...bindings,
      draw: {vertexCount: 3},
      colors: [{output: color}]
    });
  } else {
    const inputs = new GPURenderInputs(bindings);
    graph.addRenderPass({
      id: 'capture-hdr',
      inputs,
      attachments: {colorAttachments: [color]},
      compile: () =>
        Model.createRenderExecutable(device, inputs, {
          ...shader,
          vertexCount: 3,
          colorAttachmentFormats: [format]
        })
    });
  }
  const halve: EffectDefinition = {
    name: 'halve',
    resources: {},
    passes: [
      {
        kind: 'fullscreen',
        output: 'previous',
        shaderPass: {
          name: 'halve',
          source: /* wgsl */ `
            fn halve_sampleColor(
              sourceTexture: texture_2d<f32>, sourceTextureSampler: sampler,
              texSize: vec2f, texCoord: vec2f
            ) -> vec4f {
              return textureSample(sourceTexture, sourceTextureSampler, texCoord) * 0.5;
            }`,
          passes: [{sampler: true}]
        }
      }
    ]
  };
  graph.add(gpuEffects, {id: 'finish', input: color, output, effects: [halve, halve]});
  const compiled = graph.compile();
  return {
    name: nativeDraw ? 'gpuModel + gpuEffects' : 'Model + gpuEffects',
    peakLiveTransientBytes: compiled.stats.peakLiveTransientBytes,
    run() {
      compiled.encode(device.commandEncoder, {parameters: undefined});
      device.submit();
    },
    verify: () => verifyHDR(device.handle, result.handle),
    destroy() {
      compiled.destroy();
      sampler.destroy();
      image.destroy();
      result.destroy();
    }
  };
}

function nativeHDR(device: GPUDevice): Case {
  const textures = Array.from({length: 4}, () =>
    device.createTexture({
      size: [side, side],
      format,
      usage:
        GPUTextureUsage.RENDER_ATTACHMENT |
        GPUTextureUsage.COPY_SRC |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST
    })
  );
  device.queue.writeTexture({texture: textures[0]}, pixels, {bytesPerRow: side * 8}, [side, side]);
  const views = textures.map(texture => texture.createView());
  const module = device.createShaderModule({code: hdrShader});
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: {module},
    fragment: {module, targets: [{format}]}
  });
  const sampler = device.createSampler();
  const groups = views.slice(0, 3).map(resource =>
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {binding: 0, resource},
        {binding: 1, resource: sampler}
      ]
    })
  );
  return {
    name: 'WebGPU',
    run() {
      const encoder = device.createCommandEncoder();
      groups.forEach((group, index) => {
        const pass = encoder.beginRenderPass({
          colorAttachments: [{view: views[index + 1], loadOp: 'clear', storeOp: 'store'}]
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, group);
        pass.draw(3);
        pass.end();
      });
      device.queue.submit([encoder.finish()]);
    },
    verify: () => verifyHDR(device, textures[3]),
    destroy() {
      for (const texture of textures) texture.destroy();
    }
  };
}
async function threeHDR(device: GPUDevice): Promise<Case> {
  const renderer = await createThreeRenderer(device);
  const image = new DataTexture(pixels, side, side, RGBAFormat, HalfFloatType);
  image.needsUpdate = true;
  const targets = Array.from(
    {length: 3},
    () =>
      new RenderTarget(side, side, {
        type: HalfFloatType,
        depthBuffer: false,
        minFilter: NearestFilter,
        magFilter: NearestFilter
      })
  );
  const passes = targets.map((target, index) => {
    const material = new NodeMaterial();
    material.fragmentNode = texture(index ? targets[index - 1].texture : image).mul(0.5);
    return {quad: new QuadMesh(material), target, material};
  });
  return {
    name: 'Three TSL r' + REVISION,
    run() {
      for (const {quad, target} of passes) {
        renderer.setRenderTarget(target);
        quad.render(renderer);
      }
      renderer.setRenderTarget(null);
    },
    async verify() {
      const data = await renderer.readRenderTargetPixelsAsync(targets[2], 0, 0, side, side);
      expect(
        new Uint16Array(data.buffer, data.byteOffset, side * side * 4).every(
          value => value === 0x3800
        )
      ).toBe(true);
    },
    destroy() {
      for (const {material, target} of passes) {
        material.dispose();
        target.dispose();
      }
      image.dispose();
      renderer.dispose();
    }
  };
}

test('three HDR passes', async ({skip}) => {
  const device = await getBenchmarkWebGPUDevice();
  if (!(device instanceof WebGPUDevice)) return skip();
  await compare(device, 'HDR', [
    () => graphHDR(device),
    () => sceneHDR(device),
    () => sceneHDR(device, true),
    () => nativeHDR(device.handle),
    () => threeHDR(device.handle)
  ]);
}, 120000);

function verifyScatter(pixels: Uint8Array) {
  const expected = [128, 0, 0, 255];
  expect(pixels.length).toBe(ROW_COUNT * 4);
  expect(
    pixels.findIndex((value, index) => value !== expected[index % 4]),
    'first mismatched scatter channel'
  ).toBe(-1);
}

function scatter(device: Device, persistent: boolean): Case {
  const {graph, values, output} = makeScatter(device);
  const compiled = graph.compile(device, {outputs: []});
  const bindings = {inputs: {values}};
  const executable = persistent ? compiled.instantiate(bindings) : undefined;
  return {
    peakLiveTransientBytes: executable?.inspect().memory.peakLiveTransientBytes,
    name: persistent ? 'persistent' : 'cached invocation',
    run: () => (executable ? executable.execute() : compiled.run(bindings)),
    async verify() {
      const readback = device.createBuffer({
        byteLength: ROW_COUNT * 4,
        usage: Buffer.MAP_READ | Buffer.COPY_DST
      });
      try {
        output.readBuffer(
          {width: output.width, height: output.height, depthOrArrayLayers: 1},
          readback
        );
        verifyScatter(await readback.readAsync());
      } finally {
        readback.destroy();
      }
    },
    destroy() {
      executable?.destroy();
      compiled.destroy();
      values.destroy();
      output.destroy();
    }
  };
}
for (const [backend, getDevice] of [
  ['webgpu', getBenchmarkWebGPUDevice],
  ['webgl', getBenchmarkWebGLDevice]
] as const) {
  test(backend + ' compute and draw', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    await compare(device, 'scatterplot', [
      () => scatter(device, false),
      () => scatter(device, true),
      ...(device instanceof WebGLDevice ? [() => nativeScatter(device)] : [])
    ]);
  }, 120000);
}

/** Two implementations of the same spatial selection, with and without an indirect draw. */
function spatial(device: WebGPUDevice, draw: boolean, generate: boolean): Case {
  const graph = new GPUCommandGraph(device, {id: 'spatial'});
  const width = 256;
  const rows = width * width;
  const identifiers = Uint32Array.from({length: rows}, (_, index) => index);
  const included = (index: number) => index % width < 128 && Math.floor(index / width) < 128;
  const expected = identifiers.filter(included);
  const buffers: Buffer[] = [];
  function makeView(id: string, data: Uint32Array) {
    const buffer = device.createBuffer({
      data,
      usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
    });
    buffers.push(buffer);
    const handle = graph.importBuffer(
      {id, byteLength: buffer.byteLength, usage: buffer.usage},
      buffer
    );
    return {buffer, view: graph.createDataView(handle, {format: 'uint32', length: rows})};
  }
  const coordinates = makeView('coordinates', identifiers);
  const flags = makeView('mask', new Uint32Array(rows));
  const output = makeView('visible', new Uint32Array(rows));
  const commands = new DrawCommandBuffer(device, {
    type: 'draw',
    commands: [{instanceCount: 0, vertexCount: 1}]
  });
  const count = graph.importGPUData('count', commands.getInstanceCountData(0));
  graph.add({
    id: 'bounds',
    command: 'dispatch',
    workgroups: [rows / 256, 1, 1],
    bindings: [
      {name: 'coordinates', buffer: coordinates.view, usage: 'storage-read'},
      {name: 'flags', buffer: flags.view, usage: 'storage-write'}
    ],
    source: `@group(0) @binding(0) var<storage,read> coordinates:array<u32>;
    @group(0) @binding(1) var<storage,read_write> flags:array<u32>;
    @compute @workgroup_size(256) fn main(@builtin(global_invocation_id) index:vec3u){
      let point=coordinates[index.x];
      flags[index.x]=select(0u,1u,point%256u<128u && point/256u<128u);
    }`
  });
  graph.add(
    new GPUVisibilityWorkflow({
      predicates: [{kind: 'bounds', mask: flags.view}],
      sourceIds: generate ? undefined : coordinates.view,
      output: output.view,
      count
    })
  );
  const compiled = graph.compile();
  const target = draw
    ? device.createTexture({
        width,
        height: width,
        format: 'rgba8unorm',
        usage: Texture.RENDER | Texture.COPY_SRC
      })
    : undefined;
  const framebuffer = target
    ? device.createFramebuffer({
        width,
        height: width,
        colorAttachments: [target],
        depthStencilAttachment: null
      })
    : undefined;
  const model = draw
    ? new Model(device, {
        topology: 'point-list',
        vertexCount: 1,
        colorAttachmentFormats: ['rgba8unorm'],
        bindings: {visible: output.buffer},
        source: `@group(0) @binding(0) var<storage,read> visible:array<u32>;
    @vertex fn vertexMain(@builtin(instance_index) index:u32)->@builtin(position) vec4f{
      let point=visible[index];
      return vec4f((vec2f(f32(point%256u),f32(point/256u))+0.5)/128.0-1.0,0.,1.);
    }
    @fragment fn fragmentMain()->@location(0) vec4f{return vec4f(1.,0.,0.,1.);}`
      })
    : undefined;
  return {
    peakLiveTransientBytes: compiled.stats.peakLiveTransientBytes,
    name: generate ? 'generate IDs' : 'resident IDs',
    run() {
      const encoder = device.createCommandEncoder();
      compiled.encode(encoder, {parameters: undefined});
      if (model && framebuffer) {
        const pass = encoder.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 1]});
        pass.setPipeline(model.pipeline);
        pass.setBindings({visible: output.buffer});
        commands.draw(pass, 0);
        pass.end();
      }
      device.submit(encoder.finish());
    },
    async verify() {
      const bytes = await commands.buffer.readAsync();
      expect(new Uint32Array(bytes.buffer, bytes.byteOffset, 4)[1]).toBe(expected.length);
      const result = await output.buffer.readAsync();
      expect(
        new Uint32Array(result.buffer, result.byteOffset, expected.length).every(
          (value, index) => value === expected[index]
        )
      ).toBe(true);
      if (target) {
        const read = device.createBuffer({
          byteLength: rows * 4,
          usage: Buffer.MAP_READ | Buffer.COPY_DST
        });
        try {
          target.readBuffer({width, height: width}, read);
          const pixels = await read.readAsync();
          // WebGPU copies from the top row, whereas the vertex shader starts at y = -1.
          expect(pixels.length).toBe(rows * 4);
          expect(
            pixels.findIndex((value, offset) => {
              const channel = offset % 4;
              if (channel === 3) return value !== 255;
              const pixel = Math.floor(offset / 4);
              const point = (width - 1 - Math.floor(pixel / width)) * width + (pixel % width);
              return value !== (channel === 0 && included(point) ? 255 : 0);
            }),
            'first mismatched scene channel'
          ).toBe(-1);
        } finally {
          read.destroy();
        }
      }
    },
    destroy() {
      model?.destroy();
      framebuffer?.destroy();
      target?.destroy();
      compiled.destroy();
      commands.destroy();
      for (const buffer of buffers) buffer.destroy();
    }
  };
}
for (const draw of [false, true]) {
  const workload = draw ? 'indirect-scene' : 'spatial-selection';
  test(workload, async ({skip}) => {
    const device = await getBenchmarkWebGPUDevice();
    if (!(device instanceof WebGPUDevice)) return skip();
    await compare(device, workload, [
      () => spatial(device, draw, false),
      () => spatial(device, draw, true)
    ]);
  }, 120000);
}

/** Same two stages as the WebGL graph, keeping the intermediate on device. */
function nativeScatter(device: WebGLDevice): Case {
  const gl = device.gl;
  const width = 64;
  const rows = width * width;
  function program(feedback: boolean) {
    const linked = gl.createProgram()!;
    function attach(type: number, source: string) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, '#version 300 es\n' + source);
      gl.compileShader(shader);
      gl.attachShader(linked, shader);
      gl.deleteShader(shader);
    }
    attach(
      gl.VERTEX_SHADER,
      `layout(location=0) in float value;
    out float color;
    void main(){
      color=${feedback ? 'value * 0.5' : 'value'};
      gl_Position=vec4((vec2(gl_VertexID%64,gl_VertexID/64)+0.5)/32.0-1.0,0.,1.);
      gl_PointSize=1.;
    }`
    );
    attach(
      gl.FRAGMENT_SHADER,
      'precision highp float; in float color; out vec4 pixel; void main(){pixel=vec4(color,0.,0.,1.);}'
    );
    if (feedback) gl.transformFeedbackVaryings(linked, ['color'], gl.SEPARATE_ATTRIBS);
    gl.linkProgram(linked);
    if (!gl.getProgramParameter(linked, gl.LINK_STATUS))
      throw new Error(String(gl.getProgramInfoLog(linked)));
    return linked;
  }
  const compute = program(true);
  const draw = program(false);
  const target = gl.createFramebuffer();
  const image = gl.createTexture();
  const feedback = gl.createTransformFeedback();
  const buffers = [gl.createBuffer(), gl.createBuffer()];
  device.pushState();
  const arrays = buffers.map((buffer, index) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rows).fill(index ? 0 : 1), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
    return array;
  });
  gl.bindVertexArray(null);
  gl.bindTexture(gl.TEXTURE_2D, image);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, width);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
  device.popState();
  return {
    name: 'WebGL transform feedback',
    run() {
      device.pushState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, width, width);
      gl.useProgram(compute);
      gl.bindVertexArray(arrays[0]);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffers[1]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS, 0, rows);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      gl.useProgram(draw);
      gl.bindVertexArray(arrays[1]);
      gl.drawArrays(gl.POINTS, 0, rows);
      gl.bindVertexArray(null);
      device.popState();
    },
    async verify() {
      const pixels = new Uint8Array(rows * 4);
      device.pushState();
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.readPixels(0, 0, width, width, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      device.popState();
      verifyScatter(pixels);
      expect(gl.getError()).toBe(gl.NO_ERROR);
    },
    destroy() {
      gl.deleteProgram(compute);
      gl.deleteProgram(draw);
      gl.deleteTexture(image);
      gl.deleteFramebuffer(target);
      gl.deleteTransformFeedback(feedback);
      arrays.forEach(array => gl.deleteVertexArray(array));
      buffers.forEach(buffer => gl.deleteBuffer(buffer));
    }
  };
}

/** Separate WebGPU clock probe. Includes inter-submit gaps and marker overhead. */
async function measureQueueSpan(device: Device, entry: Case) {
  if (!(device instanceof WebGPUDevice) || !device.handle.features.has('timestamp-query'))
    return undefined;
  const gpu = device.handle;
  const marker = gpu.createComputePipeline({
    layout: 'auto',
    compute: {module: gpu.createShaderModule({code: '@compute @workgroup_size(1) fn main(){}'})}
  });
  function mark(encoder: GPUCommandEncoder, timestampWrites: GPUComputePassTimestampWrites) {
    const pass = encoder.beginComputePass({timestampWrites});
    pass.setPipeline(marker);
    pass.dispatchWorkgroups(1);
    pass.end();
  }
  const queries = gpu.createQuerySet({type: 'timestamp', count: 2});
  const resolved = gpu.createBuffer({
    size: 16,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC
  });
  const readback = gpu.createBuffer({
    size: 16,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
  });
  const frames = 10;
  try {
    await drain(device);
    const start = gpu.createCommandEncoder();
    mark(start, {querySet: queries, endOfPassWriteIndex: 0});
    gpu.queue.submit([start.finish()]);
    for (let frame = 0; frame < frames; frame++) await entry.run();
    const end = gpu.createCommandEncoder();
    mark(end, {querySet: queries, beginningOfPassWriteIndex: 1});
    end.resolveQuerySet(queries, 0, 2, resolved, 0);
    end.copyBufferToBuffer(resolved, 0, readback, 0, 16);
    gpu.queue.submit([end.finish()]);
    await readback.mapAsync(GPUMapMode.READ);
    const [first, last] = new BigUint64Array(readback.getMappedRange());
    return first > 0n && last > first ? Number(last - first) / 1e6 / frames : undefined;
  } finally {
    readback.destroy();
    resolved.destroy();
    queries.destroy();
  }
}

/** Rectangular edge tiles and exactly representable operands expose indexing mistakes. */
function denseProduct(device: WebGPUDevice, native: boolean): Case {
  const rows = 127;
  const inner = 129;
  const columns = 131;
  const left = Float32Array.from({length: rows * inner}, (_, index) => ((index * 7) % 17) - 8);
  const right = Float32Array.from({length: inner * columns}, (_, index) => ((index * 5) % 13) - 6);
  const resources = [left, right, new Float32Array(rows * columns)].map(data =>
    device.createBuffer({data, usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST})
  );
  let executable: ReturnType<GPUCommandGraph['compile']> | undefined;
  let run: () => void;
  if (native) {
    const backend = device.handle;
    const pipeline = backend.createComputePipeline({
      layout: 'auto',
      compute: {
        module: backend.createShaderModule({
          code: `
@group(0) @binding(0) var<storage, read> left: array<f32>;
@group(0) @binding(1) var<storage, read> right: array<f32>;
@group(0) @binding(2) var<storage, read_write> result: array<f32>;
var<workgroup> tileLeft: array<array<f32, 16>, 16>;
var<workgroup> tileRight: array<array<f32, 16>, 16>;
@compute @workgroup_size(16, 16)
fn main(@builtin(global_invocation_id) position: vec3u, @builtin(local_invocation_id) lane: vec3u) {
  var sum = 0.0;
  for (var start = 0u; start < ${inner}u; start += 16u) {
    var a = 0.0;
    var b = 0.0;
    if (position.y < ${rows}u && start + lane.x < ${inner}u) {
      a = left[position.y * ${inner}u + start + lane.x];
    }
    if (position.x < ${columns}u && start + lane.y < ${inner}u) {
      b = right[(start + lane.y) * ${columns}u + position.x];
    }
    tileLeft[lane.y][lane.x] = a;
    tileRight[lane.y][lane.x] = b;
    workgroupBarrier();
    for (var offset = 0u; offset < 16u; offset++) {
      sum += tileLeft[lane.y][offset] * tileRight[offset][lane.x];
    }
    workgroupBarrier();
  }
  if (position.x < ${columns}u && position.y < ${rows}u) {
    result[position.y * ${columns}u + position.x] = sum;
  }
}`
        })
      }
    });
    const group = backend.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: resources.map((buffer, binding) => ({binding, resource: {buffer: buffer.handle}}))
    });
    run = () => {
      const encoder = backend.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(Math.ceil(columns / 16), Math.ceil(rows / 16));
      pass.end();
      backend.queue.submit([encoder.finish()]);
    };
  } else {
    const graph = new GPUCommandGraph(device);
    const views = resources.map((buffer, index) =>
      graph.createDataView(
        graph.importBuffer(
          {id: 'matrix-' + index, usage: buffer.usage, byteLength: buffer.byteLength},
          buffer
        ),
        {
          format: 'float32',
          length: buffer.byteLength / 4
        }
      )
    );
    graph.add(
      new GPUMatMul({
        left: views[0],
        right: views[1],
        output: views[2],
        m: rows,
        k: inner,
        n: columns
      })
    );
    const compiled = graph.compile();
    executable = compiled;
    run = () => {
      const encoder = device.createCommandEncoder();
      try {
        compiled.encode(encoder, {parameters: undefined});
        device.submit(encoder.finish());
      } finally {
        encoder.destroy();
      }
    };
  }
  return {
    name: native ? 'WebGPU tiled 16x16' : 'GPUMatMul',
    run,
    peakLiveTransientBytes: executable?.stats.peakLiveTransientBytes,
    async verify() {
      const bytes = await resources[2].readAsync();
      const product = new Float32Array(bytes.buffer, bytes.byteOffset, rows * columns);
      for (let index = 0; index < product.length; index++) {
        const row = Math.floor(index / columns);
        const column = index % columns;
        let expected = 0;
        for (let offset = 0; offset < inner; offset++) {
          expected += left[row * inner + offset] * right[offset * columns + column];
        }
        if (product[index] !== expected) throw new Error('Incorrect product at ' + index);
      }
    },
    destroy() {
      executable?.destroy();
      for (const buffer of resources) buffer.destroy();
    }
  };
}

test('dense matrix product with partial tiles', async ({skip}) => {
  const device = await getBenchmarkWebGPUDevice();
  if (!(device instanceof WebGPUDevice)) return skip();
  await compare(device, 'dense-product', [
    () => denseProduct(device, true),
    () => denseProduct(device, false)
  ]);
}, 120000);

/** Compare exclusive uint32 scans over the same resident input, including integer wraparound. */
function prefixScan(device: WebGPUDevice, native: boolean): Case {
  const count = 256 * 256;
  const values = Uint32Array.from({length: count}, (_, index) =>
    index % 257 === 0 ? 0xffffffff : index % 11
  );
  const input = device.createBuffer({data: values, usage: Buffer.STORAGE | Buffer.COPY_DST});
  const output = device.createBuffer({
    byteLength: values.byteLength,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  let executable: ReturnType<GPUCommandGraph['compile']> | undefined;
  let totals: GPUBuffer | undefined;
  let run: () => void;
  if (native) {
    const backend = device.handle;
    totals = backend.createBuffer({size: 256 * 4, usage: GPUBufferUsage.STORAGE});
    const module = backend.createShaderModule({
      code: `
@group(0) @binding(0) var<storage, read> source: array<u32>;
@group(0) @binding(1) var<storage, read_write> result: array<u32>;
@group(0) @binding(2) var<storage, read_write> blocks: array<u32>;
var<workgroup> sums: array<u32, 256>;
fn exclusive(value: u32, lane: u32) -> u32 {
  sums[lane] = value;
  workgroupBarrier();
  for (var stride = 1u; stride < 256u; stride *= 2u) {
    var prior = 0u;
    if (lane >= stride) { prior = sums[lane - stride]; }
    workgroupBarrier();
    sums[lane] += prior;
    workgroupBarrier();
  }
  return sums[lane] - value;
}
@compute @workgroup_size(256) fn localScan(@builtin(global_invocation_id) position: vec3u,
    @builtin(local_invocation_index) lane: u32) {
  result[position.x] = exclusive(source[position.x], lane);
  if (lane == 255u) { blocks[position.x / 256u] = sums[lane]; }
}
@compute @workgroup_size(256) fn blockScan(@builtin(local_invocation_index) lane: u32) {
  blocks[lane] = exclusive(blocks[lane], lane);
}
@compute @workgroup_size(256) fn scatterOffsets(@builtin(global_invocation_id) position: vec3u) {
  result[position.x] += blocks[position.x / 256u];
}`
    });
    const buffers = [input.handle, output.handle, totals];
    const passes = ['localScan', 'blockScan', 'scatterOffsets'].map((entryPoint, index) => {
      const pipeline = backend.createComputePipeline({
        layout: 'auto',
        compute: {module, entryPoint}
      });
      const bindings = index === 0 ? [0, 1, 2] : index === 1 ? [2] : [1, 2];
      const group = backend.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: bindings.map(binding => ({binding, resource: {buffer: buffers[binding]}}))
      });
      return {pipeline, group, groups: index === 1 ? 1 : 256};
    });
    run = () => {
      const encoder = backend.createCommandEncoder();
      const pass = encoder.beginComputePass();
      for (const {pipeline, group, groups} of passes) {
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, group);
        pass.dispatchWorkgroups(groups);
      }
      pass.end();
      backend.queue.submit([encoder.finish()]);
    };
  } else {
    const graph = new GPUCommandGraph(device);
    const views = [input, output].map((buffer, index) =>
      graph.createDataView(
        graph.importBuffer(
          {id: 'scan-' + index, byteLength: buffer.byteLength, usage: buffer.usage},
          buffer
        ),
        {format: 'uint32', length: count}
      )
    );
    graph.add(new GPUScan({input: views[0], output: views[1], mode: 'exclusive'}));
    const compiled = graph.compile();
    executable = compiled;
    run = () => {
      const encoder = device.createCommandEncoder();
      try {
        compiled.encode(encoder, {parameters: undefined});
        device.submit(encoder.finish());
      } finally {
        encoder.destroy();
      }
    };
  }
  return {
    name: native ? 'WebGPU three dispatch scan' : 'GPUScan',
    run,
    peakLiveTransientBytes: executable?.stats.peakLiveTransientBytes ?? 1024,
    async verify() {
      const bytes = await output.readAsync();
      const actual = new Uint32Array(bytes.buffer, bytes.byteOffset, count);
      let sum = 0;
      for (let index = 0; index < count; index++) {
        if (actual[index] !== sum) throw new Error('Incorrect prefix at ' + index);
        sum = (sum + values[index]) >>> 0;
      }
    },
    destroy() {
      executable?.destroy();
      totals?.destroy();
      input.destroy();
      output.destroy();
    }
  };
}

test('exclusive prefix scan over 65536 words', async ({skip}) => {
  const device = await getBenchmarkWebGPUDevice();
  if (!(device instanceof WebGPUDevice)) return skip();
  await compare(device, 'prefix-scan', [
    () => prefixScan(device, true),
    () => prefixScan(device, false)
  ]);
}, 120000);

/** Same GPU-resident analytics job with one shared selection or two independent selections. */
function traceAnalysis(device: Device, shared: boolean): Case {
  const rows = 65536;
  const bins = 256;
  const groupCount = 16;
  const starts = Float32Array.from({length: rows}, (_, index) => index);
  const durations = Float32Array.from(starts, value => value % 13);
  const groups = Uint32Array.from(starts, value => value % groupCount);
  const window = Float32Array.of(1003, rows - 999);
  const expectedTotals = new Float32Array(groupCount);
  const expectedCoverage = new Uint32Array(bins * 2);
  const expectedSpans = new Float32Array(bins);
  const minima = new Float32Array(bins).fill(Infinity);
  const maxima = new Float32Array(bins).fill(-Infinity);
  for (let index = 0; index < rows; index++) {
    const duration = durations[index];
    if (!duration || starts[index] >= window[1] || starts[index] + duration <= window[0]) continue;
    const bin = Math.floor((index * bins) / rows);
    expectedTotals[groups[index]] += duration;
    expectedCoverage[bin * 2]++;
    minima[bin] = Math.min(minima[bin], duration);
    maxima[bin] = Math.max(maxima[bin], duration);
    expectedSpans[bin] = maxima[bin] - minima[bin];
  }
  function column<Format extends 'uint32' | 'float32' | 'uint32x2'>(
    name: string,
    format: Format,
    data: Float32Array | Uint32Array
  ) {
    const buffer = device.createBuffer({data, usage: Buffer.STORAGE | Buffer.COPY_SRC});
    return new GPUVector({
      name,
      type: 'data',
      format,
      ownsData: true,
      data: [new GPUData({buffer, format, length: format === 'uint32x2' ? 1 : data.length})]
    });
  }
  const graph = new GPUGraph();
  graph.addInput('starts', {type: 'vector', format: 'float32'});
  graph.addInput('durations', {type: 'vector', format: 'float32'});
  graph.addInput('window', {type: 'vector', format: 'float32'});
  graph.addInput('groups', {type: 'vector', format: 'uint32'});
  graph.addInput('range', {type: 'vector', format: 'uint32x2'});
  for (const output of shared ? ['visible'] : ['visible', 'secondMask']) {
    graph.add(gpuTraceTimeWindow, {
      startTimes: 'starts',
      durations: 'durations',
      domain: 'window',
      output
    });
  }
  graph.add(gpuGroupAggregate, {
    keys: 'groups',
    values: 'durations',
    mask: 'visible',
    operation: 'sum',
    groupCount,
    output: 'totals'
  });
  graph.add(gpuTimeSeriesEnvelope, {
    values: 'durations',
    selection: shared ? 'visible' : 'secondMask',
    range: 'range',
    bins,
    output: 'envelope',
    sourceIds: 'sampleIds',
    counts: 'coverage'
  });
  graph.add(gpuExpression, {expression: 'envelope.y - envelope.x', output: 'spans'});
  const compiled = graph.compile(device, {
    outputs: {
      totals: {type: 'vector', format: 'float32'},
      coverage: {type: 'vector', format: 'uint32x2'},
      spans: {type: 'vector', format: 'float32'}
    }
  });
  const inputs = {
    starts: column('starts', 'float32', starts),
    durations: column('durations', 'float32', durations),
    window: column('window', 'float32', window),
    groups: column('groups', 'uint32', groups),
    range: column('range', 'uint32x2', Uint32Array.of(0, rows))
  };
  const executable = compiled.instantiate({inputs});
  const emptyWindow = column('window', 'float32', Float32Array.of(rows + 20, rows + 40));
  return {
    name: shared ? 'shared selection' : 'independent selections',
    peakLiveTransientBytes: executable.inspect().memory.peakLiveTransientBytes,
    run: () => executable.execute(),
    async verify() {
      for (const [key, expected] of [
        ['totals', expectedTotals],
        ['coverage', expectedCoverage],
        ['spans', expectedSpans]
      ] as const) {
        const source = executable.outputs[key].data[0].buffer;
        const bytes = await (source instanceof Buffer ? source : source.buffer).readAsync();
        const values =
          expected instanceof Float32Array
            ? new Float32Array(bytes.buffer, bytes.byteOffset, expected.length)
            : new Uint32Array(bytes.buffer, bytes.byteOffset, expected.length);
        expect(values).toEqual(expected);
      }
      executable.rebind({inputs: {window: emptyWindow}});
      executable.execute();
      for (const output of Object.values(executable.outputs)) {
        const source = output.data[0].buffer;
        const bytes = await (source instanceof Buffer ? source : source.buffer).readAsync();
        expect(bytes.every(value => value === 0)).toBe(true);
      }
      executable.rebind({inputs: {window: inputs.window}});
    },
    destroy() {
      executable.destroy();
      emptyWindow.destroy();
      compiled.destroy();
      for (const vector of Object.values(inputs)) vector.destroy();
    }
  };
}

test('trace window to grouped totals and time-series spans', async ({skip}) => {
  const device = await getBenchmarkWebGPUDevice();
  if (!device) return skip();
  await compare(device, 'trace-analysis', [
    () => traceAnalysis(device, false),
    () => traceAnalysis(device, true)
  ]);
});
