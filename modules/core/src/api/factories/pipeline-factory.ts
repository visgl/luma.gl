// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Device} from '../adapter/device';
import {ComputePipeline, type ComputePipelineProps} from '../adapter/resources/compute-pipeline';
import {
  getPipelineDepthStencilFormat,
  RenderPipeline,
  type RenderPipelineProps
} from '../adapter/resources/render-pipeline';
import {DeviceResource} from '../adapter/resources/device-resource';
import {PendingRenderPipeline} from '../adapter/resources/pending-render-pipeline';
import type {SharedRenderPipeline} from '../adapter/resources/shared-render-pipeline';
import {log} from '../utils/log';
import {uid} from '../utils/uid';
import type {CoreModuleState} from './core-module-state';
import {getRenderPipelineParameterKey} from './render-pipeline-parameter-key';

export type PipelineFactoryProps = RenderPipelineProps;

type CacheItem<ResourceT extends DeviceResource<any>> = {resource: ResourceT; useCount: number};
type PendingCacheItem<ResourceT extends DeviceResource<any>> = {
  promise: Promise<ResourceT>;
  useCount: number;
};

const asyncCompilationByDevice = new WeakMap<Device, Promise<unknown>[]>();

/**
 * A prewarm scope, from `PipelineFactory.beginPrewarm()`.
 *
 * While the scope is open, `createRenderPipeline()` issues the native link of each new shared
 * WebGL program and returns a `PendingRenderPipeline`. It reads no link status and no layout,
 * so the links run in parallel while the main thread continues.
 */
export type PipelinePrewarm = {
  /** False when the scope has no effect: not WebGL, a debug device, or no parallel links. */
  readonly active: boolean;
  /** The number of shared programs that the scope holds. */
  readonly programCount: number;
  /** Drops the scope's hold on its programs. Programs without other users are destroyed. */
  release(): void;
};

class PrewarmScope implements PipelinePrewarm {
  readonly active: boolean;
  closed = false;
  private readonly _programs = new Map<SharedRenderPipeline, PipelineFactory>();

  constructor(active: boolean) {
    this.active = active;
  }

  get programCount(): number {
    return this._programs.size;
  }

  /** Holds `program` once, so that it stays cached after its pending pipelines are released. */
  hold(factory: PipelineFactory, program: SharedRenderPipeline): void {
    if (!this._programs.has(program)) {
      this._programs.set(program, factory);
      factory._retainSharedRenderPipeline(program);
    }
  }

  async waitForLinks(): Promise<void> {
    await Promise.all([...this._programs.keys()].map(program => program.waitForLink()));
  }

  release(): void {
    for (const [program, factory] of this._programs) {
      factory._releaseSharedRenderPipeline(program);
    }
    this._programs.clear();
  }
}

const prewarmByDevice = new WeakMap<Device, PrewarmScope>();

/**
 * Efficiently creates / caches pipelines
 */
export class PipelineFactory {
  static defaultProps: Required<PipelineFactoryProps> = {...RenderPipeline.defaultProps};

  /** Get the singleton default pipeline factory for the specified device */
  static getDefaultPipelineFactory(device: Device): PipelineFactory {
    const moduleData = device.getModuleData<CoreModuleState>('@luma.gl/core');
    moduleData.defaultPipelineFactory ||= new PipelineFactory(device);
    return moduleData.defaultPipelineFactory;
  }

  /**
   * Opens a synchronous construction scope that collects asynchronous pipeline work.
   *
   * Orchestrators use this while constructing several independent pipeline owners. The scope must
   * be closed before yielding back to the event loop.
   *
   * @internal
   */
  static beginAsyncCompilation(device: Device): Promise<unknown>[] {
    if (asyncCompilationByDevice.has(device)) {
      throw new Error('An asynchronous pipeline compilation scope is already active');
    }
    const compilation: Promise<unknown>[] = [];
    asyncCompilationByDevice.set(device, compilation);
    return compilation;
  }

