// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, luma, type Device} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {Model} from '@luma.gl/engine/api';
import {GPUGraph, GPUData, GPUVector, gpuCopy, gpuExpression} from '@luma.gl/graph/api';

/** One angle and angular speed for each particle. */
const COUNT = 32768;
/** Drawing reads the state directly after the compute pass. */
const SOURCE = `
@group(0) @binding(0) var<storage,read> angles:array<f32>;
struct Point { @builtin(position) position:vec4f, @location(0) tint:vec3f, @location(1) local:vec2f };
@vertex fn vertexMain(@builtin(vertex_index) corner:u32,@builtin(instance_index) index:u32)->Point{
 let local=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1))[corner];
 let radius=sqrt(f32(index)/32768.)*.96+.025;
 let angle=angles[index];
 let position=radius*vec2f(cos(angle)*.82,sin(angle)*.65+sin(4.*angle+radius*7.)*.16);
 let tint=mix(vec3f(1.,.66,.26),vec3f(.16,.97,.91),smoothstep(.04,.5,radius));
 let color=mix(tint,vec3f(.43,.32,1.),smoothstep(.55,1.,radius));
 return Point(vec4f(position+local*vec2f(.003,.00533),0.,1.),color,local);
}
@fragment fn fragmentMain(point:Point)->@location(0) vec4f{
 return vec4f(point.tint,.72*pow(max(0.,1.-length(point.local)),2.));
}`;

/** Allocate one owned GPU column at initialization. */
function makeColumn(device: Device, name: string, values: Float32Array) {
  return new GPUVector({
    name,
    type: 'data',
    format: 'float32',
    ownsData: true,
    data: [
      new GPUData({
        format: 'float32',
        length: COUNT,
        buffer: device.createBuffer({
          data: values,
          usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
        })
      })
    ]
  });
}

/** Build the graph once. Each frame updates one scalar and records one submission. */
async function start() {
  const canvas = document.querySelector('canvas')!;
  const speed = document.querySelector('input')!;
  const toggle = document.querySelector('button')!;
  const output = document.querySelector('output')!;
  const device = await luma.createDevice({
    type: 'webgpu',
    adapters: [webgpuAdapter],
    createCanvasContext: {
      canvas,
      width: 1440,
      height: 810,
      autoResize: false,
      useDevicePixels: false
    }
  });
  const angles = makeColumn(
    device,
    'angles',
    Float32Array.from(
      {length: COUNT},
      (_, index) =>
        (index % 5) * Math.PI * 0.4 + Math.sqrt(index / COUNT) * 9 + Math.sin(index * 733) * 0.22
    )
  );
  const rates = makeColumn(
    device,
    'rates',
    Float32Array.from({length: COUNT}, (_, index) => 0.38 + 1.4 / (0.4 + Math.sqrt(index / COUNT)))
  );
  const graph = new GPUGraph({
    inputs: {
      rates: {type: 'vector', format: 'float32'},
      delta: {type: 'scalar', format: 'float32'}
    },
    state: {angles: {type: 'vector', format: 'float32'}}
  });
  graph
    .add(gpuExpression, {output: 'next', expression: 'angles + rates * delta'})
    .add(gpuCopy, {input: 'next', target: 'angles'});
  const compiled = graph.compile(device, {outputs: {angles: {type: 'vector', format: 'float32'}}});
  const executable = compiled.instantiate({inputs: {rates, delta: 0}, state: {angles}});
  const model = new Model(device, {
    source: SOURCE,
    vertexCount: 6,
    instanceCount: COUNT,
    isInstanced: true,
    topology: 'triangle-list',
    shaderLayout: {
      attributes: [],
      bindings: [{name: 'angles', type: 'read-only-storage', location: 0, group: 0}]
    },
    graphOutputs: {bindings: {angles: () => executable.outputs.angles}},
    parameters: {
      blend: true,
      blendColorSrcFactor: 'src-alpha',
      blendColorDstFactor: 'one',
      depthWriteEnabled: false,
      depthCompare: 'always'
    }
  });
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let previous = performance.now();
  let scheduled = 0;
  const render = (time: number) => {
    const delta = Math.max(0, Math.min(0.05, (time - previous) * 0.001)) * speed.valueAsNumber;
    previous = time;
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) {
      if (playing) scheduled = requestAnimationFrame(render);
      return;
    }
    const encoder = device.createCommandEncoder();
    try {
      executable.update({delta});
      executable.encode(encoder);
      model.predraw(encoder);
      const pass = encoder.beginRenderPass({
        framebuffer,
        clearColor: [0.018, 0.032, 0.075, 1],
        clearDepth: 1
      });
      model.draw(pass);
      pass.end();
      device.submit(encoder.finish());
    } finally {
      encoder.destroy();
    }
    const stats = executable.getStats();
    output.textContent =
      stats.executionCount.toLocaleString() +
      ' frames · ' +
      stats.commandGraphCompilationCount +
      ' compilation · ' +
      stats.parameterBufferCount +
      ' parameter buffer · ' +
      stats.residentScratchBytes.toLocaleString() +
      ' B scratch · ' +
      stats.cpuReadbackCount +
      ' readbacks';
    if (playing) scheduled = requestAnimationFrame(render);
  };
  toggle.disabled = false;
  toggle.textContent = playing ? 'Pause' : 'Play';
  toggle.onclick = () => {
    playing = !playing;
    toggle.textContent = playing ? 'Pause' : 'Play';
    previous = performance.now();
    if (playing) scheduled = requestAnimationFrame(render);
    else cancelAnimationFrame(scheduled);
  };
  window.addEventListener(
    'pagehide',
    () => {
      cancelAnimationFrame(scheduled);
      model.destroy();
      executable.destroy();
      compiled.destroy();
      angles.destroy();
      rates.destroy();
      device.destroy();
    },
    {once: true}
  );
  render(previous);
}
void start().catch(error => {
  document.querySelector('output')!.textContent = String(error);
});
