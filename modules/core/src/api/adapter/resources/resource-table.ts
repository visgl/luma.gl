// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {DeviceResource} from './device-resource';
import type {ResourceProps} from './resource';
import type {Sampler} from './sampler';
import type {TextureView} from './texture-view';

/** Shader indices mapped to borrowed sampling resources. */
type InitialSlots = Readonly<Record<number, TextureView | Sampler>>;

/** Supply a capacity, indexed initial slots, or both. */
export type ResourceTableProps = ResourceProps & {id?: string} & (
    | {size: number; slots?: InitialSlots}
    | {size?: number; slots: InitialSlots}
  );

/** A sparse table of borrowed sampling resources indexed by shaders. */
export interface ResourceTable extends DeviceResource<{id?: string; size: number}> {
  /** Capacity including vacant slots. */
  readonly size: number;
  /** Whether this backend permits the table in compute passes. */
  readonly supportsCompute: boolean;

  /** Insert into an available slot and return its index. */
  insert(resource: TextureView | Sampler): number;
  /** Populate a specific available slot. */
  update(slot: number, resource: TextureView | Sampler): void;
  /** Release a slot without destroying its resource. */
  remove(slot: number): void;
}
