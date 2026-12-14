// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {supportsWebGLDrawTexture} from './compiler/gpu-graph-validation';
import {GPUGraphExecutable} from './gpu-graph-executable';
import {GPUExecutableParameters} from './execution/gpu-executable-parameters';
import {graphDispose} from '../../utils/graph-dispose';
import {compiledOperationContracts} from './compiler/gpu-graph-declarations';
import type {GPUGraphCompileOptions} from './execution/gpu-result-selection';
import {Buffer, assert, type CommandEncoder, type Device, type QuerySet} from '@luma.gl/core/api';
import {CPUVector} from '../data/cpu-vector';
import {GPUVector} from '../data/gpu-vector';
import {getGPUVectorFormatInfo} from '../data/gpu-vector-format';
import {
  getTextureBindingInfo,
  type GPUGraphTextureBinding,
  type GPUGraphOutputs
} from './compiler/gpu-texture-plan';
import {GPUGraph} from './gpu-graph';
import type {CompiledGPUCommandGraph, GPUCommandGraphEncoding} from './commands/gpu-command-graph';
import {
  GPUGraphCompiler,
  invocationParameters,
  executableParameters,
  validateBackendOperations
} from './compiler/gpu-graph-compiler';
import {
  lowerGuardedFullscreen,
  type GPUGraphOperationLowering
} from './compiler/gpu-graph-lowering';
import {
  GPUGraphState,
  type GPUGraphStateBindings,
  type GPUGraphStateOptions
} from './gpu-graph-state';
import {expressionPlanner, type GPUExpressionStep} from './expressions/gpu-expression-step';
import {
  GPUExpressionProgram,
  type GPUExpressionInvocation,
  type GPUGraphRunBindings,
  type GPUGraphExecutionBindings,
  type GPUGraphRunOptions
} from './compiler/gpu-expression-plan';
import type {planStateUpdate} from './compiler/gpu-state-update';
import type {planExpressionFusion} from './compiler/gpu-expression-fusion';
import type {GPUExpressionKernel} from './expressions/gpu-expression-kernel';
import {GPUFullscreenDrawStep} from './operations/gpu-fullscreen-draw-step';
import type {GPUShaderPassKernel} from './operations/gpu-shader-pass-kernel';
import {
  inspectExecutionPlan,
  type GPUGraphExecutionReport,
  type GPUGraphInvocationPlan,
  type GPUGraphExecutionPlan
} from './diagnostics/gpu-execution-report';
import {GPUUploadOperation} from './operations/gpu-transfer-operation';
import {GPUCPUExecution} from './execution/gpu-cpu-execution';

import {
  getExpressionBindings,
  type GPUExpressionExecutable,
  type GPUExpressionBindings
} from './expressions/gpu-expression-cache';
import type {GPUGraphValueDescriptor, GPUGraphVectorDescriptor} from './gpu-graph-value';

/** Logical names mapped to input descriptors. */
type InputSchema = Record<string, GPUGraphValueDescriptor>;
/** Mutable vector declarations indexed by state name. */
type StateSchema = Record<string, GPUGraphVectorDescriptor>;
/** Runtime binding for a declared input, excluding host vectors for synchronous preparation. */
type InputBinding<Descriptor, AllowCPU> =
  Descriptor extends GPUGraphVectorDescriptor<infer Format>
    ? GPUVector<Format> | (AllowCPU extends true ? CPUVector<Format> : never)
    : Descriptor extends {type: 'scalar'}
      ? number
      : GPUGraphTextureBinding;
/** Caller-owned state with known row formats where available. */
type StateBindings<State extends StateSchema> = string extends keyof State
  ? GPUGraphStateBindings
  : {[Name in keyof State]: GPUVector<State[Name]['format']>};

/** Structured bindings for fixed declarations, with the legacy overload for dynamic graphs. */
export type GPUGraphBindingsFor<
  Outputs extends GPUGraphOutputs,
  Inputs extends InputSchema,
  State extends StateSchema,
  AllowCPU extends boolean = true
