// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Width and height of the visibility maps in pixels. */
const SIZE = 512;
/** Fixed coordinate shared by both single-pixel paths. */
const CENTER = SIZE / 2;
/** Number of visibility slots. */
const PIXELS = SIZE * SIZE;
/** Iterations excluded from each distribution. */
const WARMUP = 5;
/** Measured iterations per path and workload. */
const SAMPLES = 21;
/** Progress and validation output. */
const statusElement = document.querySelector('pre');
/** Preview for interactive readback. */
const canvas = document.querySelector('canvas');

/** Generate a reproducible integer below the limit. */
function nextInteger(generator, limit) {
  generator.seed = (Math.imul(generator.seed, 1664525) + 1013904223) >>> 0;
  return Math.floor((generator.seed / 2 ** 32) * limit);
}

/** Create seeded points centered on exact pixel centers. */
function createPoints(count, span) {
  const generator = {seed: 42};
  const points = new Float32Array(count * 4);
  // Use two zero-depth points for a clipped corner tie. Other points are centered in the viewport.
  points.set([0, 0, 0, 1, 0, 0, 0, 1]);
  for (let index = 2; index < count; index++) {
    const start = (SIZE - span) / 2;
    const x = start + nextInteger(generator, span);
    const y = start + nextInteger(generator, span);
    points.set([x, y, nextInteger(generator, 65536) / 65536, 1], index * 4);
  }
  return points;
}

/** Load and fit the pinned binary XYZ scan outside the timed samples. */
async function loadLucy() {
  const response = await fetch(
    'https://raw.githubusercontent.com/visgl/deck.gl-data/95011a8607e86b17b644b22409651434295f3306/examples/point-cloud-ply/lucy800k.ply'
  );
  if (!response.ok) throw new Error('Lucy download failed');
  const bytes = await response.arrayBuffer();
  const count = 772191;
  const headerBytes = 199;
  if (bytes.byteLength !== headerBytes + count * 12) throw new Error('Unexpected Lucy data');
  const coordinates = new DataView(bytes, headerBytes);
  const points = new Float32Array(count * 4);
  // Fit the scan's XZ bounds to the viewport. Map Y to a positive depth below 1.
  const scale = (SIZE - 8) / 1598;
  for (let index = 0; index < count; index++) {
    const offset = index * 12;
    points[index * 4] = Math.round(SIZE / 2 + (coordinates.getFloat32(offset, true) - 691) * scale);
    points[index * 4 + 1] = Math.round(
      SIZE / 2 - (coordinates.getFloat32(offset + 8, true) - 193) * scale
    );
    points[index * 4 + 2] = (coordinates.getFloat32(offset + 4, true) + 389) / 535;
    points[index * 4 + 3] = 1;
  }
  return points;
}

/** Shared orthographic projection for all three pipelines. */
const projection = `
@group(0) @binding(0) var<storage, read> points: array<vec4f>;
fn project(index: u32) -> vec4f {
  let point = points[index];
  let position = (point.xy + 0.5) / ${SIZE}.0;
  return vec4f(position * vec2f(2, -2) + vec2f(-1, 1), point.z, 1);
}`;

/** Return the middle observation from an odd-sized sample set. */
function getMedian(times) {
  return times.sort((first, second) => first - second)[Math.floor(SAMPLES / 2)];
}

/** Build a compute pipeline for one benchmark operation. */
async function createCompute(device, code) {
  return device.createComputePipelineAsync({
    layout: 'auto',
    compute: {module: device.createShaderModule({code}), entryPoint: 'main'}
  });
}