  /** @internal Returns the construction scope currently collecting pipelines for this device. */
  static getAsyncCompilation(device: Device): Promise<unknown>[] | undefined {
    return asyncCompilationByDevice.get(device);
  }

  /** @internal Closes a construction scope before its promises are awaited. */
  static endAsyncCompilation(device: Device, compilation: Promise<unknown>[]): void {
    if (asyncCompilationByDevice.get(device) !== compilation) {
      throw new Error('The asynchronous pipeline compilation scope is not active');
    }
    asyncCompilationByDevice.delete(device);
  }

  /**
   * Opens a prewarm scope on `device`. Create pipeline owners (for example models) as usual,
   * then close the scope with `endPrewarm()` before yielding to the event loop.
   *
   * Inside the scope, each new shared WebGL program issues its native link, and owners get a
   * `PendingRenderPipeline`. After the scope, owners create real pipelines, which reuse the
   * linked programs. The scope has no effect on WebGPU, on debug devices, without shared or
   * cached pipelines, and without `KHR_parallel_shader_compile`.
   */
  static beginPrewarm(device: Device): PipelinePrewarm {
    if (prewarmByDevice.has(device)) {
      throw new Error('A pipeline prewarm scope is already active');
    }
    const {props} = device;
    const active =
      device.type === 'webgl' &&
      Boolean(props._cachePipelines && props._sharePipelines) &&
      !props.debug &&
      device._supportsParallelLinkWebGL();
    const scope = new PrewarmScope(active);
    if (active) {
      prewarmByDevice.set(device, scope);
      // A scope that stays open would keep every later pipeline pending.
      queueMicrotask(() => {
        if (!scope.closed) {
          log.warn('PipelineFactory: prewarm scope closed at the end of the task')();
          PipelineFactory.endPrewarm(device, scope).catch(() => {});
        }
      });
    }
    return scope;
  }

  /**
   * Closes a prewarm scope. Resolves when the native links of all its programs are complete.
   * Call `prewarm.release()` when the programs need not stay cached any longer.
   */
  static endPrewarm(device: Device, prewarm: PipelinePrewarm): Promise<void> {
    const scope = prewarm as PrewarmScope;
    if (!scope.active || scope.closed) {
      return Promise.resolve();
    }
    if (prewarmByDevice.get(device) !== scope) {
      throw new Error('The pipeline prewarm scope is not active');
    }
    scope.closed = true;
    prewarmByDevice.delete(device);
    return scope.waitForLinks();
  }

  readonly device: Device;

  private _hashCounter: number = 1;
  private readonly _hashes: Record<string, number> = Object.create(null);
  private readonly _renderPipelineCache: Record<string, CacheItem<RenderPipeline>> = {};
  private readonly _computePipelineCache: Record<string, CacheItem<ComputePipeline>> = {};
  private readonly _pendingRenderPipelineCache: Record<string, PendingCacheItem<RenderPipeline>> =
    {};
  private readonly _pendingComputePipelineCache: Record<string, PendingCacheItem<ComputePipeline>> =
    {};
  private readonly _sharedRenderPipelineCache: Record<string, CacheItem<SharedRenderPipeline>> = {};

  get [Symbol.toStringTag](): string {
    return 'PipelineFactory';
  }

  toString(): string {
    return `PipelineFactory(${this.device.id})`;
  }

  constructor(device: Device) {
    this.device = device;
  }

