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

// The experimental sampling API is not yet in @webgpu/types.
type NativeResourceTable = {
  insert(resource: GPUTextureView | GPUSampler): number;
  update(slot: number, resource: GPUTextureView | GPUSampler): void;
  remove(slot: number): void;
  destroy(): void;
};

type SamplingDevice = GPUDevice & {
  createResourceTable(descriptor: {size: number; label: string}): NativeResourceTable;
};

export class WebGPUResourceTable
  extends DeviceResource<{id?: string; size: number}>
  implements ResourceTable
{
  override get [Symbol.toStringTag](): string {
    return 'ResourceTable';
  }

  get size(): number {
    return this.props.size;
  }

  readonly handle: NativeResourceTable;
  readonly device: WebGPUDevice;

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

  get supportsCompute(): boolean {
    // Chromium 159–161 exposes sampling tables on Metal but dispatch can lose the device.
    const {gpuArchitecture, gpuBackend} = this.device.info;
    const metal = gpuBackend === 'metal' || gpuArchitecture?.startsWith('metal-');
    return !(
      metal && this.device.handle.features.has('chromium-experimental-sampling-resource-table')
    );
  }

  insert(resource: TextureView | Sampler): number {
    return this.handle.insert(resource.handle as GPUTextureView | GPUSampler);
  }

  update(slot: number, resource: TextureView | Sampler): void {
    this.handle.update(slot, resource.handle as GPUTextureView | GPUSampler);
  }

  remove(slot: number): void {
    this.handle.remove(slot);
  }

  protected override destroyHandle(): void {
    this.handle.destroy();
  }
}
