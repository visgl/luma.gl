// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {
  inspectCompiledGPUGraph,
  runGPUGraphWithReport,
  GPUGraph,
  GPUVector,
  GPUData,
  CPUVector,
  gpuExpression,
  gpuDrawFullscreen,
  gpuCopy,
  cpuCallback,
  makeGPUVectorFromCPUVector,
  type GPUGraphExecutionBindings,
  type GPUGraphOutputs,
  type CompiledGPUGraph,
  type GPUGraphExecutionReport
} from '@luma.gl/graph/api';

/** Each editable expression consumes the previous named output. */
export const scenarios = {
  waves: [
    'Interference',
    'sin(radius * 14 + phase)',
    'wave * cos(axis * 7 - phase)',
    'field * gain'
  ],
  normalize: [
    'Normalize vectors',
    'sqrt(axis * axis + radius * radius + 0.001)',
    'axis / wave',
    'field * gain'
  ],
  texture: ['Image processing'],
  particles: [
    'Particle simulation',
    'sin(radius * 11 + phase)',
    'previous * 0.8 + wave * 0.2',
    'field * gain'
  ],
  solver: [
    'Iterative relaxation',
    'sin(radius * 9 + phase)',
    'previous + (wave - previous) * 0.2',
    'field * gain'
  ],
  mixed: [
    'CPU quantization',
    'cos(radius * 12 + phase)',
    'quantized * cos(axis * 6)',
    'field * gain'
  ],
  instances: [
    'Instanced columns',
    'cos(axis * 9 + phase)',
    'wave * sin(radius * 10)',
    'field * gain'
  ]
};

/** Supported workloads. */
export type Scenario = keyof typeof scenarios;
/** Changes to these fields create a new semantic program. */
export type Settings = {
  /** Workload family. */
  scenario: Scenario;
  /** Side length in rows. */
  side: number;
  /** Physical vector partitions. */
  chunks: number;
  /** Materialize intermediates so they can be selected. */
  pin: boolean;
  /** Request compiler fusion without retaining private intermediates. */
  fuseExpressions?: boolean;
  /** Request a CPU result from the scheduler. */
  cpu: boolean;
  /** Three editable numeric expressions. */
  formulas: readonly string[];
};

/** Build a graph from the same definitions shown in the source pane. */
function buildGraph(settings: Settings) {
  const graph = new GPUGraph();
  const {formulas, scenario} = settings;
  graph.addInput('gain', {type: 'scalar', format: 'float32'});
  if (scenario === 'texture') {
    graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
    graph.add(gpuDrawFullscreen, {
      id: 'tint',
      inputs: {sourceImage: 'image'},
      parameters: {gain: 'gain'},
      output: 'result',
      outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: 'image'}},
      fragmentSource: `fn shade(uv:vec2f)->vec4f{
    let dimensions = vec2f(textureDimensions(sourceImage));
    let pixel=textureLoad(sourceImage,vec2i(uv*dimensions),0);
    return vec4f(mix(pixel.rgb,1.0-pixel.bgr,parameters.gain*0.5),1.);
  }`
    });
    return graph;
  }
  graph.addInput('radius', {type: 'vector', format: 'float32'});
  graph.addInput('axis', {type: 'vector', format: 'float32'});
  graph.addInput('phase', {type: 'scalar', format: 'float32'});
  graph.add(gpuExpression, {id: 'wave', output: 'wave', expression: formulas[0]});
  if (scenario === 'mixed')
    graph.add(cpuCallback, {
      id: 'quantize',
      inputs: {values: 'wave'},
      outputs: {quantized: {type: 'vector', format: 'float32'}},
      execute({inputs}) {
        const values = inputs['values'];
        if (typeof values === 'number') throw new Error('Expected vector input');
        return {
          quantized: {
            chunks: values.chunks.map(chunk => ({
              values: Float32Array.from(chunk.values, value => Math.round(value * 3) / 3)
            }))
          }
        };
      }
    });
  if (scenario === 'particles' || scenario === 'solver') {
    graph.addState('previous', {type: 'vector', format: 'float32'});
    graph.loop({id: 'advance', maximumIterations: scenario === 'solver' ? 6 : 1}, scope =>
      scope
        .add(gpuExpression, {id: 'field', output: 'field', expression: formulas[1]})
        .add(gpuCopy, {id: 'store', input: 'field', target: 'previous'})
    );
  } else graph.add(gpuExpression, {id: 'field', output: 'field', expression: formulas[1]});
  graph.add(gpuExpression, {id: 'result', output: 'result', expression: formulas[2]});
  return graph;
}

