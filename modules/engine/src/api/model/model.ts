// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Texture, assert} from '@luma.gl/core/api';
import type {
  GPUCommandGraphRenderExecutable,
  GPURenderInputs,
  GPUGraphDataView
} from '@luma.gl/graph/api';
import type {Geometry} from '@math.gl/geometry/primitives';
import type {CommandEncoder, Device, Binding, BindingsByGroup, Resource} from '@luma.gl/core/api';
import {
  GPUVectorModel,
  type GPUVectorModelProps,
  type ModelBinding,
  type AnyShaderLayout
} from './gpu-vector-model';
import {GPUGeometry, makeGPUGeometry} from '../geometry/gpu-geometry';
import {Material} from '../../materials/material';
import {GPUVectorGeometry} from '../geometry/gpu-vector-geometry';
import {makeGPUVectorGeometryFromGPUGeometry} from '../geometry/gpu-vector-geometry-adapter';
import {_isTextureBindingSource as isTextureBindingSource} from '@luma.gl/graph/api';

/** Properties for the high-level rendering model. */
export type ModelProps = Omit<GPUVectorModelProps, 'geometry'> & {
  /**
   * CPU geometry is uploaded into model-owned storage. Unowned GPU geometry is adopted.
   * GPU geometry with an existing owner or an explicit null owner is borrowed.
   */
  geometry?: GPUVectorGeometry | GPUGeometry | Geometry | null;
  /** Optional CPU geometry retained for consumers of an adapted GPU geometry. */
  sourceGeometry?: Geometry;
  /** Material-owned group-3 bindings and uniforms. */
  material?: Material;
};

/** Rendering model with geometry adaptation and material bindings. */
export class Model extends GPUVectorModel {
  static override defaultProps: typeof GPUVectorModel.defaultProps & {material: Material} = {
    ...GPUVectorModel.defaultProps,
    material: undefined!
  };

  /** Compile a graph-owned model using the render node's dependency and binding plan. */
  static createRenderExecutable<Parameters = void>(
    device: Device,
    inputs: GPURenderInputs,
    props: ModelProps,
    indices?: GPUGraphDataView<'uint16' | 'uint32'>
  ): GPUCommandGraphRenderExecutable<Parameters> {
    const model = new Model(device, {
      ...props,
      bufferLayout: [...(props.bufferLayout ?? []), ...inputs.bufferLayout]
    });
    return {
      prepare(context) {
        if (indices) {
          const buffer = context.getBuffer(indices);
          // The backend binds index width from the physical buffer.
          assert(buffer.indexType === indices.format);
          model.setIndexBuffer(buffer);
        }
        inputs.apply(model, context);
        model.predraw(context.commandEncoder);
      },
      encode(context) {
        const command = inputs.indirect;
        if (command) {
          // Resolve the physical record at encode time so imported overrides are honored.
          assert((command.type === 'draw-indexed') === Boolean(model.indexBuffer));
          model.drawIndirect(
            context.renderPass,
            context.getBuffer(command.buffer),
            command.byteOffset
          );
        } else model.draw(context.renderPass);
      },
      destroy: () => model.destroy()
    };
  }

  declare material: Material | null;
  declare _gpuGeometry: GPUGeometry | null;
  private declare indexCountOverride: number | undefined;
  private declare sourceGeometryValue: ModelProps['geometry'];

  /** Borrowed source geometry, retained for scene adapters such as physics cooking. */
  get sourceGeometry(): ModelProps['geometry'] {
    return this.sourceGeometryValue;
  }

  constructor(device: Device, props: ModelProps) {
    const sourceGeometry =
      props.geometry === undefined ? new.target.defaultProps.geometry : props.geometry;
    assertLiveGeometry(sourceGeometry);
    const gpuGeometry =
      sourceGeometry && !(sourceGeometry instanceof GPUVectorGeometry)
        ? makeGPUGeometry(device, sourceGeometry)
        : null;
    try {
      const geometry = gpuGeometry
        ? makeGPUVectorGeometryFromGPUGeometry(gpuGeometry)
        : sourceGeometry;
      super(device, {
        ...props,
        geometry: geometry instanceof GPUVectorGeometry ? geometry : null
      });
    } catch (error) {
      if (gpuGeometry && gpuGeometry.owner === undefined) gpuGeometry.destroy();
      throw error;
    }
    const resource =
      gpuGeometry ?? (sourceGeometry instanceof GPUVectorGeometry ? sourceGeometry : null);
    if (resource) this.adopt(resource);
    this._gpuGeometry = gpuGeometry;
    this.sourceGeometryValue = props.sourceGeometry ?? sourceGeometry;
    if (gpuGeometry) this.setIndexCount(this.props.indexCount);
    try {
      if (props.bindings) this.adoptTextureBindings(props.bindings);
    } catch (error) {
      super.destroy();
      throw error;
    }
  }

  private adoptTextureBindings(bindings: Record<string, ModelBinding>): void {
    const adopted: Texture[] = [];
    try {
      for (const binding of Object.values(bindings)) {
        if (!(binding instanceof Texture)) continue;
        const previousOwner = binding.owner;
        this.adopt(binding);
        if (previousOwner === undefined) adopted.push(binding);
      }
    } catch (error) {
      for (const texture of adopted) texture.transferOwnershipTo(undefined);
      throw error;
    }
  }

