// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  assert,
  Buffer,
  Texture,
  TextureView,
  type ShaderLayout,
  type Device
} from '@luma.gl/core/api';
import type {GPUData, GPUVector} from '@luma.gl/graph/api';
import type {ModelBinding, GPUVectorModel} from './gpu-vector-model';

/** Static output or a getter for the currently bound graph target. */
type OutputSource<Value> = Value | (() => Value);
/** Supported dense buffer and texture sources for one shader slot. */
type GraphBinding = GPUVector | GPUData | Texture | TextureView;

/** Borrowed graph resources keyed by shader name. Use a getter for replaceable outputs. */
export type ModelGraphOutputs = {
  /** Vertex or instance vectors with aligned chunk boundaries. */
  attributes?: Readonly<Record<string, OutputSource<GPUVector>>>;
  /** One dense buffer range per uniform/storage binding, or a texture or view. */
  bindings?: Readonly<Record<string, OutputSource<GraphBinding>>>;
};

/** Keep attribute layouts and physical bindings stable until the producer replaces an output. */
export class ModelGraphBindings {
  /** Last successfully installed attribute vectors. */
  private attributes: Record<string, GPUVector> = {};
  /** Snapshot the ordered chunks because appendable vectors keep their identity. */
  private readonly attributeChunks: Record<string, readonly GPUData[]> = {};
  /** Last resolved single chunk, texture or view per shader binding. */
  private readonly bindings: Record<string, GPUData | Texture | TextureView> = {};
  /** Attribute sources evaluated once per logical draw. */
  private readonly attributeSources;
  /** Binding sources evaluated once per logical draw. */
  private readonly bindingSources;

  /** Capture the declared slots without adopting their resources. */
  constructor(outputs: ModelGraphOutputs) {
    this.attributeSources = Object.entries(outputs.attributes ?? {});
    this.bindingSources = Object.entries(outputs.bindings ?? {});
  }

  /** Refresh the complete batch layout whenever a vector or its chunk ranges change. */
  updateAttributes(model: GPUVectorModel): void {
    let next: Record<string, GPUVector> | undefined;
    for (const [name, source] of this.attributeSources) {
      const vector = typeof source === 'function' ? source() : source;
      assert(!vector.destroyed);
      const previous = this.attributeChunks[name];
      let changed = this.attributes[name] !== vector || previous?.length !== vector.data.length;
      for (let index = 0; index < vector.data.length; index++) {
        const chunk = vector.data[index];
        // GPUData ranges are immutable. Replacing a chunk can change its range or buffer.
        changed ||= previous?.[index] !== chunk;
        const buffer = chunk.buffer instanceof Buffer ? chunk.buffer : chunk.buffer.buffer;
        // Each physical batch must be vertex-bindable on the rendering device.
        assert(
          !chunk.destroyed &&
            !buffer.destroyed &&
            buffer.device === model.device &&
            buffer.usage & Buffer.VERTEX
        );
      }
      if (changed) {
        next ??= {...this.attributes};
        next[name] = vector;
      }
    }
    if (next) {
      model.setAttributeVectors(next);
      this.attributes = next;
      for (const [name, vector] of Object.entries(next))
        this.attributeChunks[name] = vector.data.slice();
    }
  }

  /** Revalidate vector cardinality before reusing a cached physical binding. */
  updateBindings(model: GPUVectorModel): void {
    for (const [name, source] of this.bindingSources) {
      const output = typeof source === 'function' ? source() : source;
      assert(!output.destroyed);
      // A shader binding addresses one contiguous range. Select a chunk explicitly for batched draws.
      if ('data' in output) assert(output.data.length === 1);
      const value = 'data' in output ? output.data[0] : output;
      assert(!value.destroyed);
      if (this.bindings[name] !== value) {
        const declaration = model.pipeline.shaderLayout.bindings?.find(
          binding => binding.name === name
        );
        assert(declaration);
        model.setBindings({[name]: resolveBinding(model.device, value, declaration)});
        this.bindings[name] = value;
      }
    }
  }
}

/** Resolve a borrowed shader resource while preserving the chunk's exact byte range. */
function resolveBinding(
  device: Device,
  value: GPUData | Texture | TextureView,
  declaration: NonNullable<ShaderLayout['bindings']>[number]
): ModelBinding {
  const {type} = declaration;
  const textureBinding = type === 'texture' || (type === 'storage' && 'format' in declaration);
  if (value instanceof Texture || value instanceof TextureView) {
    const texture = value instanceof Texture ? value : value.texture;
    assert(textureBinding);
    assert(texture.device === device && !texture.destroyed);
    // Check the underlying texture even when the caller supplies a view.
    assert(texture.props.usage & (type === 'texture' ? Texture.SAMPLE : Texture.STORAGE));
    return value instanceof Texture ? value.view : value;
  }
  const chunk = value;
  const {buffer, byteOffset, length, byteStride, rowByteLength} = chunk;
  const resource = buffer instanceof Buffer ? buffer : buffer.buffer;
  const size = length * byteStride;
  assert(!chunk.destroyed && resource.device === device && !resource.destroyed);
  assert(
    byteStride === rowByteLength &&
      size > 0 &&
      size % 4 === 0 &&
      byteOffset >= 0 &&
      byteOffset + size <= resource.byteLength
  );
  const uniform = type === 'uniform';
  assert(!textureBinding && (uniform || type === 'storage' || type === 'read-only-storage'));
  const alignment = uniform
    ? device.limits.minUniformBufferOffsetAlignment
    : device.limits.minStorageBufferOffsetAlignment;
  assert(!alignment || byteOffset % alignment === 0);
  assert(resource.usage & (uniform ? Buffer.UNIFORM : Buffer.STORAGE));
  if (buffer instanceof Buffer && byteOffset === 0 && size === buffer.byteLength) return buffer;
  return {buffer, offset: byteOffset, size};
}