  /**
   * WebGL has two cache layers with different priorities:
   * - `_sharedRenderPipelineCache` owns `WEBGLSharedRenderPipeline` / `WebGLProgram` reuse.
   * - `_renderPipelineCache` owns `RenderPipeline` wrapper reuse.
   *
   * Shared WebGL program reuse is the hard requirement. Wrapper reuse is beneficial,
   * but wrapper cache misses are acceptable if that keeps the cache logic simple and
   * prevents incorrect cache hits.
   *
   * In particular, wrapper hash logic must never force program creation or linked-program
   * introspection just to decide whether a shared WebGL program can be reused.
   */
  /** Return a RenderPipeline matching supplied props. Reuses an equivalent pipeline if already created. */
  createRenderPipeline(props: RenderPipelineProps): RenderPipeline {
    if (!this.device.props._cachePipelines) {
      return this.device.createRenderPipeline(props);
    }

    const prewarm = prewarmByDevice.get(this.device);
    if (prewarm) {
      // Issue the link only. The pending pipeline is not cached: owners replace it later.
      const sharedRenderPipeline = this.createSharedRenderPipeline(props);
      prewarm.hold(this, sharedRenderPipeline);
      return new PendingRenderPipeline(this.device, {
        ...props,
        id: `${props.id || 'pipeline'}-pending`,
        _sharedRenderPipeline: sharedRenderPipeline
      });
    }

    const cache = this._renderPipelineCache;
    const hash = this._hashRenderPipeline(props);

    let pipeline: RenderPipeline = cache[hash]?.resource;
    if (!pipeline) {
      pipeline = this.device.createRenderPipeline(this._getCachedRenderPipelineProps(props));
      pipeline.hash = hash;
      cache[hash] = {resource: pipeline, useCount: 1};
      if (this.device.props.debugFactories) {
        log.log(3, `${this}: ${pipeline} created, count=${cache[hash].useCount}`)();
      }
    } else {
      cache[hash].useCount++;
      if (this.device.props.debugFactories) {
        log.log(
          3,
          `${this}: ${cache[hash].resource} reused, count=${cache[hash].useCount}, (id=${props.id})`
        )();
      }
    }

    return pipeline;
  }

  /**
   * Asynchronously returns a render pipeline matching the supplied props.
   *
   * Concurrent requests for an equivalent pipeline share one pending backend compilation.
   */
  async createRenderPipelineAsync(props: RenderPipelineProps): Promise<RenderPipeline> {
    if (!this.device.props._cachePipelines) {
      return await this.device.createRenderPipelineAsync(props);
    }

    const hash = this._hashRenderPipeline(props);
    return await this._createPipelineAsync(
      this._renderPipelineCache,
      this._pendingRenderPipelineCache,
      hash,
      () => this.device.createRenderPipelineAsync(this._getCachedRenderPipelineProps(props))
    );
  }

  /** Return a ComputePipeline matching supplied props. Reuses an equivalent pipeline if already created. */
  createComputePipeline(props: ComputePipelineProps): ComputePipeline {
    if (!this.device.props._cachePipelines) {
      return this.device.createComputePipeline(props);
    }

    const allProps: Required<ComputePipelineProps> = {...ComputePipeline.defaultProps, ...props};

    const cache = this._computePipelineCache;
    const hash = this._hashComputePipeline(allProps);

    let pipeline: ComputePipeline = cache[hash]?.resource;
    if (!pipeline) {
      pipeline = this.device.createComputePipeline({
        ...allProps,
        id: allProps.id ? `${allProps.id}-cached` : undefined
      });
      pipeline.hash = hash;
      cache[hash] = {resource: pipeline, useCount: 1};
      if (this.device.props.debugFactories) {
        log.log(3, `${this}: ${pipeline} created, count=${cache[hash].useCount}`)();
      }
    } else {
      cache[hash].useCount++;
      if (this.device.props.debugFactories) {
        log.log(
          3,
          `${this}: ${cache[hash].resource} reused, count=${cache[hash].useCount}, (id=${props.id})`
        )();
      }
    }

    return pipeline;
  }

  /**
   * Asynchronously returns a compute pipeline matching the supplied props.
   *
   * Concurrent requests for an equivalent pipeline share one pending backend compilation.
   */
  async createComputePipelineAsync(props: ComputePipelineProps): Promise<ComputePipeline> {
    if (!this.device.props._cachePipelines) {
      return await this.device.createComputePipelineAsync(props);
    }

    const allProps: Required<ComputePipelineProps> = {...ComputePipeline.defaultProps, ...props};
    const hash = this._hashComputePipeline(allProps);
    return await this._createPipelineAsync(
      this._computePipelineCache,
      this._pendingComputePipelineCache,
      hash,
      () =>
        this.device.createComputePipelineAsync({
          ...allProps,
          id: allProps.id ? `${allProps.id}-cached` : undefined
        })
    );
  }

