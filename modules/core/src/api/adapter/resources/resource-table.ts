// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '../device';
import {DeviceResource} from './device-resource';
import type {ResourceProps} from './resource';
import type {Sampler} from './sampler';
import type {TextureView} from './texture-view';

/** Experimental WebGPU sampling table. Size counts slots, including unused slots. */
export type ResourceTableProps = ResourceProps & {id?: string; size: number};

/** A sparse table of borrowed sampling resources indexed by shaders. */
export abstract class ResourceTable extends DeviceResource<Omit<ResourceTableProps, 'owner'>> {
  override get [Symbol.toStringTag](): string {
    return 'ResourceTable';
  }

  constructor(device: Device, props: ResourceTableProps) {
    super(device, props, {...DeviceResource.defaultProps, size: 0});
  }

  /** Insert into an available slot and return its index. */
  abstract insert(resource: TextureView | Sampler): number;
  /** Replace the resource in a specific slot. */
  abstract update(slot: number, resource: TextureView | Sampler): void;
  /** Release a slot without destroying its resource. */
  abstract remove(slot: number): void;
}
