// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Bindings, BindingsByGroup, RenderPass, VertexArray} from '../../../api/index';
import {
  RenderPipeline,
  RenderPipelineProps,
  assert,
  log,
  normalizeBindingsByGroup
} from '../../../api/index';
import {applyParametersToRenderPipelineDescriptor} from '../helpers/webgpu-parameters';
import {getPipelineDepthStencilFormat} from '../../../api/adapter/resources/render-pipeline';
import {getWebGPUTextureFormat} from '../helpers/convert-texture-format';
import {getVertexBufferLayout} from '../helpers/get-vertex-buffer-layout';

import type {WebGPUDevice} from '../webgpu-device';
import type {WebGPUShader} from './webgpu-shader';
import type {WebGPURenderPass} from './webgpu-render-pass';

// RENDER PIPELINE

/** Creates a new render pipeline when parameters change */
export class WebGPURenderPipeline extends RenderPipeline {
  /** Creates the native pipeline through WebGPU's asynchronous compilation entry point. */
  static async createAsync(
    device: WebGPUDevice,
    props: RenderPipelineProps
  ): Promise<WebGPURenderPipeline> {
    if (props.handle) {
      return new WebGPURenderPipeline(device, props);
    }
    const pipeline = new WebGPURenderPipeline(device, props, true);
    // The deferred constructor always creates the descriptor.
    const descriptor = pipeline.descriptor!;
    try {
      pipeline._handle = await device.handle.createRenderPipelineAsync(descriptor);
    } catch (error) {
      pipeline.linkStatus = 'error';
      pipeline.destroy();
      throw error;
    }
    pipeline._handle.label = pipeline.props.id;
    pipeline.linkStatus = 'success';
    return pipeline;
  }

  readonly device: WebGPUDevice;
  /** The native pipeline. The first read compiles it if `_compileOnUse` is set. */
  get handle(): GPURenderPipeline {
    // A caller that needs the handle now cannot wait for a compilation in the background.
    if (this._isCompileDeferred || (this._compilation && !this._handle)) {
      this._compile();
    }
    return this._handle!;
  }
  private _handle: GPURenderPipeline | null = null;
  /** Whether the first use of this pipeline, or the first read of its status, must compile it. */
  private _isCompileDeferred = false;
  /** Settles when the compilation in the background ends */
  private _compilation: Promise<void> | null = null;
  /** Settles when the validation of the synchronous compilation ends */
  private _validation: Promise<void> | null = null;
  readonly descriptor: GPURenderPipelineDescriptor | null;

  readonly vs: WebGPUShader;
  readonly fs: WebGPUShader | null = null;

  /** Compatibility path for direct pipeline.setBindings() usage */
  private _bindingsByGroup: BindingsByGroup;
  private _bindGroupCacheKeysByGroup: Partial<Record<number, object>> = {};

  override get [Symbol.toStringTag]() {
    return 'WebGPURenderPipeline';
  }

  override get linkStatus() {
    if (this._isCompileDeferred) {
      if (this.device.props._asyncRenderPipelines) {
        this._compileAsync();
      } else {
        this._compile();
      }
    }
    return this._linkStatus;
  }
  override set linkStatus(status) {
    this._linkStatus = status;
  }

  constructor(device: WebGPUDevice, props: RenderPipelineProps, deferPipelineCreation = false) {
    super(device, props);
    this.device = device;
    if (!this.shaderLayout) {
      const inferredShaderLayout = this.device.getShaderLayout((props.vs as WebGPUShader).source, {
        vertexEntryPoint: this.props.vertexEntryPoint
      });
      // Raw pipelines with WGSL outside the lightweight scanner's safe subset require shaderLayout.
      assert(inferredShaderLayout);
      this.shaderLayout = inferredShaderLayout;
    }
    this._handle = (this.props.handle as GPURenderPipeline) || null;
    let descriptor: GPURenderPipelineDescriptor | null = null;
    if (!this._handle) {
      descriptor = this._getRenderPipelineDescriptor();
      log.groupCollapsed(1, `new WebGPURenderPipeline(${this.id})`)();
      if (log.level >= 1) {
        log.probe(1, JSON.stringify(descriptor, null, 2))();
      }
      log.groupEnd(1)();
    }
    this.descriptor = descriptor;
    if (this._handle) {
      this._handle.label = this.props.id;
      this.linkStatus = 'success';
    } else if (!deferPipelineCreation) {
      if (this.props._compileOnUse) {
        this._isCompileDeferred = true;
      } else {
        this._compile();
      }
    }

    // Note: Often the same shader in WebGPU
    this.vs = props.vs as WebGPUShader;
    this.fs = (props.fs as WebGPUShader | null) || null;
    this._bindingsByGroup =
      props.bindGroups || normalizeBindingsByGroup(this.shaderLayout, props.bindings);
    this._bindGroupCacheKeysByGroup = createBindGroupCacheKeys(this._bindingsByGroup);
  }

