// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {
  PrimitiveTopology,
  BufferLayout,
  ResourceInput,
  ResourceProps
} from '@luma.gl/core/api';
import {Device, Buffer, Resource} from '@luma.gl/core/api';
import type {Geometry} from '@math.gl/geometry/primitives';
import {getBufferLayoutFromGeometryAttributes, getGeometryShaderAttributeName} from './geometry';
import {makeInterleavedGeometry} from './geometry-utils';
import {uid} from '../utils/uid';

/** Properties used to create a {@link GPUGeometry}. */
export type GPUGeometryProps = ResourceProps & {
  /** Application-provided identifier. */
  id?: string;

  /** Determines how vertices are assembled into primitives. */
  topology: 'point-list' | 'line-list' | 'line-strip' | 'triangle-list' | 'triangle-strip';

  /** Draw vertex count. */
  vertexCount: number;

  /** Buffer layout matching the supplied GPU vertex buffers. */
  bufferLayout: BufferLayout[];

  /** Optional GPU index buffer. */
  indices?: ResourceInput<Buffer> | null;

  /** GPU vertex buffers, keyed by buffer layout name. */
  attributes: Record<string, ResourceInput<Buffer>>;
};

/**
 * GPU-backed geometry container.
 *
 * `GPUGeometry` owns already-created vertex and index buffers plus the `bufferLayout` metadata
 * needed to bind those buffers to shader attributes.
 */
export class GPUGeometry extends Resource {
  /** Application-provided or generated identifier. */
  readonly id: string;

  /** Application-owned metadata. */
  userData: Record<string, unknown> = {};

  /** Determines how vertices are assembled into primitives. */
  readonly topology?: PrimitiveTopology;

  /** Buffer layout matching {@link GPUGeometry.attributes}. */
  readonly bufferLayout: BufferLayout[] = [];

  /** Resolved draw vertex count. */
  readonly vertexCount: number;

  /** Optional GPU index buffer. */
  readonly indices?: Buffer | null;

  /** GPU vertex buffers, keyed by buffer layout name. */
  readonly attributes: Record<string, Buffer>;

  /** Creates GPU-backed geometry, adopting all buffers by default. */
  constructor(props: GPUGeometryProps, ownedBuffers?: readonly Buffer[]) {
    super();
    this.id = props.id || uid('geometry');
    this.topology = props.topology;
    const claims = new Set<Buffer>(ownedBuffers);
    const resolveBuffer = (input: ResourceInput<Buffer>): Buffer => {
      const {value, claim} = Resource.inspectInput(input);
      if (claim || (input instanceof Buffer && !ownedBuffers)) claims.add(value);
      return value;
    };
    this.indices = props.indices ? resolveBuffer(props.indices) : null;
    this.attributes = Object.fromEntries(
      Object.entries(props.attributes).map(([name, input]) => [name, resolveBuffer(input)])
    );

    this.vertexCount = props.vertexCount;

    this.bufferLayout = props.bufferLayout || [];

    if (this.indices) {
      if (!(this.indices.usage & Buffer.INDEX)) {
        throw new Error('Index buffer must have INDEX usage');
      }
    }
    const previousOwners = new Map<Buffer, Buffer['owner']>();
    try {
      for (const buffer of claims) {
        const previousOwner = buffer.owner;
        buffer.transferOwnershipTo(this);
        previousOwners.set(buffer, previousOwner);
      }
      if (props.owner !== undefined) this.transferOwnershipTo(props.owner);
    } catch (error) {
      for (const [buffer, previousOwner] of previousOwners) {
        buffer.transferOwnershipTo(previousOwner);
      }
      throw error;
    }
  }

  /** Returns the draw vertex count. */
  getVertexCount(): number {
    return this.vertexCount;
  }

  /** Returns the GPU vertex buffers. */
  getAttributes(): Record<string, Buffer> {
    return this.attributes;
  }

  /** Returns the GPU index buffer, or `null` for non-indexed geometry. */
  getIndexes(): Buffer | null {
    return this.indices || null;
  }

  _calculateVertexCount(positions: Buffer): number {
    // Assume that positions is a fully packed float32x3 buffer
    const vertexCount = positions.byteLength / 12;
    return vertexCount;
  }
}

/**
 * Converts CPU geometry into GPU geometry.
 *
 * CPU `Geometry` input is interleaved before upload so the resulting `GPUGeometry` has one vertex
 * buffer plus an optional index buffer. The lifetime policy applies to newly uploaded geometry.
 * Passing a `GPUGeometry` returns the original instance with its existing owner.
 */
export function makeGPUGeometry(
  device: Device,
  geometry: Geometry | GPUGeometry,
  lifetime?: ResourceProps
): GPUGeometry {
  if (geometry instanceof GPUGeometry) {
    return geometry;
  }

  const sourceGeometry = makeInterleavedGeometry(geometry);
  const indices = getIndexBufferFromGeometry(device, sourceGeometry);
  let attributes: Record<string, Buffer> = {};
  try {
    const uploaded = getAttributeBuffersFromGeometry(device, sourceGeometry);
    attributes = uploaded.attributes;
    const result = new GPUGeometry({
      topology: sourceGeometry.topology || 'triangle-list',
      bufferLayout: uploaded.bufferLayout,
      vertexCount: sourceGeometry.vertexCount,
      owner: lifetime?.owner,
      indices: indices && {own: indices},
      attributes: Object.fromEntries(
        Object.entries(attributes).map(([name, buffer]) => [name, {own: buffer}])
      )
    });
    return result;
  } catch (error) {
    indices?.destroy();
    for (const buffer of Object.values(attributes)) buffer.destroy();
    throw error;
  }
}

/** Creates a GPU index buffer from CPU geometry index data, when present. */
export function getIndexBufferFromGeometry(device: Device, geometry: Geometry): Buffer | undefined {
  if (!geometry.indices) {
    return undefined;
  }
  const data = geometry.indices.value;
  return device.createBuffer({usage: Buffer.INDEX, data});
}

/**
 * Uploads one GPU vertex buffer for each CPU geometry attribute key and preserves its buffer
 * layout metadata.
 */
export function getAttributeBuffersFromGeometry(
  device: Device,
  geometry: Geometry & {bufferLayout?: BufferLayout[]}
): {attributes: Record<string, Buffer>; bufferLayout: BufferLayout[]; vertexCount: number} {
  const attributes: Record<string, Buffer> = {};
  try {
    for (const [attributeName, attribute] of Object.entries(geometry.attributes)) {
      const name =
        geometry.bufferLayout?.find(bufferLayout => bufferLayout.name === attributeName)?.name ||
        getGeometryShaderAttributeName(attributeName);
      if (attribute) {
        attributes[name] = device.createBuffer({
          data: attribute.value,
          id: `${attributeName}-buffer`
        });
      }
    }

    return {
      attributes,
      bufferLayout:
        geometry.bufferLayout || getBufferLayoutFromGeometryAttributes(geometry.attributes),
      vertexCount: geometry.vertexCount
    };
  } catch (error) {
    for (const buffer of Object.values(attributes)) buffer.destroy();
    throw error;
  }
}