  release(pipeline: RenderPipeline | ComputePipeline): void {
    if (pipeline instanceof PendingRenderPipeline) {
      this.releaseSharedRenderPipeline(pipeline);
      pipeline.destroy();
      return;
    }
    if (!this.device.props._cachePipelines) {
      pipeline.destroy();
      return;
    }

    const cache = this._getCache(pipeline);
    const hash = pipeline.hash;

    cache[hash].useCount--;
    if (cache[hash].useCount === 0) {
      this._destroyPipeline(pipeline);
      if (this.device.props.debugFactories) {
        log.log(3, `${this}: ${pipeline} released and destroyed`)();
      }
    } else if (cache[hash].useCount < 0) {
      log.error(`${this}: ${pipeline} released, useCount < 0, resetting`)();
      cache[hash].useCount = 0;
    } else if (this.device.props.debugFactories) {
      log.log(3, `${this}: ${pipeline} released, count=${cache[hash].useCount}`)();
    }
  }

  createSharedRenderPipeline(props: RenderPipelineProps): SharedRenderPipeline {
    const sharedPipelineHash = this._hashSharedRenderPipeline(props);
    let sharedCacheItem = this._sharedRenderPipelineCache[sharedPipelineHash];
    if (!sharedCacheItem) {
      // Inside an asynchronous compilation scope, defer the link status read so that the
      // scope's programs link in parallel. Debug devices keep the immediate check.
      const deferLinkStatus =
        Boolean(asyncCompilationByDevice.get(this.device) || prewarmByDevice.get(this.device)) &&
        !this.device.props.debug;
      const sharedRenderPipeline = this.device._createSharedRenderPipelineWebGL(props, {
        deferLinkStatus
      });
      sharedCacheItem = {resource: sharedRenderPipeline, useCount: 0};
      this._sharedRenderPipelineCache[sharedPipelineHash] = sharedCacheItem;
    }
    sharedCacheItem.useCount++;
    return sharedCacheItem.resource;
  }

  releaseSharedRenderPipeline(pipeline: RenderPipeline): void {
    if (pipeline.sharedRenderPipeline) {
      this._releaseSharedRenderPipeline(pipeline.sharedRenderPipeline);
    }
  }

  /** @internal Adds one user to a cached shared program. */
  _retainSharedRenderPipeline(sharedRenderPipeline: SharedRenderPipeline): void {
    const sharedPipelineHash = this._hashSharedRenderPipeline(sharedRenderPipeline.props);
    const sharedCacheItem = this._sharedRenderPipelineCache[sharedPipelineHash];
    if (sharedCacheItem?.resource === sharedRenderPipeline) {
      sharedCacheItem.useCount++;
    }
  }

  /** @internal Removes one user from a cached shared program, and destroys it at zero. */
  _releaseSharedRenderPipeline(sharedRenderPipeline: SharedRenderPipeline): void {
    const sharedPipelineHash = this._hashSharedRenderPipeline(sharedRenderPipeline.props);
    const sharedCacheItem = this._sharedRenderPipelineCache[sharedPipelineHash];
    if (!sharedCacheItem) {
      return;
    }

    sharedCacheItem.useCount--;
    if (sharedCacheItem.useCount === 0) {
      sharedCacheItem.resource.destroy();
      delete this._sharedRenderPipelineCache[sharedPipelineHash];
    }
  }

  // PRIVATE