  protected override destroyHandle(): void {
    // WebGPURenderPipeline has no destroy method.
    this._handle = null;
    this._isCompileDeferred = false;
    this._compilation = null;
  }

  override async _waitForCompilation(): Promise<void> {
    this._compileAsync();
    await this._compilation;
    // A synchronous use can replace the compilation in the background.
    await this._validation;
    if (this.destroyed || this._linkStatus === 'error') {
      throw new Error(`${this} creation failed`);
    }
  }

  /** The pipeline is invalid also if a synchronous use without `debug` did not report an error. */
  private async _reportAsyncCompileError(error: Error): Promise<void> {
    this._compilation = null;
    // Without a synchronous use, set the status now: a draw can come before the next microtask.
    if (this._validation) await this._validation;
    if (!this.destroyed && this._linkStatus !== 'error') {
      this._reportCompileError(error);
    }
  }

  override _compileAsync(): Promise<void> | null {
    if (this._isCompileDeferred) {
      this._isCompileDeferred = false;
      this._compilation = this.device.handle.createRenderPipelineAsync(this.descriptor!).then(
        handle => {
          // `destroy()` or a synchronous use can come before the result.
          if (this._endCompilation()) {
            this._handle = handle;
            this._handle.label = this.props.id;
            this.linkStatus = 'success';
            this.device.props._onRenderPipelineReady?.(this);
          }
        },
        (error: Error) => this._reportAsyncCompileError(error)
      );
    }
    // Draws do not wait after a synchronous use made the native pipeline.
    return this._handle ? null : this._compilation;
  }

  /** Returns whether this pipeline still needs the result of the compilation in the background. */
  private _endCompilation(): boolean {
    this._compilation = null;
    return !this._handle && !this.destroyed;
  }

  private _compile(): void {
    this._isCompileDeferred = false;
    this.device.pushErrorScope('validation');
    this._handle = this.device.handle.createRenderPipeline(this.descriptor!);
    this._handle.label = this.props.id;
    const validationPromise = this.device.popErrorScope((error: GPUError) =>
      this._reportCompileError(error)
    );
    this._validation = validationPromise.then(() => {
      if (this._linkStatus !== 'error') {
        this.linkStatus = 'success';
      }
    });
  }

  private _reportCompileError(error: {message: string}): void {
    this.linkStatus = 'error';
    this.device.reportError(new Error(`${this} creation failed:\n"${error.message}"`), this)();
    this.device.debug();
  }

  /** @deprecated Set bindings on RenderPass instead. Will be removed in the next major release. */
  setBindings(bindings: Bindings | BindingsByGroup): void {
    const nextBindingsByGroup = normalizeBindingsByGroup(this.shaderLayout, bindings);
    for (const [groupKey, groupBindings] of Object.entries(nextBindingsByGroup)) {
      const group = Number(groupKey);
      for (const [name, binding] of Object.entries(groupBindings || {})) {
        const currentGroupBindings = this._bindingsByGroup[group] || {};
        if (currentGroupBindings[name] !== binding) {
          if (
            !this._bindingsByGroup[group] ||
            this._bindingsByGroup[group] === currentGroupBindings
          ) {
            this._bindingsByGroup[group] = {...currentGroupBindings};
          }
          this._bindingsByGroup[group][name] = binding;
          this._bindGroupCacheKeysByGroup[group] = {};
        }
      }
    }
  }