/** Upload one field with the requested physical partition. */
function makeField(device: Device, settings: Settings, name: string, values: Float32Array) {
  const length = values.length / settings.chunks;
  const data: GPUData<'float32'>[] = [];
  try {
    for (let index = 0; index < settings.chunks; index++) {
      data.push(
        new GPUData({
          format: 'float32',
          length,
          buffer: device.createBuffer({
            data: values.subarray(index * length, (index + 1) * length),
            usage: Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST
          })
        })
      );
    }
    return new GPUVector({type: 'data', name, format: 'float32', ownsData: true, data});
  } catch (error) {
    for (const chunk of data) chunk.destroy();
    throw error;
  }
}

/** Owns one compiled graph, persistent inputs and the latest result for explicit inspection. */
export class StudioProgram {
  private readonly frames: {gain: number; phase: number; profile: boolean}[] = [];

  /** Capture generated inputs by recipe and retain every step for feedback workloads. */
  capture() {
    if (!this.frames.length || this.frames.length > 1024)
      throw new Error('Capture requires 1–1024 completed runs. Reset to begin a new session.');
    return JSON.stringify({settings: this.settings, frames: this.frames});
  }

  /** Recreate an in-memory Studio capture from its initial state on this device. */
  static async replay(device: Device, snapshot: string, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const {settings, frames}: {settings: Settings; frames: StudioProgram['frames']} =
      JSON.parse(snapshot);
    if (!frames.length || frames.length > 1024) throw new Error('Invalid Studio session length');
    const program = new StudioProgram(device, settings);
    const history: number[] = [];
    try {
      let report: GPUGraphExecutionReport | undefined;
      for (const frame of frames) {
        // GPU-only runs can resolve in microtasks. Let the browser process unmounts
        // between batches instead of queuing the entire session in one turn.
        if (history.length && history.length % 16 === 0) {
          await new Promise(resolve => setTimeout(resolve, 0));
          signal?.throwIfAborted();
        }
        report = await program.run(frame.gain, frame.phase, frame.profile);
        signal?.throwIfAborted();
        history.push(report.elapsedMilliseconds);
      }
      if (!report) throw new Error('Empty session');
      return {program, report, history, last: frames[frames.length - 1]};
    } catch (error) {
      program.destroy();
      throw error;
    }
  }
  /** Current compiler artifact. */
  readonly compiled: CompiledGPUGraph;
  /** Borrowed by each invocation. */
  private readonly fields: Record<string, GPUVector<'float32'>> = {};
  /** Input texture for the image preset. */
  private image?: Texture;
  /** Latest graph outputs. */
  private outputs: GPUGraphOutputs = {};
  /** Presentation-only copy when a CPU result is requested. */
  private display?: GPUVector;
  /** Keep uploads and shader creation outside the measured runs. */
  constructor(
    private device: Device,
    readonly settings: Settings
  ) {
    this.settings = Object.freeze({...settings, formulas: Object.freeze([...settings.formulas])});
    const {scenario, side, pin, cpu} = this.settings;
    const graph = buildGraph(this.settings);
    const names = pin && scenario !== 'texture' ? ['wave', 'field', 'result'] : ['result'];
    this.compiled = graph.compile(device, {
      outputs: names,
      fuseExpressions: settings.fuseExpressions,
      outputLocations: cpu ? {result: 'cpu'} : {}
    });
    try {
      if (scenario !== 'texture') {
        for (const {name, kind, format} of inspectCompiledGPUGraph(this.compiled).values) {
          if (
            ['wave', 'field', 'result'].includes(name) &&
            (kind !== 'vector' || format !== 'float32')
          ) {
            throw new Error(name + ' must produce one float32 per row for the Studio preview.');
          }
        }
      }
      const length = side * side;
      const radius = new Float32Array(length);
      const axis = new Float32Array(length);
      for (let index = 0; index < length; index++) {
        const x = ((index % side) / side) * 2 - 1;
        const y = (Math.floor(index / side) / side) * 2 - 1;
        radius[index] = Math.hypot(x + 0.12, y - 0.06);
        axis[index] = x * 0.77 + y * 0.55;
      }
      if (scenario === 'texture') {
        const pixels = new Uint8Array(length * 4);
        for (let index = 0; index < length; index++) {
          const amplitude = 0.5 + 0.5 * Math.sin(radius[index] * 32 + axis[index] * 8);
          pixels.set(
            [30 + amplitude * 82, 60 + amplitude * 166, 166 + axis[index] * 60, 255],
            index * 4
          );
        }
        this.image = device.createTexture({
          width: side,
          height: side,
          format: 'rgba8unorm',
          usage: Texture.COPY_DST | Texture.SAMPLE,
          data: pixels
        });
      } else {
        this.fields['radius'] = makeField(device, settings, 'radius', radius);
        this.fields['axis'] = makeField(device, settings, 'axis', axis);
        if (scenario === 'particles' || scenario === 'solver')
          this.fields['previous'] = makeField(
            device,
            settings,
            'previous',
            new Float32Array(length)
          );
      }
    } catch (error) {
      this.destroy();
      throw error;
    }
  }
  /** Advance one full graph invocation. */
  async run(gain: number, phase: number, profile: boolean): Promise<GPUGraphExecutionReport> {
    const bindings: GPUGraphExecutionBindings = this.image
      ? {inputs: {image: this.image, gain}}
      : {
          inputs: {radius: this.fields['radius'], axis: this.fields['axis'], gain, phase},
          state: this.fields['previous'] ? {previous: this.fields['previous']} : undefined
        };
    const {outputs, report} = await runGPUGraphWithReport(this.compiled, bindings, {
      gpuTiming: profile
    });
    this.releaseOutputs();
    this.outputs = outputs;
    if (this.frames.length <= 1024) this.frames.push({gain, phase, profile});
    if (outputs['result'] instanceof CPUVector)
      this.display = makeGPUVectorFromCPUVector(this.device, outputs['result']);
    return report;
  }
  /** Return a live GPU handle for rendering, with no diagnostic reads. */
  view(name: string) {
    if (name === 'result' && this.display) return this.display;
    const value = this.outputs[name] ?? this.fields[name];
    if (value instanceof GPUVector || value instanceof Texture) return value;
    return undefined;
  }
  /** Read only the requested sample. This is separate from the graph's own transfers. */
  async sample(name: string): Promise<number[]> {
    const value = this.outputs[name] ?? this.fields[name];
    if (value instanceof CPUVector) {
      const chunk = value.data[0];
      return Array.from(
        new Float32Array(chunk.buffer, chunk.byteOffset, Math.min(chunk.length, 16))
      );
    }
    if (value instanceof GPUVector) {
      const chunk = value.data[0];
      const bytes = await chunk.buffer.readAsync(chunk.byteOffset, Math.min(chunk.length, 16) * 4);
      return Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4));
    }
    if (value instanceof Texture) {
      const buffer = this.device.createBuffer({
        byteLength: 256,
        usage: Buffer.COPY_DST | Buffer.MAP_READ
      });
      try {
        const encoder = this.device.createCommandEncoder();
        try {
          encoder.copyTextureToBuffer({
            sourceTexture: value,
            destinationBuffer: buffer,
            width: 4,
            height: 1,
            bytesPerRow: 256
          });
          this.device.submit(encoder.finish());
        } finally {
          encoder.destroy();
        }
        return Array.from((await buffer.readAsync(0, 16)).subarray(0, 16));
      } finally {
        buffer.destroy();
      }
    }
    return [];
  }
  /** Drop the prior result after the last submission. */
  private releaseOutputs() {
    this.display?.destroy();
    this.display = undefined;
    for (const result of Object.values(this.outputs)) if ('destroy' in result) result.destroy();
    this.outputs = {};
  }
  /** Release only resources created for this preset. */
  destroy() {
    this.releaseOutputs();
    this.compiled.destroy();
    for (const field of Object.values(this.fields)) field.destroy();
    this.image?.destroy();
  }
}
