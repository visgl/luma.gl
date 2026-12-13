// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {GLTFNodePostprocessed, GLTFPostprocessed} from '../types/gltf-postprocessed-schema';
import type {TypedArray} from '@math.gl/core/types';
import {Matrix4} from '@math.gl/core/matrix';

/** Accessor values authored on an `EXT_mesh_gpu_instancing` node. */
export type GLTFInstanceAttribute = {
  /** Flattened typed accessor values, preserved without CPU aliases. */
  value: ArrayBufferView;
  /** Number of scalar components in one instance value. */
  size: number;
  /** Number of source instances. */
  count: number;
  /** Whether integer components are normalized by the glTF accessor. */
  normalized: boolean;
};

/** Source-authored glTF instance data and resolved local transforms. */
export type GLTFGPUInstancing = {
  /** Local instance matrices in source accessor order. */
  matrices: Matrix4[];
  /** Source rows when a mixed-winding batch is split. */
  sourceIndices?: readonly number[];
  /** All authored instance attributes, including application-specific `_NAME` semantics. */
  attributes: Readonly<Record<string, GLTFInstanceAttribute>>;
};

/** Resolves accessor-backed `EXT_mesh_gpu_instancing` transforms for one glTF node. */
export function getGLTFNodeInstancing(
  gltf: GLTFPostprocessed,
  node: GLTFNodePostprocessed
): GLTFGPUInstancing | null {
  const sourceAttributes = node.extensions?.['EXT_mesh_gpu_instancing']?.attributes;
  if (!sourceAttributes || typeof sourceAttributes !== 'object') {
    return null;
  }

  const attributes: Record<string, GLTFInstanceAttribute> = {};
  let instanceCount: number | undefined;

  for (const [attributeName, accessorReference] of Object.entries(sourceAttributes)) {
    const accessor =
      typeof accessorReference === 'number'
        ? gltf.accessors[accessorReference]
        : (accessorReference as GLTFPostprocessed['accessors'][number]);

    if (!accessor || !ArrayBuffer.isView(accessor.value)) {
      throw new Error(`Invalid glTF instance accessor for ${attributeName}`);
    }
    if (instanceCount !== undefined && accessor.count !== instanceCount) {
      throw new Error('glTF instance attributes must have matching accessor counts');
    }

    instanceCount = accessor.count;
    attributes[attributeName] = {
      value: accessor.value,
      size: accessor.components || getAccessorComponentCount(accessor.type),
      count: accessor.count,
      normalized: Boolean(accessor.normalized)
    };
  }

  /** Missing rotation and scale attributes leave the linear transform unchanged. */
  const translationOnly = !attributes['ROTATION'] && !attributes['SCALE'];
  const matrices: Matrix4[] = [];
  for (let instanceIndex = 0; instanceIndex < (instanceCount || 0); instanceIndex++) {
    const translation = getInstanceValues(attributes['TRANSLATION'], instanceIndex, [0, 0, 0]);
    if (translationOnly) {
      matrices.push(new Matrix4().translate(translation));
      continue;
    }
    const rotation = getInstanceValues(attributes['ROTATION'], instanceIndex, [0, 0, 0, 1]);
    const scale = getInstanceValues(attributes['SCALE'], instanceIndex, [1, 1, 1]);
    const rotationLength = Math.hypot(...rotation);
    if (rotationLength > 0) {
      for (let component = 0; component < rotation.length; component++) {
        rotation[component] /= rotationLength;
      }
    }
    matrices.push(
      new Matrix4()
        .translate(translation)
        .multiplyRight(new Matrix4().fromQuaternion(rotation))
        .scale(scale)
    );
  }

  return {matrices, attributes};
}

/** Returns instance values. */
function getInstanceValues(
  attribute: GLTFInstanceAttribute | undefined,
  instanceIndex: number,
  defaultValues: number[]
): number[] {
  if (!attribute) {
    return [...defaultValues];
  }

  const values = attribute.value as unknown as ArrayLike<number>;
  return defaultValues.map((defaultValue, componentIndex) => {
    const component = values[instanceIndex * attribute.size + componentIndex];
    if (component === undefined) {
      return defaultValue;
    }
    if (!attribute.normalized) {
      return component;
    }
    if (attribute.value instanceof Int8Array) {
      return Math.max(component / 127, -1);
    }
    if (attribute.value instanceof Int16Array) {
      return Math.max(component / 32767, -1);
    }
    if (attribute.value instanceof Uint8Array) {
      return component / 255;
    }
    if (attribute.value instanceof Uint16Array) {
      return component / 65535;
    }
    return component;
  });
}

/** Returns accessor component count. */
function getAccessorComponentCount(type: string | undefined): number {
  switch (type) {
    case 'VEC2':
      return 2;
    case 'VEC3':
      return 3;
    case 'VEC4':
      return 4;
    default:
      return 1;
  }
}

/**
 * Split authored rows because fixed-function winding is constant across an instanced draw.
 * Opaque draws can group by sign. Blended draws preserve row order by splitting at sign changes.
 * Each group keeps its source row indices and the matching custom attribute values.
 */
export function groupGLTFInstancesByWinding(
  instancing: GLTFGPUInstancing,
  preserveOrder: boolean
): GLTFGPUInstancing[] {
  const {matrices, attributes} = instancing;
  const firstMirrored = matrices.length > 0 && matrices[0].determinant() < 0;
  if (matrices.every(matrix => matrix.determinant() < 0 === firstMirrored)) return [instancing];
  const groups: number[][] = [];
  const bySign: number[][] = [[], []];
  let previousSign = -1;
  for (const [index, matrix] of matrices.entries()) {
    const sign = Number(matrix.determinant() < 0);
    if (preserveOrder) {
      if (sign !== previousSign) groups.push([]);
      groups[groups.length - 1].push(index);
    } else {
      if (!bySign[sign].length) groups.push(bySign[sign]);
      bySign[sign].push(index);
    }
    previousSign = sign;
  }
  return groups.map(sourceIndices => ({
    matrices: sourceIndices.map(index => matrices[index]),
    sourceIndices,
    attributes: Object.fromEntries(
      Object.entries(attributes).map(([name, attribute]) => {
        const source = attribute.value as TypedArray;
        const values = source.slice(0, sourceIndices.length * attribute.size);
        for (const [destination, index] of sourceIndices.entries()) {
          values.set(
            source.subarray(index * attribute.size, (index + 1) * attribute.size),
            destination * attribute.size
          );
        }
        return [name, {...attribute, count: sourceIndices.length, value: values}];
      })
    )
  }));
}
