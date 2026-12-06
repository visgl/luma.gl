// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert} from '@luma.gl/core/api';
import {Matrix3} from '@math.gl/core/matrix';
import type {GLTFGPUInstancing} from './gltf-instancing';
import {
  getTextureTransformMatrix,
  resolveTextureCoordinateSet,
  resolveTextureTransform,
  type PBRTextureTransform
} from '../pbr/texture-transform';

/** Texture information from the pinned KHR_lightmap draft. RGB is linear irradiance. */
export type GLTFLightmapBinding = {
  /** Lightmap texture. */
  lightmapTexture: {
    /** Index of this entry in its containing collection. */
    index: number;
    /** Tex coord when supplied. */
    texCoord?: number;
    /** Extension payloads keyed by glTF extension name. */
    extensions?: {
      /** Khr texture transform when supplied. */
      KHR_texture_transform?: Partial<PBRTextureTransform> & {
        /** Tex coord when supplied. */
        texCoord?: number;
      };
    };
  };
  /** Intensity when supplied. */
  intensity?: number;
};

/** Data describing glTF node lightmap extension. */
export type GLTFNodeLightmapExtension = {
  /** Lightmaps. */
  lightmaps: (GLTFLightmapBinding & {
    /** Primitive. */
    primitive: number;
  })[];
};

/** A node entry replaces the complete material binding; omitted fields use their own defaults. */
export function resolveGLTFLightmapBinding(options: {
  /** Index of the primitive. */
  primitiveIndex: number;
  /** Material binding when supplied. */
  materialBinding?: GLTFLightmapBinding;
  /** Node extension when supplied. */
  nodeExtension?: GLTFNodeLightmapExtension;
}): GLTFLightmapBinding | undefined {
  return (
    options.nodeExtension?.lightmaps.find(
      binding => binding.primitive === options.primitiveIndex
    ) || options.materialBinding
  );
}

/** Validate node primitive indices before uploading GPU resources. */
export function validateGLTFNodeLightmaps(
  extension: GLTFNodeLightmapExtension,
  primitiveCount: number
): void {
  // Node bindings must be nonempty, unique, and reference primitives belonging to this mesh.
  assert(extension.lightmaps.length > 0);
  const primitiveIndices = new Set<number>();
  for (const binding of extension.lightmaps) {
    assert(
      Number.isInteger(binding.primitive) &&
        binding.primitive >= 0 &&
        binding.primitive < primitiveCount
    );
    assert(!primitiveIndices.has(binding.primitive));
    primitiveIndices.add(binding.primitive);
  }
}

/** Instance atlas placement follows binding placement: I * B * uv. */
export function resolveGLTFLightmapTransform(
  binding: GLTFLightmapBinding,
  instance: Partial<PBRTextureTransform> & {
    /** Intensity when supplied. */
    intensity?: number;
  } = {}
): {
  /** Index of the texture. */
  textureIndex: number;
  /** Tex coord. */
  texCoord: number;
  /** Transform. */
  transform: Matrix3;
  /** Intensity. */
  intensity: number;
} {
  const materialIntensity = binding.intensity ?? 1;
  const instanceIntensity = instance.intensity ?? 1;
  // Each intensity must be finite and nonnegative, even if the other factor is zero.
  assert(Number.isFinite(materialIntensity) && materialIntensity >= 0);
  assert(Number.isFinite(instanceIntensity) && instanceIntensity >= 0);
  const instanceTransform = new Matrix3(
    getTextureTransformMatrix({
      offset: instance.offset ?? [0, 0],
      rotation: instance.rotation ?? 0,
      scale: instance.scale ?? [1, 1]
    })
  );
  const bindingTransform = getTextureTransformMatrix(
    resolveTextureTransform(binding.lightmapTexture)
  );
  return {
    textureIndex: binding.lightmapTexture.index,
    texCoord: resolveTextureCoordinateSet(binding.lightmapTexture),
    transform: instanceTransform.multiplyRight(bindingTransform),
    intensity: materialIntensity * instanceIntensity
  };
}

/** Data describing glTF lightmap instance. */
export type GLTFLightmapInstance = Partial<PBRTextureTransform> & {
  /** Intensity when supplied. */
  intensity?: number;
};

/** Decode the draft atlas attributes once, before constructing per-instance render bindings. */
export function getGLTFLightmapInstances(
  instancing: GLTFGPUInstancing
): GLTFLightmapInstance[] | null {
  const semantics = [
    '_LIGHTMAP_OFFSET',
    '_LIGHTMAP_SCALE',
    '_LIGHTMAP_ROTATION',
    '_LIGHTMAP_INTENSITY'
  ];
  if (!semantics.some(semantic => instancing.attributes[semantic])) return null;
  const componentCounts = [2, 2, 1, 1];
  for (const [semanticIndex, semantic] of semantics.entries()) {
    const attribute = instancing.attributes[semantic];
    if (!attribute) continue;
    // Draft atlas attributes are finite, unnormalized FLOAT accessors with matching counts.
    assert(attribute.value instanceof Float32Array && !attribute.normalized);
    assert(attribute.size === componentCounts[semanticIndex]);
    assert(attribute.count === instancing.matrices.length);
    assert(attribute.value.length === attribute.count * attribute.size);
    assert(
      attribute.value.every(
        value => Number.isFinite(value) && (semantic !== '_LIGHTMAP_INTENSITY' || value >= 0)
      )
    );
  }
  return instancing.matrices.map((_, instanceIndex) => {
    const offset = instancing.attributes['_LIGHTMAP_OFFSET']?.value as Float32Array | undefined;
    const scale = instancing.attributes['_LIGHTMAP_SCALE']?.value as Float32Array | undefined;
    const rotation = instancing.attributes['_LIGHTMAP_ROTATION']?.value as Float32Array | undefined;
    const intensity = instancing.attributes['_LIGHTMAP_INTENSITY']?.value as
      | Float32Array
      | undefined;
    return {
      offset: offset ? [offset[instanceIndex * 2], offset[instanceIndex * 2 + 1]] : [0, 0],
      scale: scale ? [scale[instanceIndex * 2], scale[instanceIndex * 2 + 1]] : [1, 1],
      rotation: rotation?.[instanceIndex] ?? 0,
      intensity: intensity?.[instanceIndex] ?? 1
    };
  });
}
