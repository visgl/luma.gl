// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  Resource,
  type BufferLayout,
  type PrimitiveTopology,
  type ResourceProps
} from '@luma.gl/core/api';
import type {GPUVectorModelInput} from '../model/gpu-vector-model-batches';
import type {GPUVectorModelAttributes} from '../model/gpu-vector-bindings';

/** Borrowed GPU vectors defining a mesh and its draw metadata. */
export type GPUVectorGeometryProps = ResourceProps & {
  attributes: GPUVectorModelAttributes;
  indices?: GPUVectorModelInput | null;
  topology?: PrimitiveTopology;
  vertexCount?: number;
  bufferLayout?: BufferLayout[];
};

/**
 * Reusable GPU-only geometry. Direct construction borrows the input vectors.
 * The upload factory owns its backing geometry through the Resource lifetime.
 */
export class GPUVectorGeometry extends Resource {
  readonly attributes: GPUVectorModelAttributes;
  readonly indices: GPUVectorModelInput | null;
  readonly topology: PrimitiveTopology;
  readonly vertexCount?: number;
  readonly bufferLayout?: BufferLayout[];

  constructor(props: GPUVectorGeometryProps) {
    super(props);
    this.attributes = props.attributes;
    this.indices = props.indices ?? null;
    this.topology = props.topology ?? 'triangle-list';
    this.vertexCount = props.vertexCount;
    this.bufferLayout = props.bufferLayout;
  }
}
