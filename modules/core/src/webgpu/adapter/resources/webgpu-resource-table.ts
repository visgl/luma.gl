// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  ResourceTable,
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

export class WebGPUResourceTable extends ResourceTable {
  readonly handle: NativeResourceTable;
  readonly device: WebGPUDevice;

  constructor(device: WebGPUDevice, props: ResourceTableProps) {
    super(device, props);
    this.device = device;
    this.handle = (device.handle as SamplingDevice).createResourceTable({
      size: this.size,
      label: this.id
    });
    try {
      props.slots?.forEach((resource, slot) => {
        if (resource) this.update(slot, resource);
      });
    } catch (error) {
      this.destroy();
      throw error;
    }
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