  protected override _initializeProps(props: GPUVectorModelProps & {material?: Material}): void {
    this.material = props.material || null;
    this._gpuGeometry = null;
    this.sourceGeometryValue = null;
    if (props.geometry) super.setGeometry(props.geometry);
    super._initializeProps({...props, geometry: null});
  }

  protected override _initializeAttributes(): void {
    super._initializeAttributes();
    // Legacy geometry selects indexed draw counts through vertexCount unless explicitly overridden.
    if (this._gpuGeometry) super.setIndexCount(this.indexCountOverride);
  }

  protected override onBeforeDestroy(): void {
    try {
      super.onBeforeDestroy();
    } finally {
      this._gpuGeometry = null;
      this.sourceGeometryValue = null;
    }
  }

  /** Adapts CPU and legacy buffer geometry into the GPU vector geometry API. */
  override setGeometry(geometry: GPUVectorGeometry | GPUGeometry | Geometry | null): void {
    assertLiveGeometry(geometry);
    const previous = this.getOwnedGeometry(this._gpuGeometry ?? this.props.geometry);
    const gpuGeometry =
      geometry && !(geometry instanceof GPUVectorGeometry)
        ? makeGPUGeometry(this.device, geometry)
        : null;
    const vectorGeometry = gpuGeometry
      ? makeGPUVectorGeometryFromGPUGeometry(gpuGeometry)
      : geometry;
    try {
      super.setGeometry(vectorGeometry instanceof GPUVectorGeometry ? vectorGeometry : null);
    } catch (error) {
      if (gpuGeometry && gpuGeometry.owner === undefined && gpuGeometry !== geometry)
        gpuGeometry.destroy();
      throw error;
    }
    const resource = gpuGeometry ?? (geometry instanceof GPUVectorGeometry ? geometry : null);
    if (resource) this.adopt(resource);
    this._gpuGeometry = gpuGeometry;
    this.props.geometry = vectorGeometry instanceof GPUVectorGeometry ? vectorGeometry : null;
    if (previous && previous !== this.getOwnedGeometry(resource)) previous.destroy();
    if (!(geometry instanceof GPUVectorGeometry)) super.setIndexCount(this.indexCountOverride);
    this.sourceGeometryValue = geometry;
  }

  /** Finds the model-owned resource that keeps the bound geometry alive. */
  private getOwnedGeometry(
    geometry: GPUGeometry | GPUVectorGeometry | null | undefined
  ): Resource | undefined {
    for (
      let resource: Resource | null | undefined = geometry;
      resource;
      resource = resource.owner
    ) {
      if (resource.owner === this) return resource;
    }
    return undefined;
  }

  override setIndexCount(indexCount: number | undefined): void {
    this.indexCountOverride = indexCount;
    super.setIndexCount(indexCount);
  }

  setMaterial(material: Material | null): void {
    this.material = material;
    this.setNeedsRedraw('material');
  }

  protected override _usesManagedUniformBuffer(moduleName: string): boolean {
    return !this.material?.ownsModule(moduleName);
  }

  override updateShaderInputs(commandEncoder?: CommandEncoder): void {
    super.updateShaderInputs(commandEncoder);
    this.material?.updateShaderInputs(commandEncoder);
  }

  protected override _getShaderInputBindings(): Record<string, ModelBinding> {
    const bindings = super._getShaderInputBindings();
    const material = this.material;
    if (!material) return bindings;
    return Object.fromEntries(
      Object.entries(bindings).filter(([name]) => !material.ownsBinding(name))
    );
  }

  override _areBindingsLoading(): string | false {
    const loadingBinding = super._areBindingsLoading();
    if (loadingBinding) return loadingBinding;
    for (const binding of Object.values(this.material?.bindings || {})) {
      if (isTextureBindingSource(binding) && !binding.isReady) return binding.id;
    }
    return false;
  }

  override _getBindGroups(
    shaderLayout: AnyShaderLayout = this._getCurrentShaderLayout(),
    bindings: Record<string, Binding> = this._getBindings(shaderLayout)
  ): BindingsByGroup {
    const bindGroups = super._getBindGroups(shaderLayout, bindings);
    for (const [groupKey, groupBindings] of Object.entries(
      this.material?.getBindingsByGroup(shaderLayout) || {}
    )) {
      const group = Number(groupKey);
      bindGroups[group] = {...(bindGroups[group] || {}), ...groupBindings};
    }
    return bindGroups;
  }

  override _getBindGroupCacheKeys(): Partial<Record<number, object>> {
    const bindGroupCacheKey = this.material?.getBindGroupCacheKey(3);
    return bindGroupCacheKey ? {3: bindGroupCacheKey} : {};
  }

  override _getBindingsUpdateTimestamp(): number {
    return Math.max(
      super._getBindingsUpdateTimestamp(),
      this.material?.getBindingsUpdateTimestamp() || 0
    );
  }
}

/** GPU geometry must be live before allocating or changing bound draw state. */
function assertLiveGeometry(geometry: ModelProps['geometry']): void {
  if (geometry instanceof GPUVectorGeometry || geometry instanceof GPUGeometry) {
    assert(!geometry.destroyed);
  }
}