  private async _createPipelineAsync<ResourceT extends RenderPipeline | ComputePipeline>(
    cache: Record<string, CacheItem<ResourceT>>,
    pendingCache: Record<string, PendingCacheItem<ResourceT>>,
    hash: string,
    create: () => Promise<ResourceT>
  ): Promise<ResourceT> {
    const cachedItem = cache[hash];
    if (cachedItem) {
      cachedItem.useCount++;
      return cachedItem.resource;
    }
    const pendingItem = pendingCache[hash];
    if (pendingItem) {
      pendingItem.useCount++;
      return await pendingItem.promise;
    }

    const item: PendingCacheItem<ResourceT> = {promise: undefined!, useCount: 1};
    item.promise = create()
      .then(pipeline => {
        delete pendingCache[hash];
        const synchronousItem = cache[hash];
        if (synchronousItem) {
          synchronousItem.useCount += item.useCount;
          pipeline.destroy();
          if (pipeline instanceof RenderPipeline) {
            this.releaseSharedRenderPipeline(pipeline);
          }
          return synchronousItem.resource;
        }
        pipeline.hash = hash;
        cache[hash] = {resource: pipeline, useCount: item.useCount};
        return pipeline;
      })
      .catch(error => {
        delete pendingCache[hash];
        throw error;
      });
    pendingCache[hash] = item;
    return await item.promise;
  }

  /** Destroy a cached pipeline, removing it from the cache if configured to do so. */
  private _destroyPipeline(pipeline: RenderPipeline | ComputePipeline): boolean {
    const cache = this._getCache(pipeline);

    if (!this.device.props._destroyPipelines) {
      return false;
    }

    delete cache[pipeline.hash];
    pipeline.destroy();
    if (pipeline instanceof RenderPipeline) {
      this.releaseSharedRenderPipeline(pipeline);
    }
    return true;
  }

  /** Get the appropriate cache for the type of pipeline */
  private _getCache(
    pipeline: RenderPipeline | ComputePipeline
  ): Record<string, CacheItem<RenderPipeline>> | Record<string, CacheItem<ComputePipeline>> {
    let cache:
      | Record<string, CacheItem<RenderPipeline>>
      | Record<string, CacheItem<ComputePipeline>>
      | undefined;
    if (pipeline instanceof ComputePipeline) {
      cache = this._computePipelineCache;
    }
    if (pipeline instanceof RenderPipeline) {
      cache = this._renderPipelineCache;
    }
    if (!cache) {
      throw new Error(`${this}`);
    }
    if (!cache[pipeline.hash]) {
      throw new Error(`${this}: ${pipeline} matched incorrect entry`);
    }
    return cache;
  }

  /** Calculate a hash based on all the inputs for a compute pipeline */
  private _hashComputePipeline(props: ComputePipelineProps): string {
    // This cache is device-local and separate from render pipeline caches.
    const shaderHash = this._getHash(props.shader.source);
    const configurationHash = this._getHash(
      JSON.stringify([props.shaderLayout, props.entryPoint ?? 'main', props.constants])
    );
    return `${shaderHash}/${configurationHash}`;
  }

  /** Builds backend creation props only on a cache miss, including WebGL program sharing. */
  private _getCachedRenderPipelineProps(props: RenderPipelineProps): RenderPipelineProps {
    const id = Object.hasOwn(props, 'id') ? props.id : RenderPipeline.defaultProps.id;
    const sharedRenderPipeline =
      this.device.type === 'webgl' && this.device.props._sharePipelines
        ? this.createSharedRenderPipeline(props)
        : undefined;
    return {
      ...props,
      id: id ? `${id}-cached` : uid('unnamed-cached'),
      _sharedRenderPipeline: sharedRenderPipeline
    };
  }

