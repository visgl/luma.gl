// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  assert,
  DeviceResource,
  type ResourceTable,
  type ResourceTableProps,
  type Sampler,
  type TextureView
} from '../../../api/index';
import type {WebGPUDevice} from '../webgpu-device';

/** Native sampling table methods missing from @webgpu/types. */
type NativeResourceTable = {
  /** Allocate a slot for a native view or sampler. */
  insert(resource: GPUTextureView | GPUSampler): number;
  /** Populate a particular free slot. */
  update(slot: number, resource: GPUTextureView | GPUSampler): void;
  /** Retire the entry at this index. */
  remove(slot: number): void;
  /** Release the native table. */
  destroy(): void;
};

/** WebGPU device exposing the experimental sampling extension. */
type SamplingDevice = GPUDevice & {
  /** Allocate a table with the specified slot capacity. */
  createResourceTable(descriptor: {size: number; label: string}): NativeResourceTable;
};

/** WebGPU sampling table that borrows the resources bound to its slots. */
export class WebGPUResourceTable
  extends DeviceResource<{id?: string; size: number}>
  implements ResourceTable
{
  /** Resource name used for diagnostics and statistics. */
  override get [Symbol.toStringTag](): string {
    return 'ResourceTable';
  }

  /** Total capacity including vacant slots. */
  get size(): number {
    return this.props.size;
  }

  /** Native table passed to WebGPU render and compute encoders. */
  readonly handle: NativeResourceTable;
  /** Device that allocated this table. */
  readonly device: WebGPUDevice;

  /** Validate slot indices and initialize the native table without retaining the input map. */
  constructor(device: WebGPUDevice, props: ResourceTableProps) {
    const entries = Object.entries(props.slots ?? {});
    let initialSize = 0;
    for (const [key] of entries) {
      const index = Number(key);
      // Object keys must be canonical, non-negative slot indices.
      assert(Number.isInteger(index) && index >= 0 && String(index) === key);
      initialSize = Math.max(initialSize, index + 1);
    }
    const size = props.size ?? initialSize;
    // Capacity must cover every initial slot and fit a native GPUSize32.
    assert(Number.isInteger(size) && size > 0 && size <= 0xffffffff && size >= initialSize);
    // Avoid retaining stale entries in props after removal.
    super(device, {id: props.id, size}, {...DeviceResource.defaultProps, size: 0});
    this.device = device;
    this.handle = (device.handle as SamplingDevice).createResourceTable({
      size: this.size,
      label: this.id
    });
    try {
      for (const [key, resource] of entries) {
        this.update(Number(key), resource);
      }
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  /** Whether this backend permits dispatch with a bound table. */
  get supportsCompute(): boolean {
    // Chromium 159–161 exposes sampling tables on Metal but dispatch can lose the device.
    const {gpuArchitecture, gpuBackend} = this.device.info;
    const metal = gpuBackend === 'metal' || gpuArchitecture?.startsWith('metal-');
    return !(
      metal && this.device.handle.features.has('chromium-experimental-sampling-resource-table')
    );
  }

  /** Borrow a resource in an available slot and return its shader index. */
  insert(resource: TextureView | Sampler): number {
    return this.handle.insert(resource.handle as GPUTextureView | GPUSampler);
  }

  /** Borrow a resource at a caller-selected available index. */
  update(slot: number, resource: TextureView | Sampler): void {
    this.handle.update(slot, resource.handle as GPUTextureView | GPUSampler);
  }

  /** Release a slot without changing ownership of the removed resource. */
  remove(slot: number): void {
    this.handle.remove(slot);
  }

  /** Release the native allocation after owned resources have been destroyed. */
  protected override destroyHandle(): void {
    this.handle.destroy();
  }
}
