// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert} from '../../utils/assert';
import type {Device} from '../device';
import {DeviceResource} from './device-resource';
import type {ResourceProps} from './resource';
import type {Sampler} from './sampler';
import type {TextureView} from './texture-view';

/** Experimental WebGPU sampling table. Size counts slots, including unused slots. */
export type ResourceTableProps = ResourceProps & {id?: string} & (
    | {size: number; slots?: readonly (TextureView | Sampler | null)[]}
    | {size?: number; slots: readonly (TextureView | Sampler | null)[]}
  );

/** A sparse table of borrowed sampling resources indexed by shaders. */
export abstract class ResourceTable extends DeviceResource<{id?: string; size: number}> {
  override get [Symbol.toStringTag](): string {
    return 'ResourceTable';
  }

  constructor(device: Device, props: ResourceTableProps) {
    const initialSize = props.slots?.length ?? 0;
    const size = props.size ?? initialSize;
    // Capacity must be positive and cover every initial slot, including gaps.
    assert(Number.isInteger(size) && size > 0 && size >= initialSize);
    // Initial entries are borrowed. Do not retain stale references after replacement.
    super(device, {id: props.id, size}, {...DeviceResource.defaultProps, size: 0});
  }

  /** Capacity including vacant slots. */
  get size(): number {
    return this.props.size;
  }

  /** Insert into an available slot and return its index. */
  abstract insert(resource: TextureView | Sampler): number;
  /** Populate a specific available slot. */
  abstract update(slot: number, resource: TextureView | Sampler): void;
  /** Release a slot without destroying its resource. */
  abstract remove(slot: number): void;
}