> = string extends keyof Inputs & keyof State
  ? GPUGraphRunBindings | GPUGraphExecutionBindings<Outputs>
  : GPUGraphRunOptions<Outputs> &
      (string extends keyof Inputs
        ? {inputs?: GPUGraphRunBindings}
        : {inputs: {[Name in keyof Inputs]: InputBinding<Inputs[Name], AllowCPU>}}) &
      (string extends keyof State
        ? {state?: GPUGraphStateBindings | GPUGraphState}
        : {state: StateBindings<State> | GPUGraphState<StateBindings<State>>});

/** Reusable WebGPU program. Returned output vectors belong to the caller. */
export class CompiledGPUGraph<
  Outputs extends GPUGraphOutputs = GPUGraphOutputs,
  Inputs extends InputSchema = InputSchema,
  State extends StateSchema = StateSchema
> {
  /** Least recently released first. Active leases never share scratch. */
  private readonly cached = new Map<string, GPUExpressionExecutable>();
  /** Physical scratch retained by idle entries only. */
  private cachedTransientBytes = 0;
  /** Cumulative lookups of the local idle cache. */
  private readonly cacheCounters = {hits: 0, misses: 0, bypasses: 0, capacityEvictions: 0};
  /** Optimized physical operations and their source decisions. */
  private readonly fusion: ReturnType<typeof planExpressionFusion>;
  /** Candidate for a direct write after execution bindings pass alias validation. */
  private readonly stateUpdate?: ReturnType<typeof planStateUpdate>;
  private readonly fuseExpressions: boolean;
  private readonly maxCachedExecutables: number;
  /** Per-stage idle scratch budget, in bytes. */
  private readonly maxCachedTransientBytes: number;
  private readonly program: GPUExpressionProgram;
  private readonly stageLowerings: readonly GPUGraphOperationLowering[];
  private readonly compiler: GPUGraphCompiler;
  private readonly kernels = new Map<
    GPUExpressionStep,
    Pick<GPUExpressionKernel, 'lower' | 'destroy'>
  >();
  /** Predicate variants are shared across unrolled iterations with identical guards. */
  private readonly guardedPasses = new Map<
    GPUFullscreenDrawStep,
    Map<string, GPUShaderPassKernel>
  >();
  private readonly shaderPasses = new Map<GPUFullscreenDrawStep, GPUShaderPassKernel>();
  private destroyed = false;
  private runningCPU = false;
  private cpuExecution?: GPUCPUExecution;
  /** Whether this program accepts createInvocation() with GPU-resident bindings and a caller's encoder. */
  get supportsCallerOwnedEncoding(): boolean {
    return !this.program.requiresCPUExecution;
  }

  /**
   * Prepares a semantic program for repeated execution with the selected results and custom
   * lowerings.
   */
  constructor(
    readonly device: Device,
    source: Pick<GPUGraph, 'clone'>,
    options: GPUGraphCompileOptions = {},
    lowerings?: readonly GPUGraphOperationLowering[]
  ) {
    if (device.type !== 'webgpu' && device.type !== 'webgl')
      throw new Error('GPUGraph execution requires WebGPU or WebGL 2');
    this.checkDevice();
    this.program = new GPUExpressionProgram(source, options);
    if (device.type === 'webgl') {
      // Check before fusion can eliminate a WebGPU-only producer.
      if (this.program.expressions.some(plan => !plan.operation.definition.lowerWebGL))
        throw new Error('Expression requires WebGPU');
      if (
        this.program.textures.some(
          texture =>
            !supportsWebGLDrawTexture(
              texture,
              this.program.bindingOperations,
              this.program.operationContracts
            )
        )
      )
        throw new Error('GPUGraph texture execution requires WebGPU');
    }
    this.stageLowerings = lowerings ?? options.lowerings ?? [];
    this.fuseExpressions = options.fuseExpressions ?? false;
    this.maxCachedExecutables = options.maxCachedExecutables ?? 1;
    if (!Number.isSafeInteger(this.maxCachedExecutables) || this.maxCachedExecutables < 0)
      throw new Error('Invalid executable cache limit');
    this.maxCachedTransientBytes = options.maxCachedTransientBytes ?? Number.MAX_SAFE_INTEGER;
    if (!Number.isSafeInteger(this.maxCachedTransientBytes) || this.maxCachedTransientBytes < 0)
      throw new Error('Invalid transient cache budget');
    // All expression definitions share the same planner, including mixed operation graphs.
    const planner = this.program.expressions[0]?.operation.definition[expressionPlanner];
    this.fusion = planner
      ? planner.planExpressionFusion(
          this.program,
          this.fuseExpressions,
          device.limits.maxStorageBuffersPerShaderStage,
          this.stageLowerings.length > 0
        )
      : {
          operations: this.program.operations,
          plans: [],
          decisions: [],
          removed: new Set<string>(),
          changes: [],
          eliminated: []
        };
    if (planner && device.type === 'webgpu' && !this.stageLowerings.length) {
      this.stateUpdate = planner.planStateUpdate(this.program);
    }
    this.compiler = new GPUGraphCompiler(device, [
      ...(lowerings ?? options.lowerings ?? []),
      {
        type: 'fullscreen-draw',
        lower: (operation: GPUFullscreenDrawStep, context) =>
          context[lowerGuardedFullscreen]!(predicates => {
            if (!predicates.length) return this.shaderPasses.get(operation)!.lower(context);
            let variants = this.guardedPasses.get(operation);
            if (!variants) {
              variants = new Map();
              this.guardedPasses.set(operation, variants);
            }
            const key = JSON.stringify(predicates);
            let kernel = variants.get(key);
            if (!kernel) {
              kernel = new operation.definition.lowerWebGPU(
                this.device,
                operation,
                this.program,
                predicates
              );
              variants.set(key, kernel);
            }
            kernel.lower(context);
          })
      },
      {
        type: 'expression',
        lower: (operation: GPUExpressionStep, context) =>
          this.kernels.get(operation)!.lower(context)
      }
    ]);
    if (this.program.requiresCPUExecution) {
      this.cpuExecution = this.createCPUExecution();
      return;
    }
    validateBackendOperations(
      this.program.operations,
      this.compiler,
      this.program.operationContracts
    );
    try {
      for (const plan of this.stateUpdate ? [this.stateUpdate] : this.fusion.plans)
        this.kernels.set(
          plan.operation,
          new plan.operation.definition[device.type === 'webgl' ? 'lowerWebGL' : 'lowerWebGPU']!(
            device,
            this.program,
            plan
          )
        );
      for (const operation of this.program.bindingOperations)
        if (operation instanceof GPUFullscreenDrawStep)
          this.shaderPasses.set(
            operation,
            new operation.definition.lowerWebGPU(device, operation, this.program)
          );
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  /** Bind borrowed state by default, or allocate independent copies explicitly. */
  createState(
    bindings: StateBindings<State>,
    options: GPUGraphStateOptions = {}
  ): GPUGraphState<StateBindings<State>> {
    // State creation requires a live compiled program; its lifetime is independent afterward.
    assert(!this.destroyed);
    this.checkDevice();
    return new GPUGraphState(
      this.device,
      this.program,
      this.program.vectors.filter(value => value.role === 'state'),
      bindings,
      options
    );
  }

  /**
   * Resolves one invocation's inputs and state, executes the program, and returns its selected
   * outputs.
   */
  run(
    supplied: GPUGraphBindingsFor<Outputs, Inputs, State>,
    options: GPUGraphRunOptions<Outputs> = {}
  ): Promise<Outputs> {
    return this.execute(supplied, options);
  }

  /** Inspect logical stages without allocating or binding resources. */
  inspect(): GPUGraphExecutionPlan {
    const plan = inspectExecutionPlan(this.program);
    plan.cache = {
      ...this.cacheCounters,
      capacity: this.maxCachedExecutables,
      idle: this.cached.size,
      transientBytes: this.cachedTransientBytes
    };
    if (this.fusion.changes.length) plan.optimizations = this.fusion.changes;
    if (!this.program.requiresCPUExecution && this.fusion.decisions.length)
      plan.fusion = this.fusion.decisions;
    return plan;
  }

  /** Format the logical plan for logging. */
  explain(): string {
    const plan = this.inspect();
    return [
      ...plan.stages.map(
        (stage, index) =>
          `Stage ${index} ${stage.location.toUpperCase()} — ${stage.operations.join(', ')} (${stage.reason})`
      ),
      ...(plan.optimizations ?? []),
      ...(plan.fusion ?? []).map(
        pair =>
          `${pair.producer} → ${pair.consumer} · ${pair.fused ? 'fused' : 'separate'} (${pair.reason})`
      ),
      ...plan.transfers.map(
        transfer => `${transfer.direction} ${transfer.name} (${transfer.reason})`
      ),
      ...plan.outputs.map(output => `${output.name} → ${output.location.toUpperCase()}`)
    ].join('\n');
  }

  /** Collect per-invocation diagnostics. GPU timing can introduce synchronization. */
  async runWithReport(
    supplied: GPUGraphBindingsFor<Outputs, Inputs, State>,
    options: GPUGraphRunOptions<Outputs> & {gpuTiming?: boolean} = {}
  ): Promise<{outputs: Outputs; report: GPUGraphExecutionReport}> {
    const start = performance.now();
    const report: GPUGraphExecutionReport = {
      plan: this.inspect(),
      stages: [],
      transfers: [],
      submissionCount: 0,
      commandGraphCompilationCount: 0,
      cpuReadbackCount: 0,
      uploadCount: 0,
      elapsedMilliseconds: 0
    };
    const {gpuTiming, ...runOptions} = options;
    const outputs = await this.execute(supplied, runOptions, report, gpuTiming);
    report.elapsedMilliseconds = performance.now() - start;
    report.cpuReadbackCount = report.transfers.filter(
      transfer => transfer.direction === 'readback'
    ).length;
    report.uploadCount = report.transfers.length - report.cpuReadbackCount;
    return {outputs, report};
  }

  private createCPUExecution(): GPUCPUExecution {
    return new GPUCPUExecution(
      this.device,
      this.program,
      (source, outputs, contracts) =>
        new CompiledGPUGraph<Record<string, GPUVector>>(
          this.device,
          source,
          {
            outputs,
            fuseExpressions: this.fuseExpressions,
            maxCachedExecutables: this.maxCachedExecutables,
            maxCachedTransientBytes: this.maxCachedTransientBytes,
            [compiledOperationContracts]: contracts
          },
          this.stageLowerings
        )
    );
  }

  private async execute(
    supplied: GPUGraphBindingsFor<Outputs, Inputs, State>,
    options: GPUGraphRunOptions<Outputs>,
    report?: GPUGraphExecutionReport,
    gpuTiming?: boolean
  ): Promise<Outputs> {
    assert(!this.destroyed && !this.runningCPU);
    this.checkDevice();
    const resolved = this.program.resolveBindings(supplied, options);
    const {bindings} = resolved;
    const useCPU =
      this.program.requiresCPUExecution ||
      Object.values(bindings).some(value => value instanceof CPUVector);
    if (!this.cpuExecution && useCPU) this.cpuExecution = this.createCPUExecution();
    if (useCPU && this.cpuExecution) {
      // Dynamic CPU outputs are owned by the invocation, not caller-provided targets.
      assert(
        !resolved.options.outputTargets || Object.keys(resolved.options.outputTargets).length === 0
      );
      this.runningCPU = true;
      try {
        return (await this.cpuExecution.run(
          resolved.bindings,
          this.program.outputLocations,
          report,
          gpuTiming
        )) as Outputs;
      } finally {
        this.runningCPU = false;
      }
    }
    const start = report ? performance.now() : 0;
    const execution = this.prepareResolved(supplied, resolved);
    if (report && execution.cacheStatus !== 'hit') report.commandGraphCompilationCount++;
    let querySet: QuerySet | undefined;
    let encoder: CommandEncoder | undefined;
    try {
      const preparationMilliseconds = report ? performance.now() - start : 0;
      if (gpuTiming && this.device.features.has('timestamp-query')) {
        const count = execution.inspect().memory.nodeOrder.length * 2;
        if (count && count <= 4096)
          querySet = this.device.createQuerySet({type: 'timestamp', count});
      }
      encoder = this.device.createCommandEncoder(
        querySet ? {timeProfilingQuerySet: querySet} : undefined
      );
      const encoding = execution.encode(encoder);
      this.device.submit(encoder.finish());
      if (report) {
        report.submissionCount++;
        const timings =
          querySet && encoding.canReadGPUTimings
            ? await encoding.readTimings().catch(() => undefined)
            : undefined;
        report.stages.push({
          location: 'gpu',
          ...execution.inspect(),
          preparationMilliseconds,
          encoding: encoding.stats,
          timings
        });
        for (const operation of this.program.bindingOperations) {
          if (operation instanceof GPUUploadOperation)
            report.transfers.push({
              name: operation.output,
              direction: 'upload',
              reason: 'Vector upload',
              bytes:
                operation.chunkLengths.reduce((sum, length) => sum + length, 0) *
                getGPUVectorFormatInfo(operation.format).byteLength
            });
        }
      }
      return execution.outputs;
    } catch (error) {
      execution.discard();
      throw error;
    } finally {
      execution.destroy();
      encoder?.destroy();
      querySet?.destroy();
    }
  }

  /** Specialize a GPU-only graph once and keep its resources until executable destruction. */
  instantiate(
    supplied: GPUGraphBindingsFor<Outputs, Inputs, State, false>,
    options: GPUGraphRunOptions<Outputs> = {}
  ): GPUGraphExecutable<Outputs, Inputs> {
    assert(!this.destroyed);
    if (!this.supportsCallerOwnedEncoding)
      throw new Error('Persistent execution requires GPU-resident results and operations');
    const resolved = this.program.resolveBindings(supplied, options);
    const state = (supplied as GPUGraphExecutionBindings).state;
    const releaseState = state instanceof GPUGraphState ? state.retain(this.program) : undefined;
    try {
      return this.prepareExecution(resolved.bindings, resolved.options, releaseState, true);
    } catch (error) {
      releaseState?.();
      throw error;
    }
  }

  /** Bind one invocation without encoding or submitting commands. */
  createInvocation(
    supplied: GPUGraphBindingsFor<Outputs, Inputs, State, false>,
    options: GPUGraphRunOptions<Outputs> = {}
  ): GPUGraphInvocation<Outputs> {
    // A destroyed compiled program cannot encode further work.
    assert(!this.destroyed);
    if (!this.supportsCallerOwnedEncoding)
      throw new Error('CPU operations require asynchronous run(), not createInvocation()');
    return this.prepareResolved(supplied, this.program.resolveBindings(supplied, options));
  }

  private prepareResolved(
    supplied: GPUGraphRunBindings | GPUGraphExecutionBindings<Outputs>,
    resolved: ReturnType<GPUExpressionProgram['resolveBindings']>
  ): GPUGraphInvocation<Outputs> {
    const state = (supplied as GPUGraphExecutionBindings).state;
    const releaseState = state instanceof GPUGraphState ? state.retain(this.program) : undefined;
    try {
      return this.prepareExecution(resolved.bindings, resolved.options, releaseState);
    } catch (error) {
      releaseState?.();
      throw error;
    }
  }

  /** Specializations for persistent instances never enter the idle cache. */
  private prepareExecution(
    bindings: GPUGraphRunBindings,
    options: GPUGraphRunOptions,
    releaseState: (() => void) | undefined,
    persistent: true
  ): GPUGraphExecutable<Outputs, Inputs>;
  /** One invocation may lease a matching idle specialization. */
  private prepareExecution(
    bindings: GPUGraphRunBindings,
    options: GPUGraphRunOptions,
    releaseState?: () => void
  ): GPUGraphInvocation<Outputs>;
  /** Share lowering, validation and failure cleanup between execution modes. */
  private prepareExecution(
    bindings: GPUGraphRunBindings,
    options: GPUGraphRunOptions,
    releaseState?: () => void,
    persistent = false
  ): GPUGraphInvocation<Outputs> | GPUGraphExecutable<Outputs, Inputs> {
    this.checkDevice();
    let packed: GPUExecutableParameters | undefined;
    const invocation = this.program.prepare(
      this.device,
      bindings,
      options,
      true,
      this.fusion.removed,
      !this.stageLowerings.length
    );
    let executable: CompiledGPUCommandGraph | undefined;
    try {
      for (const kernel of this.shaderPasses.values())
        kernel.validateTextures(invocation.textures!.values, invocation.textures!.transient);
      const candidate =
        !persistent && !this.maxCachedExecutables
          ? 'Cache disabled'
          : this.stageLowerings.length
            ? 'Custom lowering'
            : getExpressionBindings(invocation);
      const slots = typeof candidate === 'string' ? undefined : candidate;
      if (persistent && !slots) throw new Error('Cannot instantiate graph: ' + candidate);
      const entry = !persistent && slots && this.cached.get(slots.key);
      if (!persistent) {
        if (!slots) this.cacheCounters.bypasses++;
        else if (entry) this.cacheCounters.hits++;
        else this.cacheCounters.misses++;
      }
      if (slots && entry) {
        this.removeIdleEntry(entry);
        executable = entry.executable;
        for (const name of Object.keys(entry.parameters)) {
          const value = bindings[name];
          assert(typeof value === 'number');
          entry.parameters[name] = value;
        }
        return this.leaseExecutable(invocation, entry, slots, 'hit', releaseState);
      }
      // Slot validation requires disjoint, dense storage for every chunk and
      // every other input. Fall back to the original copy for unknown aliases.
      const update = slots ? this.stateUpdate : undefined;
      if (this.stateUpdate && !update) {
        // Build the fallback pipeline only when a binding requires it.
        const original = this.program.expressions[0];
        if (!this.kernels.has(original.operation)) {
          this.kernels.set(
            original.operation,
            new original.operation.definition.lowerWebGPU(this.device, this.program, original)
          );
        }
      }
      const resolved = new GPUGraph();
      for (const scalar of this.program.scalars) resolved.compiler.scalar(scalar.id, scalar.format);
      const vectors: Record<string, GPUVector> = Object.create(null);
      const scalars: Record<string, number> = Object.create(null);
      for (const [name, value] of invocation.values) {
        if (typeof value === 'number') scalars[name] = value;
        else if (
          !this.fusion.removed.has(name) &&
          this.program.vectors.some(vector => vector.id === name)
        )
          vectors[name] = value;
      }
      for (const [name, value] of Object.entries(bindings)) {
        if (typeof value === 'number') scalars[name] = value;
      }
      for (const vector of this.program.vectors) {
        if (this.fusion.removed.has(vector.id) || update?.stateUpdate?.intermediate === vector.id)
          continue;
        const binding = vectors[vector.id];
        const transient = invocation.transientVectors.get(vector.id);
        if (transient) {
          resolved.addDeclaration(
            vector.id,
            {
              type: 'vector',
              format: vector.format,
              length: transient.length,
              chunkLengths: transient.chunkLengths
            },
            'value'
          );
          continue;
        }
        if (!binding && vector.length === undefined)
          throw new Error(`Missing length or execution binding for ${vector.id}`);
        resolved.compiler.vector(vector.id, vector.format, binding?.length ?? vector.length, {
          external: Boolean(binding),
          chunkLengths: binding?.data.map(chunk => chunk.length) ?? vector.chunkLengths
        });
      }
      const textures: Record<string, GPUGraphTextureBinding> = Object.create(null);
      for (const texture of this.program.textures) {
        const scratch = invocation.textures!.transient.get(texture.id);
        if (scratch) {
          resolved.compiler.texture(texture.id, {...scratch, external: false});
          continue;
        }
        const binding = invocation.textures!.values.get(texture.id)!;
        const info = getTextureBindingInfo(binding);
        resolved.compiler.texture(texture.id, {
          format: info.format,
          dimension: info.dimension,
          width: info.width,
          height: info.height,
          depth: info.depth,
          mipLevels: info.mipLevels,
          samples: info.samples,
          usage: info.texture.props.usage,
          external: true
        });
        textures[texture.id] = binding;
      }
      resolved.add(update ? update.operation : this.fusion.operations);
      if (persistent)
        packed = new GPUExecutableParameters(this.device, this.program.scalars, scalars);
      const compilation = this.compiler.compile(resolved, {
        [executableParameters]: packed,
        vectors,
        scalars,
        textures,
        [invocationParameters]: slots ? scalars : undefined,
        [compiledOperationContracts]: this.program.operationContracts
      });
      for (const scalar of this.program.scalars) {
        const target = invocation.values.get(scalar.id);
        if (!(target instanceof GPUVector)) continue;
        const source = compilation.scalars.get(scalar.id)!.view;
        const destination = compilation.graph.createVectorImport(
          `${scalar.id}-result`,
          target,
          slots ? Buffer.COPY_DST : undefined
        ).data[0];
        compilation.graph.addCopyPass({
          id: `${scalar.id}-result-copy`,
          resources: [
            {buffer: source, usage: 'copy-source'},
            {buffer: destination, usage: 'copy-destination'}
          ],
          compile: () => ({
            encode: ({commandEncoder, getBuffer}) =>
              commandEncoder.copyBufferToBuffer({
                sourceBuffer: getBuffer(source),
                sourceOffset: source.byteOffset,
                destinationBuffer: getBuffer(destination),
                destinationOffset: destination.byteOffset,
                size: 4
              })
          })
        });
      }
      const lowering = this.fusion.eliminated.length
        ? {...compilation.lowering, eliminated: this.fusion.eliminated}
        : compilation.lowering;
      executable = compilation.graph.compile();
      if (packed && slots) {
        return new GPUGraphExecutable<Outputs, Inputs>(
          this.device,
          invocation,
          executable,
          slots,
          packed,
          bindings,
          {lowering, fusion: this.fusion.decisions, memory: executable.stats},
          () => assert(!this.destroyed),
          releaseState
        );
      }
      if (slots)
        return this.leaseExecutable(
          invocation,
          {key: slots.key, parameters: scalars, executable, lowering},
          slots,
          this.cached.size ? 'layout-change' : 'miss',
          releaseState
        );
      return new GPUGraphInvocation<Outputs>(
        this.device,
        invocation,
        executable,
        lowering,
        () => {
          // Keep the compiled program alive until encoding and submission have completed.
          assert(!this.destroyed);
        },
        releaseState,
        'bypass',
        undefined,
        undefined,
        this.fusion.decisions,
        typeof candidate === 'string' ? candidate : undefined
      );
    } catch (error) {
      packed?.destroy();
      executable?.destroy();
      invocation.destroy();
      throw error;
    }
  }

  /** Return a specialization to the idle slot only when the caller relinquishes scratch. */
  private leaseExecutable(
    invocation: GPUExpressionInvocation,
    entry: GPUExpressionExecutable,
    slots: GPUExpressionBindings,
    status: GPUGraphInvocationPlan['cacheStatus'],
    releaseState?: () => void
  ): GPUGraphInvocation<Outputs> {
    return new GPUGraphInvocation<Outputs>(
      this.device,
      invocation,
      entry.executable,
      entry.lowering,
      () => assert(!this.destroyed),
      releaseState,
      status,
      slots,
      () => {
        if (this.destroyed || this.device.isLost) entry.executable.destroy();
        else if (
          entry.executable.stats.physicalTransientResourceBytes > this.maxCachedTransientBytes
        ) {
          // One oversize frame must not displace smaller useful specializations.
          this.cacheCounters.capacityEvictions++;
          entry.executable.destroy();
        } else {
          if (Object.keys(slots.textures).length) entry.executable.releaseTextureBindings();
          // Concurrent leases of the same layout can finish in either order.
          const previous = this.cached.get(entry.key);
          if (previous) {
            this.removeIdleEntry(previous);
            previous.executable.destroy();
          }
          const bytes = entry.executable.stats.physicalTransientResourceBytes;
          while (
            this.cached.size >= this.maxCachedExecutables ||
            this.cachedTransientBytes > this.maxCachedTransientBytes - bytes
          ) {
            this.cacheCounters.capacityEvictions++;
            const oldest = this.cached.values().next().value!;
            this.removeIdleEntry(oldest);
            oldest.executable.destroy();
          }
          this.cached.set(entry.key, entry);
          this.cachedTransientBytes += bytes;
        }
      },
      this.fusion.decisions,
      status === 'hit'
        ? 'Matching idle layout'
        : status === 'layout-change'
          ? 'No matching shape, offset or texture descriptor'
          : 'No idle executable'
    );
  }

  /** Transfer a cached entry to a lease or evict it without rescanning other layouts. */
  private removeIdleEntry(entry: GPUExpressionExecutable): void {
    this.cached.delete(entry.key);
    this.cachedTransientBytes -= entry.executable.stats.physicalTransientResourceBytes;
  }

  private checkDevice(): void {
    if (this.device.isLost) throw new Error('Recompile GPUGraph on a new device after device loss');
  }

  /** Release idle specializations without affecting outstanding preparations or outputs. */
  clearCache(): void {
    for (const entry of this.cached.values()) entry.executable.destroy();
    this.cached.clear();
    this.cachedTransientBytes = 0;
    this.cpuExecution?.clearCache();
  }

  /** Releases this object at scope exit. */
  [graphDispose](): void {
    this.destroy();
  }

  /**
   * Releases compilation and execution resources held by this program. Caller-provided inputs and
   * state retain their own lifetime.
   */
  destroy(): void {
    // CPU callbacks may still be awaiting input readback or producing output arrays.
    assert(!this.runningCPU);
    this.clearCache();
    this.cpuExecution?.destroy();
    for (const kernel of this.shaderPasses.values()) kernel.destroy();
    this.shaderPasses.clear();
    for (const variants of this.guardedPasses.values())
      for (const kernel of variants.values()) kernel.destroy();
    this.guardedPasses.clear();
    for (const kernel of this.kernels.values()) kernel.destroy();
    this.kernels.clear();
    this.destroyed = true;
  }
}

/** One bound invocation. Outputs remain caller-owned after destruction. */
export class GPUGraphInvocation<Outputs extends GPUGraphOutputs = GPUGraphOutputs> {
  readonly outputs: Outputs;
  private encoded = false;
  private destroyed = false;

  /** @internal Use CompiledGPUGraph.createInvocation(). */
  constructor(
    private readonly device: Device,
    private readonly invocation: GPUExpressionInvocation,
    private readonly executable: CompiledGPUCommandGraph,
    private readonly lowering: GPUGraphInvocationPlan['lowering'],
    private readonly checkProgram: () => void,
    private readonly releaseState?: () => void,
    /** How this execution obtained its command graph. */
    readonly cacheStatus: GPUGraphInvocationPlan['cacheStatus'] = 'bypass',
    private readonly slots?: GPUExpressionBindings,
    private readonly recycle?: () => void,
    private readonly fusion?: GPUGraphInvocationPlan['fusion'],
    private readonly cacheReason?: string
  ) {
    this.outputs = invocation.getOutputs<Outputs>();
  }

  /** Inspect resolved commands and resource estimates without submitting work. */
  inspect(): GPUGraphInvocationPlan {
    return {
      cacheStatus: this.cacheStatus,
      cacheReason: this.cacheReason,
      lowering: this.lowering,
      ...(this.fusion?.length ? {fusion: this.fusion} : {}),
      memory: {...this.executable.stats, nodeOrder: [...this.executable.stats.nodeOrder]}
    };
  }

  /** Append commands once to a caller-owned encoder; never finish or submit it. */
  encode(commandEncoder: CommandEncoder): GPUCommandGraphEncoding {
    // An execution is single-use, and its encoder must belong to the same device.
    assert(!this.destroyed && !this.encoded && commandEncoder.device === this.device);
    this.checkProgram();
    // A partial encoding cannot be retried. Discard the caller's encoder on failure.
    this.encoded = true;
    return this.executable.encode(commandEncoder, {
      parameters: undefined,
      buffers: this.slots?.buffers,
      textures: this.slots?.textures
    });
  }

  /** Releases this object at scope exit. */
  [graphDispose](): void {
    this.destroy();
  }

  /** Release scratch after submission, or after abandoning an unsubmitted encoder. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    try {
      if (this.recycle) this.recycle();
      else this.executable.destroy();
    } finally {
      try {
        this.invocation.finish();
      } finally {
        this.releaseState?.();
      }
    }
  }

  /** @internal run() has no caller to receive allocated outputs when it fails. */
  discard(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    try {
      this.executable.destroy();
    } finally {
      try {
        this.invocation.destroy();
      } finally {
        this.releaseState?.();
      }
    }
  }
}