  /** Calculate a hash based on all the inputs for a render pipeline */
  private _hashRenderPipeline(props: RenderPipelineProps): string {
    // Backend-specific hashing requirements:
    // - WebGPU hash keys must include every immutable descriptor-shaping input that can
    //   change the created `GPURenderPipeline`, including attachment formats.
    // - WebGL hash keys only govern wrapper reuse. They must remain compatible with
    //   shared-program reuse and must not depend on linked-program introspection just
    //   to decide whether a shared `WebGLProgram` can be reused.
    //
    // General exclusions:
    // - `id`, `handle`: resource identity / caller-supplied handles, not cache shape
    // - `bindings`: mutable per-pipeline compatibility state
    // - `disableWarnings`: logging only, no rendering impact
    // - `vsConstants`, `fsConstants`: currently unused by pipeline creation
    const vsHash = props.vs ? this._getHash(props.vs.source) : 0;
    const fsHash = props.fs ? this._getHash(props.fs.source) : 0;
    const shaderLayoutHash = this._getHash(JSON.stringify(props.shaderLayout ?? null));
    const bufferLayoutHash = this._getHash(JSON.stringify(props.bufferLayout) ?? '[]');
    const topology = props.topology ?? RenderPipeline.defaultProps.topology;

    if (this.device.type === 'webgl') {
      const varyingHash = this._getWebGLVaryingHash(props);
      const uniformBlockLayoutHash = this._getHash(
        JSON.stringify(props._uniformBlockLayouts) ?? '[]'
      );
      const parameterHash = this._getHash(
        getRenderPipelineParameterKey(props.parameters, true, true)
      );
      return `webgl/R/${vsHash}/${fsHash}V${varyingHash}T${topology}P${parameterHash}SL${shaderLayoutHash}UBL${uniformBlockLayoutHash}BL${bufferLayoutHash}`;
    }

    const vertexEntryPoint =
      (props.vertexEntryPoint ?? RenderPipeline.defaultProps.vertexEntryPoint) || 'main';
    const fragmentEntryPoint =
      (props.fragmentEntryPoint ?? RenderPipeline.defaultProps.fragmentEntryPoint) || 'main';
    const entryPointHash = this._getHash(
      `${vertexEntryPoint.length}:${vertexEntryPoint}${fragmentEntryPoint}`
    );
    const colorAttachmentFormats = props.colorAttachmentFormats;
    const hasColorTarget = Boolean(
      props.fs &&
        (colorAttachmentFormats ? colorAttachmentFormats[0] : this.device.preferredColorFormat)
    );
    const parameterHash = this._getHash(
      getRenderPipelineParameterKey(props.parameters, false, hasColorTarget)
    );
    const stripIndexFormat =
      topology === 'line-strip' || topology === 'triangle-strip'
        ? (props.parameters?.stripIndexFormat ?? '')
        : '';
    const attachmentHash = this._getWebGPUAttachmentHash(props);
    return `webgpu/R/${vsHash}/${fsHash}T${topology}I${stripIndexFormat}EP${entryPointHash}P${parameterHash}SL${shaderLayoutHash}BL${bufferLayoutHash}A${attachmentHash}`;
  }

  // This is the only gate for shared `WebGLProgram` reuse.
  // Only include inputs that affect program linking or transform-feedback linkage.
  // Wrapper-only concerns such as topology, parameters, attachment formats and layout
  // overrides must not be added here.
  private _hashSharedRenderPipeline(props: RenderPipelineProps): string {
    const vsHash = props.vs ? this._getHash(props.vs.source) : 0;
    const fsHash = props.fs ? this._getHash(props.fs.source) : 0;
    const varyingHash = this._getWebGLVaryingHash(props);
    return `webgl/S/${vsHash}/${fsHash}V${varyingHash}`;
  }

  private _getHash(key: string): number {
    if (this._hashes[key] === undefined) {
      this._hashes[key] = this._hashCounter++;
    }
    return this._hashes[key];
  }

  private _getWebGLVaryingHash(props: RenderPipelineProps): number {
    return this._getHash(`${JSON.stringify(props.varyings) ?? '[]'}/${props.bufferMode ?? ''}`);
  }

  private _getWebGPUAttachmentHash(props: RenderPipelineProps): number {
    const colorFormats = props.colorAttachmentFormats
      ? JSON.stringify(props.colorAttachmentFormats)
      : `["${this.device.preferredColorFormat}"]`;
    const depthFormat = getPipelineDepthStencilFormat(this.device, props);
    return this._getHash(`${colorFormats}/${depthFormat ?? ''}`);
  }
}
