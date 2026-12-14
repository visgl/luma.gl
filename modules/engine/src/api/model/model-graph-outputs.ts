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

type OutputSource<Value> = Value | (() => Value);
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
  private attributes: Record<string, GPUVector> = {};
  private readonly bindings: Record<string, GraphBinding> = {};
  private readonly attributeSources;
  private readonly bindingSources;

  constructor(outputs: ModelGraphOutputs) {
    this.attributeSources = Object.entries(outputs.attributes ?? {});
    this.bindingSources = Object.entries(outputs.bindings ?? {});
  }

  updateAttributes(model: GPUVectorModel): void {
    let next: Record<string, GPUVector> | undefined;
    for (const [name, source] of this.attributeSources) {
      const vector = typeof source === 'function' ? source() : source;
      assert(!vector.destroyed);
      if (this.attributes[name] !== vector) {
        for (const chunk of vector.data) {
          const buffer = chunk.buffer instanceof Buffer ? chunk.buffer : chunk.buffer.buffer;
          // Each physical batch must be vertex-bindable on the rendering device.
          assert(
            !chunk.destroyed &&
              !buffer.destroyed &&
              buffer.device === model.device &&
              buffer.usage & Buffer.VERTEX
          );
        }
        next ??= {...this.attributes};
        next[name] = vector;
      }
    }
    if (next) {
      model.setAttributeVectors(next);
      this.attributes = next;
    }
  }

  updateBindings(model: GPUVectorModel): void {
    for (const [name, source] of this.bindingSources) {
      const value = typeof source === 'function' ? source() : source;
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

function resolveBinding(
  device: Device,
  value: GraphBinding,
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
  // A shader binding addresses one contiguous range. Select a chunk explicitly for batched draws.
  if ('data' in value) assert(value.data.length === 1);
  const chunk = 'data' in value ? value.data[0] : value;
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
