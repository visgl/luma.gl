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

/** Starts the part of a render pipeline hash that depends on the pipeline parameters. */
const PARAMETER_HASH_SEPARATOR = '|';

const asyncCompilationByDevice = new WeakMap<Device, Promise<unknown>[]>();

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

    const hash = this._hashRenderPipeline(props);
    return this._reuseRenderPipeline(hash) ?? this._createCachedRenderPipeline(hash, props);
  }

  /**
   * Returns a pipeline that differs from `pipeline` only in its parameters. `pipeline` must come from
   * this factory. Models call this for each WebGPU draw with parameters, so a cached variant is
   * found without a new hash of the shaders and layouts.
   *
   * @internal
   */
  _createRenderPipelineVariant(
    pipeline: RenderPipeline,
    parameters: RenderPipelineProps['parameters']
  ): RenderPipeline {
    if (!this.device.props._cachePipelines) {
      return this.device.createRenderPipeline({...pipeline.props, parameters});
    }

    const baseHash = pipeline.hash.slice(0, pipeline.hash.lastIndexOf(PARAMETER_HASH_SEPARATOR));
    const hash = baseHash + this._hashRenderPipelineParameters(pipeline.props, parameters);
    return (
      this._reuseRenderPipeline(hash) ??
      this._createCachedRenderPipeline(hash, {...pipeline.props, parameters})
    );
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
    const pipeline = await this._createPipelineAsync(
      this._renderPipelineCache,
      this._pendingRenderPipelineCache,
      hash,
      async () => {
        const cachedProps = this._getCachedRenderPipelineProps(props);
        try {
          return await this.device.createRenderPipelineAsync(cachedProps);
        } catch (error) {
          if (cachedProps._sharedRenderPipeline) {
            this._releaseSharedProgram(cachedProps._sharedRenderPipeline);
          }
          throw error;
        }
      }
    );
    // A synchronous caller can cache a failed wrapper before or during this request.
    const error = pipeline.sharedRenderPipeline?.linkError;
    if (error) {
      this.release(pipeline);
      throw error;
    }
    return pipeline;
  }

  /** Return a ComputePipeline matching supplied props. Reuses an equivalent pipeline if already created. */
  createComputePipeline(props: ComputePipelineProps): ComputePipeline {
    if (!this.device.props._cachePipelines) {
      return this.device.createComputePipeline(props);
    }

    const allProps: Required<ComputePipelineProps> = {...ComputePipeline.defaultProps, ...props};

    const cache = this._computePipelineCache;
    const hash = this._hashComputePipeline(allProps);

    const existing = cache[hash];
    let pipeline: ComputePipeline = existing?.resource;
    if (!pipeline) {
      pipeline = this.device.createComputePipeline({
        ...allProps,
        id: allProps.id ? `${allProps.id}-cached` : undefined
      });
      pipeline.hash = hash;
      cache[hash] = {resource: pipeline, useCount: 1};
    } else {
      existing.useCount++;
    }
    if (this.device.props.debugFactories) {
      this._logPipeline(pipeline, cache[hash].useCount, Boolean(existing));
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
    if (!this.device.props._cachePipelines) {
      pipeline.destroy();
      return;
    }

    const cache = this._getCache(pipeline);
    const item = cache[pipeline.hash];
    item.useCount--;
    if (item.useCount === 0 && this.device.props._destroyPipelines) {
      delete cache[pipeline.hash];
      pipeline.destroy();
      if (pipeline instanceof RenderPipeline) {
        this.releaseSharedRenderPipeline(pipeline);
      }
    } else if (item.useCount < 0) {
      log.error(`${this}: ${pipeline} released, useCount < 0, resetting`)();
      item.useCount = 0;
    }
    if (this.device.props.debugFactories) {
      log.log(3, `${this}: ${pipeline} released, count=${item.useCount}`)();
    }
  }

  createSharedRenderPipeline(props: RenderPipelineProps): SharedRenderPipeline {
    const sharedPipelineHash = this._hashSharedRenderPipeline(props);
    let sharedCacheItem = this._sharedRenderPipelineCache[sharedPipelineHash];
    if (!sharedCacheItem) {
      const sharedRenderPipeline = this.device._createSharedRenderPipelineWebGL(props);
      sharedCacheItem = {resource: sharedRenderPipeline, useCount: 0};
      this._sharedRenderPipelineCache[sharedPipelineHash] = sharedCacheItem;
    }
    sharedCacheItem.useCount++;
    return sharedCacheItem.resource;
  }

  releaseSharedRenderPipeline(pipeline: RenderPipeline): void {
    if (!pipeline.sharedRenderPipeline) {
      return;
    }

    this._releaseSharedProgram(pipeline.sharedRenderPipeline);
  }

  /** Drop one factory reference after wrapper disposal or failed creation, destroying the last one. */
  private _releaseSharedProgram(program: SharedRenderPipeline): void {
    const sharedPipelineHash = this._hashSharedRenderPipeline(program.props);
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

  /** Adds a reference to the cached render pipeline, if there is one. */
  private _reuseRenderPipeline(hash: string): RenderPipeline | undefined {
    const cacheItem = this._renderPipelineCache[hash];
    if (!cacheItem) {
      return undefined;
    }
    cacheItem.useCount++;
    if (this.device.props.debugFactories) {
      this._logPipeline(cacheItem.resource, cacheItem.useCount, true);
    }
    return cacheItem.resource;
  }

  /** Creates a render pipeline and caches it with one reference. */
  private _createCachedRenderPipeline(hash: string, props: RenderPipelineProps): RenderPipeline {
    const pipeline = this.device.createRenderPipeline(this._getCachedRenderPipelineProps(props));
    pipeline.hash = hash;
    this._renderPipelineCache[hash] = {resource: pipeline, useCount: 1};
    if (this.device.props.debugFactories) {
      this._logPipeline(pipeline, 1, false);
    }
    return pipeline;
  }

  /** Log acquisition and the updated reference count for a created or reused pipeline. */
  private _logPipeline(
    pipeline: RenderPipeline | ComputePipeline,
    count: number,
    reused: boolean
  ): void {
    log.log(3, `${this}: ${pipeline} ${reused ? 'reused' : 'created'}, count=${count}`)();
  }

  /** Share pending work and reconcile a synchronous cache entry created during compilation. */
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

  /** Return the owning cache only if the wrapper still matches its entry. */
  private _getCache(
    pipeline: RenderPipeline | ComputePipeline
  ): Record<string, CacheItem<RenderPipeline>> | Record<string, CacheItem<ComputePipeline>> {
    const cache =
      pipeline instanceof ComputePipeline ? this._computePipelineCache : this._renderPipelineCache;
    if (cache[pipeline.hash]?.resource !== pipeline) {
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
      return `webgl/R/${vsHash}/${fsHash}V${varyingHash}T${topology}SL${shaderLayoutHash}UBL${uniformBlockLayoutHash}BL${bufferLayoutHash}${this._hashRenderPipelineParameters(props, props.parameters)}`;
    }

    const vertexEntryPoint =
      (props.vertexEntryPoint ?? RenderPipeline.defaultProps.vertexEntryPoint) || 'main';
    const fragmentEntryPoint =
      (props.fragmentEntryPoint ?? RenderPipeline.defaultProps.fragmentEntryPoint) || 'main';
    const entryPointHash = this._getHash(
      `${vertexEntryPoint.length}:${vertexEntryPoint}${fragmentEntryPoint}`
    );
    const colorFormatHash = this._getHash(
      props.colorAttachmentFormats
        ? JSON.stringify(props.colorAttachmentFormats)
        : `["${this.device.preferredColorFormat}"]`
    );
    return `webgpu/R/${vsHash}/${fsHash}T${topology}EP${entryPointHash}SL${shaderLayoutHash}BL${bufferLayoutHash}A${colorFormatHash}${this._hashRenderPipelineParameters(props, props.parameters)}`;
  }

  /** Builds the last part of a render pipeline hash, which `_createRenderPipelineVariant` replaces. */
  private _hashRenderPipelineParameters(
    props: RenderPipelineProps,
    parameters: RenderPipelineProps['parameters']
  ): string {
    if (this.device.type === 'webgl') {
      const parameterKey = getRenderPipelineParameterKey(parameters, true, true);
      return `${PARAMETER_HASH_SEPARATOR}${this._getHash(parameterKey)}`;
    }

    const topology = props.topology ?? RenderPipeline.defaultProps.topology;
    const colorAttachmentFormats = props.colorAttachmentFormats;
    const hasColorTarget = Boolean(
      props.fs &&
        (colorAttachmentFormats ? colorAttachmentFormats[0] : this.device.preferredColorFormat)
    );
    const parameterKey = getRenderPipelineParameterKey(parameters, false, hasColorTarget);
    const stripIndexFormat =
      topology === 'line-strip' || topology === 'triangle-strip'
        ? (parameters?.stripIndexFormat ?? '')
        : '';
    // The depth format is resolved from the parameters and the attachment format.
    const depthFormat = getPipelineDepthStencilFormat(this.device, {
      parameters,
      depthStencilAttachmentFormat: props.depthStencilAttachmentFormat
    });
    return `${PARAMETER_HASH_SEPARATOR}${this._getHash(parameterKey)}I${stripIndexFormat}D${depthFormat ?? ''}`;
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
}
