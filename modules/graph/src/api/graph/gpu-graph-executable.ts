// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  assert,
  Texture,
  textureFormatDecoder,
  type Device,
  type CommandEncoder
} from '@luma.gl/core/api';
import {GPUVector} from '../data/gpu-vector';
import {graphDispose} from '../../utils/graph-dispose';
import type {GPUGraphOutputs} from './compiler/gpu-texture-plan';
import type {GPUGraphValueDescriptor, GPUGraphVectorDescriptor} from './gpu-graph-value';
import type {GPUGraphInvocationPlan} from './diagnostics/gpu-execution-report';
import type {
  GPUExpressionInvocation,
  GPUGraphRunBindings,
  GPUOutputTarget
} from './compiler/gpu-expression-plan';
import type {CompiledGPUCommandGraph, GPUCommandGraphEncoding} from './commands/gpu-command-graph';
import {
  getExpressionBindings,
  type GPUExpressionBindings
} from './expressions/gpu-expression-cache';
import type {GPUExecutableParameters} from './execution/gpu-executable-parameters';
import {validateVector} from './utils/gpu-graph-vector-utils';

/** A patch only addresses declared host scalars. Dynamic graphs check names at runtime. */
export type GPUGraphParameterUpdates<Inputs> = string extends keyof Inputs
  ? Record<string, number>
  : {
      [Name in keyof Inputs as Inputs[Name] extends {type: 'scalar'} ? Name : never]?: number;
    } & {[Name in keyof Inputs as Inputs[Name] extends {type: 'scalar'} ? never : Name]?: never};

/** Compatible resource substitutions. Mutable state stays attached for the executable lifetime. */
export type GPUGraphResourceUpdates<Inputs, Outputs> = {
  /** Borrow replacements with the original shape and layout. */
  inputs?: string extends keyof Inputs
    ? Record<string, GPUVector | Texture>
    : {
        [Name in keyof Inputs]?: Inputs[Name] extends GPUGraphVectorDescriptor<infer Format>
          ? GPUVector<Format>
          : Inputs[Name] extends {type: 'texture'}
            ? Texture
            : never;
      };
  /** Direct results into caller-owned resources. */
  outputTargets?: {
    [Name in keyof Outputs]?: Extract<GPUOutputTarget<Outputs[Name]>, GPUVector | Texture>;
  };
};

/** Host counters since instantiation or reset. Memory fields describe the current binding set. */
export type GPUGraphExecutableStats = {
  /** Successful encodings including caller-owned encoders. */
  executionCount: number;
  /** Submissions issued directly by execute(). */
  submissionCount: number;
  /** Compilations at instantiation. */
  commandGraphCompilationCount: number;
  /** Successful resource patch operations. */
  resourceRebindingCount: number;
  /** Coalesced writes after initial parameter allocation. */
  parameterWriteCount: number;
  /** Live parameter buffers including snapshots held by overlapping encoders. */
  parameterBufferCount: number;
  /** Bytes uploaded by these writes. */
  parameterBytesWritten: number;
  /** Persistent execution never schedules host reads. */
  cpuReadbackCount: 0;
  /** Bytes of the active output backing resources, including caller targets. */
  residentOutputBytes: number;
  /** Bytes of transient command graph storage. */
  residentScratchBytes: number;
};

/** Account for the entire output backing allocation including texture mip levels. */
function outputBytes(outputs: GPUGraphOutputs) {
  let bytes = 0;
  for (const value of Object.values(outputs)) {
    if (value instanceof GPUVector)
      for (const chunk of value.data) bytes += chunk.buffer.byteLength;
    if (value instanceof Texture) {
      for (let level = 0; level < value.mipLevels; level++) {
        bytes +=
          value.samples *
          textureFormatDecoder.computeMemoryLayout({
            format: value.format,
            width: Math.max(1, value.width >> level),
            height: Math.max(1, value.height >> level),
            depth: value.dimension === '3d' ? Math.max(1, value.depth >> level) : value.depth,
            byteAlignment: 1
          }).byteLength;
      }
    }
  }
  return bytes;
}

/** A persistent specialization with stable output storage and synchronous WebGPU recording. */
export class GPUGraphExecutable<
  Outputs extends GPUGraphOutputs = GPUGraphOutputs,
  Inputs extends Record<string, GPUGraphValueDescriptor> = Record<string, GPUGraphValueDescriptor>