/** Compile matching raster, full-map and single-pixel point coverage rules. */
async function createPipelines(device, diameter) {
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
  const atomic = await createCompute(
    device,
    `enable atomic_vec2u_min_max;
${projection}
@group(0) @binding(1) var<storage, read_write> winners: array<atomic<vec2u>>;
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) invocation: vec3u) {
  if (invocation.x >= arrayLength(&points)) { return; }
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
}`
  );
  const singlePixel = await createCompute(
    device,
    `enable atomic_vec2u_min_max;
${projection}
@group(0) @binding(1) var<storage, read_write> winner: atomic<vec2u>;
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) invocation: vec3u) {
  if (invocation.x >= arrayLength(&points)) { return; }
  let position = project(invocation.x);
  let pixel = vec2i((position.xy * vec2f(0.5, -0.5) + 0.5) * ${SIZE}.0);
  let offset = pixel - vec2i(${CENTER});
  if (dot(offset, offset) <= ${radius * radius}i) {
    atomicStoreMin(&winner, vec2u(invocation.x + 1u, bitcast<u32>(position.z)));
  }
}`
  );
  return {raster, atomic, singlePixel};
}

/** Bind storage buffers in shader location order. */
function createBindings(device, pipeline, ...buffers) {
  return device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: buffers.map((buffer, binding) => ({binding, resource: {buffer}}))
  });
}

/** Submit a command buffer and copy the mapped bytes before unmapping. */
async function submitAndRead(device, staging, encoder, size) {
  device.queue.submit([encoder.finish()]);
  await staging.mapAsync(GPUMapMode.READ, 0, size);
  const result = staging.getMappedRange(0, size).slice(0);
  staging.unmap();
  return result;
}

/** Format median milliseconds and the speedup computed before rounding. */
function formatComparison(samples) {
  const raster = getMedian(samples.raster);
  const atomic = getMedian(samples.atomic);
  return [
    raster.toFixed(3),
    atomic.toFixed(3),
    atomic && raster ? (raster / atomic).toFixed(2) + '×' : '—'
  ];
}

/** Encode the full visibility pass or restrict the operation to the center pixel. */
function encodeVisibility(
  {
    querySet,
    colorAttachments,
    depthStencilAttachment,
    raster,
    rasterGroup,
    diameter,
    count,
    clear,
    clearSelected,
    clearGroup,
    singlePixel,
    atomic,
    singleGroup,
    atomicGroup
  },
  encoder,
  path,
  timed,
  scoped = false
) {
  const timestampWrites = timed
    ? {querySet, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1}
    : undefined;
  if (path === 'raster') {
    const pass = encoder.beginRenderPass({
      colorAttachments,
      depthStencilAttachment,
      timestampWrites
    });
    if (scoped) pass.setScissorRect(CENTER, CENTER, 1, 1);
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
    pass.setBindGroup(0, scoped ? clearSelected : clearGroup);
    pass.dispatchWorkgroups(scoped ? 1 : PIXELS / 128);
    pass.setPipeline(scoped ? singlePixel : atomic);
    pass.setBindGroup(0, scoped ? singleGroup : atomicGroup);
    pass.dispatchWorkgroups(Math.ceil(count / 128));
    pass.end();
  }
}

