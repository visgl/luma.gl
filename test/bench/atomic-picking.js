// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

const SIZE = 512;
const PIXELS = SIZE * SIZE;
const WARMUP = 5;
const SAMPLES = 21;
const statusElement = document.querySelector('pre');
const canvas = document.querySelector('canvas');

function createPoints(count, span) {
  let seed = 42;
  function randomInteger(limit) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * limit);
  }
  const points = new Float32Array(count * 4);
  // Use two zero-depth points for a clipped corner tie. Other points are centered in the viewport.
  points.set([0, 0, 0, 1, 0, 0, 0, 1]);
  for (let index = 2; index < count; index++) {
    const start = (SIZE - span) / 2;
    const x = start + randomInteger(span);
    const y = start + randomInteger(span);
    points.set([x, y, randomInteger(65536) / 65536, 1], index * 4);
  }
  return points;
}

const projection = `
@group(0) @binding(0) var<storage, read> points: array<vec4f>;
fn project(index: u32) -> vec4f {
  let point = points[index];
  let position = (point.xy + 0.5) / ${SIZE}.0;
  return vec4f(position * vec2f(2, -2) + vec2f(-1, 1), point.z, 1);
}`;

async function run() {
  const adapter = await navigator.gpu?.requestAdapter();
  const requiredFeatures = ['atomic-vec2u-min-max', 'timestamp-query'];
  for (const name of requiredFeatures) {
    if (!adapter?.features.has(name)) throw new Error('Missing WebGPU feature: ' + name);
  }
  const device = await adapter.requestDevice({requiredFeatures});
  device.addEventListener('uncapturederror', event => {
    statusElement.textContent += event.error.message;
  });
  statusElement.textContent = `${adapter.info.vendor} ${adapter.info.architecture} · ${SIZE}² · median of ${SAMPLES} GPU samples (ms)\n`;
  const visibility = device.createBuffer({
    size: PIXELS * 8,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
  });
  const ids = device.createTexture({
    size: [SIZE, SIZE],
    format: 'r32uint',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC
  });
  const depth = device.createTexture({
    size: [SIZE, SIZE],
    format: 'depth32float',
    usage: GPUTextureUsage.RENDER_ATTACHMENT
  });
  async function createCompute(code) {
    return device.createComputePipelineAsync({
      layout: 'auto',
      compute: {module: device.createShaderModule({code}), entryPoint: 'main'}
    });
  }
  const clear = await createCompute(`
@group(0) @binding(0) var<storage, read_write> winners: array<vec2u>;
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) invocation: vec3u) {
  winners[invocation.x] = vec2u(0xffffffffu);
}`);
  async function createPipelines(diameter) {
    const radius = Math.floor(diameter / 2);
    const vertex = device.createShaderModule({
      code:
        projection +
        `
struct Vertex {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) id: u32,
  @location(1) @interpolate(flat) center: vec2f,
}
@vertex fn main(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Vertex {
  ${
    diameter === 1
      ? 'return Vertex(project(vertex), vertex + 1u, vec2f(0));'
      : `
  let corner = vec2f(f32(vertex & 1u), f32(vertex >> 1u)) * 2.0 - 1.0;
  let offset = corner * ${diameter}.0 / ${SIZE}.0;
  return Vertex(project(instance) + vec4f(offset, 0, 0), instance + 1u, points[instance].xy + 0.5);`
  }
}
@fragment fn fragment(input: Vertex) -> @location(0) u32 {
  ${
    diameter === 1
      ? ''
      : `
  let offset = input.position.xy - input.center;
  if (dot(offset, offset) > ${radius * radius}.0) { discard; }`
  }
  return input.id;
}`
    });
    const raster = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: {module: vertex, entryPoint: 'main'},
      fragment: {module: vertex, entryPoint: 'fragment', targets: [{format: 'r32uint'}]},
      primitive: {topology: diameter === 1 ? 'point-list' : 'triangle-strip'},
      depthStencil: {format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less'}
    });
    const atomic = await createCompute(`enable atomic_vec2u_min_max;
${projection}
@group(0) @binding(1) var<storage, read_write> winners: array<atomic<vec2u>>;
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) invocation: vec3u) {
  let position = project(invocation.x);
  let center = vec2i((position.xy * vec2f(0.5, -0.5) + 0.5) * ${SIZE}.0);
  for (var y = -${radius}i; y <= ${radius}i; y++) {
    for (var x = -${radius}i; x <= ${radius}i; x++) {
      if (x*x + y*y > ${radius * radius}i) { continue; }
      let pixel = center + vec2i(x, y);
      if (any(pixel < vec2i(0)) || any(pixel >= vec2i(${SIZE}))) { continue; }
      atomicStoreMin(&winners[pixel.y * ${SIZE} + pixel.x], vec2u(invocation.x + 1u, bitcast<u32>(position.z)));
    }
  }
}`);
    return {raster, atomic};
  }
  function bind(pipeline, ...buffers) {
    return device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((buffer, binding) => ({binding, resource: {buffer}}))
    });
  }
  const clearGroup = bind(clear, visibility);
  const querySet = device.createQuerySet({type: 'timestamp', count: 2});
  const resolve = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC
  });
  const staging = device.createBuffer({
    size: PIXELS * 8,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
  });
  async function read(encoder, size) {
    device.queue.submit([encoder.finish()]);
    await staging.mapAsync(GPUMapMode.READ, 0, size);
    const result = staging.getMappedRange(0, size).slice(0);
    staging.unmap();
    return result;
  }
  const colorAttachments = [
    {view: ids.createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store'}
  ];
  const depthStencilAttachment = {
    view: depth.createView(),
    depthClearValue: 1,
    depthLoadOp: 'clear',
    depthStoreOp: 'discard'
  };
  const median = times =>
    times.sort((first, second) => first - second)[Math.floor(SAMPLES / 2)].toFixed(3);
  for (const diameter of [1, 3, 7]) {
    const {raster, atomic} = await createPipelines(diameter);
    for (const [count, span] of [
      [65536, 510],
      [1048576, 64],
      [1048576, 510]
    ]) {
      const points = createPoints(count, span);
      const input = device.createBuffer({
        size: points.byteLength,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.STORAGE
      });
      device.queue.writeBuffer(input, 0, points);
      const rasterGroup = bind(raster, input);
      const atomicGroup = bind(atomic, input, visibility);
      function encodeVisibility(encoder, path, timed) {
        const timestampWrites = timed
          ? {querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1}
          : undefined;
        if (path === 'raster') {
          const pass = encoder.beginRenderPass({
            colorAttachments,
            depthStencilAttachment,
            timestampWrites
          });
          pass.setPipeline(raster);
          pass.setBindGroup(0, rasterGroup);
          if (diameter === 1) pass.draw(count);
          else pass.draw(4, count);
          pass.end();
        } else {
          const pass = encoder.beginComputePass({
            timestampWrites
          });
          pass.setPipeline(clear);
          pass.setBindGroup(0, clearGroup);
          pass.dispatchWorkgroups(PIXELS / 128);
          pass.setPipeline(atomic);
          pass.setBindGroup(0, atomicGroup);
          pass.dispatchWorkgroups(count / 128);
          pass.end();
        }
      }
      const samples = {raster: [], atomic: []};
      for (let iteration = 0; iteration < WARMUP + SAMPLES; iteration++) {
        for (const path of iteration % 2 ? ['atomic', 'raster'] : ['raster', 'atomic']) {
          const encoder = device.createCommandEncoder();
          encodeVisibility(encoder, path, true);
          encoder.resolveQuerySet(querySet, 0, 2, resolve, 0);
          encoder.copyBufferToBuffer(resolve, 0, staging, 0, 16);
          const [start, end] = new BigUint64Array(await read(encoder, 16));
          if (iteration >= WARMUP) samples[path].push(Number(end - start) / 1e6);
        }
      }
      const copyIds = device.createCommandEncoder();
      copyIds.copyTextureToBuffer({texture: ids}, {buffer: staging, bytesPerRow: SIZE * 4}, [
        SIZE,
        SIZE
      ]);
      const reference = new Uint32Array(await read(copyIds, PIXELS * 4));
      const copyWinners = device.createCommandEncoder();
      copyWinners.copyBufferToBuffer(visibility, 0, staging, 0, PIXELS * 8);
      const winners = new Uint32Array(await read(copyWinners, PIXELS * 8));
      if (winners[0] !== 1) throw new Error('Equal depth must select the first point');
      const image = new ImageData(SIZE, SIZE);
      for (let pixel = 0; pixel < PIXELS; pixel++) {
        const id = winners[pixel * 2] === 0xffffffff ? 0 : winners[pixel * 2];
        if (id !== reference[pixel])
          throw new Error(`Pixel ${pixel}: raster ${reference[pixel]}, atomic ${id}`);
        // Color by ID so overlapping point footprints remain visible at high density.
        const color = Math.imul(id, 0x9e3779b1);
        image.data.set([color & 255, (color >>> 8) & 255, (color >>> 16) & 255, 255], pixel * 4);
      }
      canvas.getContext('2d').putImageData(image, 0, 0);
      const cells = [
        `${diameter}px`,
        count.toLocaleString('en-US'),
        `${span}²`,
        median(samples.raster),
        median(samples.atomic)
      ];
      // Wall-clock time to pick one pixel from a cached or freshly computed visibility map.
      const center = SIZE / 2;
      const pixel = center * SIZE + center;
      for (const redraw of [false, true]) {
        const latency = {raster: [], atomic: []};
        for (let iteration = 0; iteration < WARMUP + SAMPLES; iteration++) {
          for (const path of iteration % 2 ? ['atomic', 'raster'] : ['raster', 'atomic']) {
            const start = performance.now();
            const encoder = device.createCommandEncoder();
            if (redraw) encodeVisibility(encoder, path, false);
            if (path === 'raster') {
              encoder.copyTextureToBuffer(
                {texture: ids, origin: [center, center]},
                {buffer: staging},
                [1, 1]
              );
            } else {
              encoder.copyBufferToBuffer(visibility, pixel * 8, staging, 0, 8);
            }
            const bytes = await read(encoder, path === 'raster' ? 4 : 8);
            if (iteration >= WARMUP) latency[path].push(performance.now() - start);
            const id = new Uint32Array(bytes)[0];
            if ((id === 0xffffffff ? 0 : id) !== reference[pixel]) throw new Error('Pick mismatch');
          }
        }
        cells.push(median(latency.raster), median(latency.atomic));
      }
      const row = document.querySelector('tbody').insertRow();
      for (const value of cells) row.insertCell().textContent = value;
      input.destroy();
    }
  }
  querySet.destroy();
  resolve.destroy();
  depth.destroy();
  ids.destroy();
  let pending = false;
  canvas.onclick = async event => {
    if (pending) return;
    pending = true;
    try {
      const bounds = canvas.getBoundingClientRect();
      const x = Math.floor(((event.clientX - bounds.left) * SIZE) / bounds.width);
      const y = Math.floor(((event.clientY - bounds.top) * SIZE) / bounds.height);
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
      const pixel = y * SIZE + x;
      const encoder = device.createCommandEncoder();
      encoder.copyBufferToBuffer(visibility, pixel * 8, staging, 0, 8);
      const bytes = await read(encoder, 8);
      const id = new Uint32Array(bytes)[0];
      document.querySelector('output').textContent =
        id === 0xffffffff ? 'Background' : `Point ${id}, depth ${new Float32Array(bytes)[1]}`;
    } finally {
      pending = false;
    }
  };
  statusElement.textContent += 'All IDs matched. Click to pick a point in the preview.';
}

run().catch(error => {
  statusElement.textContent += 'Error: ' + error.message;
});