> {
  /** Outputs are overwritten in queue order. Only supplied targets belong to the caller. */
  readonly outputs: Outputs;
  /** Names available for input substitution, excluding state. */
  private readonly inputs = new Set<string>();
  /** Current borrowed and owned replacements, applied atomically. */
  private replacements = new Map<string, GPUVector | Texture>();
  /** Recording closure with validated imports. */
  private record: ReturnType<CompiledGPUCommandGraph['bindResources']>;
  /** Resource lifetime guard. */
  private destroyed = false;
  /** Successful encodings. */
  private executions = 0;
  /** Direct queue submissions. */
  private submissions = 0;
  /** Committed resource patches. */
  private rebindings = 0;
  /** Construction performs exactly one command graph compilation. */
  private compilations = 1;

  /** @internal Use CompiledGPUGraph.instantiate(). */
  constructor(
    /** Device that owns this executable. */
    private readonly device: Device,
    /** Tracks owned outputs and intermediate allocations separately from borrowed bindings. */
    private readonly invocation: GPUExpressionInvocation,
    /** Private physical schedule, independent of the compiled program's idle cache. */
    private readonly commands: CompiledGPUCommandGraph,
    /** Immutable layout signature. */
    slots: GPUExpressionBindings,
    /** Coalesced host parameter storage. */
    private readonly parameters: GPUExecutableParameters,
    /** Resolved inputs and state. */
    bindings: GPUGraphRunBindings,
    /** Physical plan including compiler decisions. */
    private readonly plan: GPUGraphInvocationPlan,
    /** Ensure the parent program is live. */
    private readonly checkProgram: () => void,
    /** Retained graph state, if supplied. */
    private readonly releaseState?: () => void
  ) {
    this.outputs = invocation.getOutputs<Outputs>();
    this.key = slots.key;
    this.record = commands.bindResources({
      parameters: undefined,
      buffers: slots.buffers,
      textures: slots.textures
    });
    for (const declaration of [...invocation.program.vectors, ...invocation.program.textures]) {
      if (declaration.role !== 'state' && Object.hasOwn(bindings, declaration.id))
        this.inputs.add(declaration.id);
    }
  }
  /** Exact layout established at instantiation. */
  private readonly key: string;
  /** Guard all mutating operations. */
  private check() {
    assert(!this.destroyed);
    this.checkProgram();
    if (this.device.isLost) throw new Error('Cannot reuse executable after device loss');
  }
  /** Stage scalar changes without queue work. */
  update(values: GPUGraphParameterUpdates<Inputs>): void {
    this.check();
    this.parameters.update(values);
  }
  /** Validate the entire replacement set before publishing any changes to outputs or bindings. */
  rebind(patch: GPUGraphResourceUpdates<Inputs, Outputs>): void {
    this.check();
    const next = new Map(this.replacements);
    const targets: GPUGraphOutputs = Object.create(null);
    for (const group of Object.keys(patch))
      if (group !== 'inputs' && group !== 'outputTargets')
        throw new Error('Invalid resource group ' + group);
    for (const [role, resources] of [
      ['inputs', patch.inputs],
      ['outputTargets', patch.outputTargets]
    ] as const) {
      for (const [name, value] of Object.entries(resources ?? {})) {
        if (
          this.invocation.program.vectors.some(
            vector => vector.id === name && vector.role === 'state'
          ) ||
          !(role === 'inputs' ? this.inputs.has(name) : Object.hasOwn(this.outputs, name))
        )
          throw new Error('Invalid resource binding ' + name);
        if (value instanceof GPUVector) {
          if (value.destroyed || !value.format) throw new Error('Destroyed vector ' + name);
          validateVector(
            this.device,
            value,
            value.format,
            undefined,
            undefined,
            this.invocation.program.acceptsStride(name, value)
          );
        } else if (!(value instanceof Texture) || value.device !== this.device || value.destroyed)
          throw new Error('Invalid resource ' + name);
        next.set(name, value);
        if (Object.hasOwn(this.outputs, name)) targets[name] = value;
      }
    }
    const slots = getExpressionBindings(this.invocation, next);
    if (typeof slots === 'string' || slots.key !== this.key)
      throw new Error(
        'Incompatible executable layout: ' +
          (typeof slots === 'string'
            ? slots
            : 'instantiate a new shape for ' +
              [...Object.keys(patch.inputs ?? {}), ...Object.keys(patch.outputTargets ?? {})].join(
                ', '
              ))
      );
    const record = this.commands.bindResources({
      parameters: undefined,
      buffers: slots.buffers,
      textures: slots.textures
    });
    if (Object.keys(slots.textures).length) this.commands.releaseTextureBindings();
    this.record = record;
    this.replacements = next;
    Object.assign(this.outputs, targets);
    this.rebindings++;
  }
  /** Record one invocation without finishing or submitting the caller's encoder. */
  encode(encoder: CommandEncoder): GPUCommandGraphEncoding {
    this.check();
    assert(encoder.device === this.device && !encoder.destroyed);
    this.parameters.flush(encoder);
    const encoding = this.record(encoder)!;
    this.executions++;
    return encoding;
  }
  /** Submit once without waiting for completion. */
  execute(values?: GPUGraphParameterUpdates<Inputs>): void {
    this.check();
    if (values) this.parameters.update(values);
    this.parameters.flush();
    const encoder = this.device.createCommandEncoder();
    try {
      this.record(encoder, false);
      this.executions++;
      this.device.submit(encoder.finish());
      this.submissions++;
    } finally {
      encoder.destroy();
    }
  }
  /** Inspect the bound schedule without encoding. */
  inspect(): GPUGraphInvocationPlan & {executionMode: 'persistent'} {
    return {
      ...this.plan,
      executionMode: 'persistent',
      memory: {...this.plan.memory, nodeOrder: [...this.plan.memory.nodeOrder]}
    };
  }
  /** Return a snapshot without waiting for GPU work. */
  getStats(): GPUGraphExecutableStats {
    return {
      executionCount: this.executions,
      submissionCount: this.submissions,
      commandGraphCompilationCount: this.compilations,
      resourceRebindingCount: this.rebindings,
      parameterWriteCount: this.parameters.writes,
      parameterBufferCount: this.parameters.bufferCount,
      parameterBytesWritten: this.parameters.writes * this.parameters.byteLength,
      cpuReadbackCount: 0,
      residentOutputBytes: outputBytes(this.outputs),
      residentScratchBytes: this.plan.memory.physicalTransientResourceBytes
    };
  }
  /** Begin a new reporting interval without changing parameter or output values. */
  resetStats(): void {
    this.executions =
      this.submissions =
      this.compilations =
      this.rebindings =
      this.parameters.writes =
        0;
  }
  /** Release at scope exit. */
  [graphDispose]() {
    this.destroy();
  }
  /** Release private resources after all encoders have submitted or been abandoned. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    try {
      this.commands.destroy();
      this.parameters.destroy();
      this.invocation.destroy();
    } finally {
      this.releaseState?.();
    }
  }
}