  /** @deprecated Use RenderPass command methods instead. */
  draw(options: {
    renderPass: RenderPass;
    vertexArray: VertexArray;
    vertexCount?: number;
    indexCount?: number;
    instanceCount?: number;
    firstVertex?: number;
    firstIndex?: number;
    firstInstance?: number;
    baseVertex?: number;
    bindings?: Bindings;
    bindGroups?: BindingsByGroup;
    _bindGroupCacheKeys?: Partial<Record<number, object>>;
    uniforms?: Record<string, unknown>;
  }): boolean {
    if (this.isErrored) {
      log.info(2, `RenderPipeline:${this.id}.draw() aborted - pipeline initialization failed`)();
      return false;
    }

    const webgpuRenderPass = options.renderPass as WebGPURenderPass;
    const hasExplicitBindings = Boolean(options.bindGroups || options.bindings);
    webgpuRenderPass.setPipeline(this);
    webgpuRenderPass.setBindings(
      hasExplicitBindings ? options.bindGroups || options.bindings || {} : this._bindingsByGroup,
      {
        _bindGroupCacheKeys: hasExplicitBindings
          ? options._bindGroupCacheKeys
          : this._bindGroupCacheKeysByGroup
      }
    );
    webgpuRenderPass.setVertexArray(options.vertexArray);
    return webgpuRenderPass.draw({
      vertexCount: options.vertexCount,
      indexCount: options.indexCount,
      instanceCount: options.instanceCount && options.instanceCount > 0 ? options.instanceCount : 1,
      firstVertex: options.firstVertex,
      firstIndex: options.firstIndex,
      firstInstance: options.firstInstance,
      baseVertex: options.baseVertex
    });
  }

  _getBindingsByGroupWebGPU(): BindingsByGroup {
    return this._bindingsByGroup;
  }

  _getBindGroupCacheKeysWebGPU(): Partial<Record<number, object>> {
    return this._bindGroupCacheKeysByGroup;
  }

  /**
   * Populate the complex WebGPU GPURenderPipelineDescriptor
   */
  protected _getRenderPipelineDescriptor() {
    // Set up the vertex stage
    const vertex: GPUVertexState = {
      module: (this.props.vs as WebGPUShader).handle,
      entryPoint: this.props.vertexEntryPoint || 'main',
      buffers: getVertexBufferLayout(this.shaderLayout, this.props.bufferLayout)
    };

    const fragment = this._getFragmentState();

    const layout = this.device.createPipelineLayout({
      shaderLayout: this.shaderLayout
    });
    layout.transferOwnershipTo(this);

    // Create a partially populated descriptor
    const descriptor: GPURenderPipelineDescriptor = {
      vertex,
      ...(fragment && {fragment}),
      primitive: {
        topology: this.props.topology
      },
      layout: layout.handle
    };

    const depthFormat = getPipelineDepthStencilFormat(this.device, this.props);
    if (depthFormat) {
      descriptor.depthStencil = {
        format: getWebGPUTextureFormat(depthFormat),
        depthWriteEnabled: false,
        depthCompare: 'less-equal'
      };
    }

    // Set parameters on the descriptor
    applyParametersToRenderPipelineDescriptor(
      descriptor,
      this.props.parameters,
      this.device.features
    );
    if (depthFormat && descriptor.depthStencil) {
      descriptor.depthStencil.format = getWebGPUTextureFormat(depthFormat);
    }
    if (!fragment) {
      delete descriptor.fragment;
    }

    return descriptor;
  }

  private _getFragmentState(): GPUFragmentState | undefined {
    if (!this.props.fs) {
      return undefined;
    }

    // TODO - at the moment blend and write mask are only set on the first target
    const targets: (GPUColorTargetState | null)[] = [];
    if (this.props.colorAttachmentFormats) {
      for (const format of this.props.colorAttachmentFormats) {
        targets.push(format ? {format: getWebGPUTextureFormat(format)} : null);
      }
    } else {
      targets.push({format: getWebGPUTextureFormat(this.device.preferredColorFormat)});
    }

    return {
      module: (this.props.fs as WebGPUShader).handle,
      entryPoint: this.props.fragmentEntryPoint || 'main',
      targets
    };
  }
}

function createBindGroupCacheKeys(
  bindingsByGroup: BindingsByGroup
): Partial<Record<number, object>> {
  const bindGroupCacheKeys: Partial<Record<number, object>> = {};
  for (const [groupKey, groupBindings] of Object.entries(bindingsByGroup)) {
    if (groupBindings && Object.keys(groupBindings).length > 0) {
      bindGroupCacheKeys[Number(groupKey)] = {};
    }
  }
  return bindGroupCacheKeys;
}