/** Run paired GPU and pick latency tests, validating every result. */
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
  const workloads = [
    {name: '510²', points: createPoints(65536, 510)},
    {name: '64²', points: createPoints(1048576, 64)},
    {name: '510²', points: createPoints(1048576, 510)}
  ];
  try {
    workloads.push({name: 'Lucy', points: await loadLucy()});
  } catch (error) {
    statusElement.textContent += 'Lucy skipped: ' + error.message + '\n';
  }
  const selected = device.createBuffer({
    size: 8,
    usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC
  });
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
  const clear = await createCompute(
    device,
    `
@group(0) @binding(0) var<storage, read_write> winners: array<vec2u>;
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) invocation: vec3u) {
  if (invocation.x >= arrayLength(&winners)) { return; }
  winners[invocation.x] = vec2u(0xffffffffu);
}`
  );
  const clearGroup = createBindings(device, clear, visibility);
  const clearSelected = createBindings(device, clear, selected);
  const querySet = device.createQuerySet({type: 'timestamp', count: 2});
  const resolve = device.createBuffer({
    size: 16,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC
  });
  const staging = device.createBuffer({
    size: PIXELS * 8,
    usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ
  });
  const colorAttachments = [
    {view: ids.createView(), loadOp: 'clear', clearValue: [0, 0, 0, 0], storeOp: 'store'}
  ];
  const depthStencilAttachment = {
    view: depth.createView(),
    depthClearValue: 1,
    depthLoadOp: 'clear',
    depthStoreOp: 'discard'
  };
  for (const diameter of [1, 3, 7]) {
    const {raster, atomic, singlePixel} = await createPipelines(device, diameter);
    for (const {name, points} of workloads) {
      const count = points.length / 4;
      const input = device.createBuffer({
        size: points.byteLength,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.STORAGE
      });
      device.queue.writeBuffer(input, 0, points);
      const rasterGroup = createBindings(device, raster, input);
      const atomicGroup = createBindings(device, atomic, input, visibility);
      const singleGroup = createBindings(device, singlePixel, input, selected);
      const workload = {
        querySet,
        colorAttachments,
        depthStencilAttachment,
        raster,
        rasterGroup,
        diameter,
        count,
        clear,
        clearSelected,
        clearGroup,
        singlePixel,
        atomic,
        singleGroup,
        atomicGroup
      };
      const samples = {raster: [], atomic: []};
      for (let iteration = 0; iteration < WARMUP + SAMPLES; iteration++) {
        for (const path of iteration % 2 ? ['atomic', 'raster'] : ['raster', 'atomic']) {
          const encoder = device.createCommandEncoder();
          encodeVisibility(workload, encoder, path, true);
          encoder.resolveQuerySet(querySet, 0, 2, resolve, 0);
          encoder.copyBufferToBuffer(resolve, 0, staging, 0, 16);
          const [start, end] = new BigUint64Array(
            await submitAndRead(device, staging, encoder, 16)
          );
          if (iteration >= WARMUP) samples[path].push(Number(end - start) / 1e6);
        }
      }
      const copyIds = device.createCommandEncoder();
      copyIds.copyTextureToBuffer({texture: ids}, {buffer: staging, bytesPerRow: SIZE * 4}, [
        SIZE,
        SIZE
      ]);
      const reference = new Uint32Array(await submitAndRead(device, staging, copyIds, PIXELS * 4));
      const copyWinners = device.createCommandEncoder();
      copyWinners.copyBufferToBuffer(visibility, 0, staging, 0, PIXELS * 8);
      const winners = new Uint32Array(
        await submitAndRead(device, staging, copyWinners, PIXELS * 8)
      );
      if (name !== 'Lucy' && winners[0] !== 1)
        throw new Error('Equal depth must select the first point');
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
        name,
        ...formatComparison(samples)
      ];
      // Wall-clock time to pick one pixel from a cached or freshly computed visibility map.
      const pixel = CENTER * SIZE + CENTER;
      for (const mode of ['cached', 'full', 'single']) {
        const scoped = mode === 'single';
        const latency = {raster: [], atomic: []};
        for (let iteration = 0; iteration < WARMUP + SAMPLES; iteration++) {
          for (const path of iteration % 2 ? ['atomic', 'raster'] : ['raster', 'atomic']) {
            const start = performance.now();
            const encoder = device.createCommandEncoder();
            if (mode !== 'cached') encodeVisibility(workload, encoder, path, false, scoped);
            if (path === 'raster') {
              encoder.copyTextureToBuffer(
                {texture: ids, origin: [CENTER, CENTER]},
                {buffer: staging},
                [1, 1]
              );
            } else {
              encoder.copyBufferToBuffer(
                scoped ? selected : visibility,
                scoped ? 0 : pixel * 8,
                staging,
                0,
                8
              );
            }
            const bytes = await submitAndRead(device, staging, encoder, path === 'raster' ? 4 : 8);
            if (iteration >= WARMUP) latency[path].push(performance.now() - start);
            const id = new Uint32Array(bytes)[0];
            if ((id === 0xffffffff ? 0 : id) !== reference[pixel]) throw new Error('Pick mismatch');
          }
        }
        cells.push(...formatComparison(latency));
      }
      const row = document.querySelector('tbody').insertRow();
      for (const value of cells) row.insertCell().textContent = value;
      input.destroy();
    }
  }
  selected.destroy();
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
      const bytes = await submitAndRead(device, staging, encoder, 8);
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
