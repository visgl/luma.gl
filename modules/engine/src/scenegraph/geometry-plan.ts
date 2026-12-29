// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Matrix4} from '@math.gl/core/matrix';
import {mergeGeometries, transformGeometry} from '@math.gl/geometry/processing';
import {Geometry} from '../api/geometry/geometry';
import {GroupNode} from './group-node';
import {GeometryNode} from './geometry-node';
import type {ScenegraphNode} from './scenegraph-node';
import type {PBRLightingEnvironment} from '../lighting/pbr-environment';
import type {PBRMaterial} from '../materials/pbr-material';

/** Surface of one part. The caller keeps ownership of the material. */
export type GeometryMaterial = {
  /** Opaque physically based material without texture maps. Parts share draws by its identity. */
  material: PBRMaterial;
  /** Draw and light both sides. Defaults to false, which culls back faces. */
  doubleSided?: boolean;
};

/** Options for one static geometry asset. */
export type GeometryAssetOptions = {
  /** Maximum visible placements per graph. */
  capacity: number;
  /** Share by geometry and material identity, or bake by material. */
  strategy?: 'instance' | 'merge-static';
  /** Resolve a material at preparation time. */
  getMaterial: (node: GeometryNode, path: readonly string[]) => GeometryMaterial | undefined;
  /** Borrowed image-based light. Materials that use it must set `IBLenabled: true`. */
  environment?: PBRLightingEnvironment;
  /** Scene shader inputs, read at each draw. For example `lighting` and `pbrScene`. */
  getShaderInputs?: () => Record<string, Record<string, unknown>>;
};

/** Source of a consecutive triangle range. */
type Range = {
  /** First triangle, inclusive. */
  first: number;
  /** First triangle after this part. */
  end: number;
  /** Hierarchical ID. */
  path: readonly string[];
};

/** One local part or one merged mesh. */
export type Slot = {
  /** Local to asset transform. */
  matrix: Matrix4;
  /** Source ranges in this slot. */
  ranges: Range[];
};

/** CPU inputs for one draw. */
export type Plan = {
  /** Indexed or unindexed triangle list. */
  geometry: Geometry;
  /** One slot per local instance. */
  slots: Slot[];
  /** Surface shared by all slots. */
  surface: GeometryMaterial;
  /** Every slot reverses the triangle winding of the shared mesh. */
  mirrored: boolean;
};

/** Reduce the input layout to positions and normals. */
function surfaceGeometry(source: Geometry, path: string): Geometry {
  const {POSITION: position, NORMAL: normal} = source.attributes;
  const indices = source.indices?.value;
  if (
    source.topology !== 'triangle-list' ||
    position?.size !== 3 ||
    normal?.size !== 3 ||
    !(position.value instanceof Float32Array) ||
    !(normal.value instanceof Float32Array) ||
    !position.value.length ||
    position.value.length !== normal.value.length ||
    !position.value.every(Number.isFinite) ||
    !normal.value.every(Number.isFinite) ||
    !source.vertexCount ||
    source.vertexCount % 3 ||
    source.vertexCount !== (indices?.length ?? position.value.length / 3) ||
    indices?.some(i => i >= position.value.length / 3)
  )
    throw Error('Invalid triangle geometry at ' + path);
  for (let i = 0; i < normal.value.length; i += 3)
    if (!normal.value[i] && !normal.value[i + 1] && !normal.value[i + 2])
      throw Error('Zero normal at ' + path);
  return new Geometry({
    topology: 'triangle-list',
    attributes: {
      POSITION: {size: 3, value: position.value},
      NORMAL: {size: 3, value: normal.value}
    },
    indices
  });
}

/** Combine compatible parts. math.gl reverses the winding of each mirrored part. */
function merge(parts: Plan[]): Plan {
  const ranges: Range[] = [];
  let end = 0;
  const meshes = parts.map(({geometry, slots: [slot]}) => {
    const first = end;
    end += geometry.vertexCount / 3;
    ranges.push({first, end, path: slot.ranges[0].path});
    return transformGeometry(geometry, slot.matrix);
  });
  const {attributes, indices} = mergeGeometries(meshes);
  const positions = attributes['POSITION'].value!;
  const normals = attributes['NORMAL'].value!;
  if (!(indices instanceof Uint32Array)) throw Error('Expected packed triangle indices');
  return {
    geometry: new Geometry({
      topology: 'triangle-list',
      indices: positions.length / 3 <= 65536 ? new Uint16Array(indices) : indices,
      attributes: {
        POSITION: {size: 3, value: new Float32Array(positions)},
        NORMAL: {size: 3, value: new Float32Array(normals)}
      }
    }),
    slots: [{matrix: new Matrix4(), ranges}],
    surface: parts[0].surface,
    mirrored: false
  };
}

/** Snapshot a visible hierarchy. No GPU resources are allocated here. */
export function planGeometry(root: GroupNode, options: GeometryAssetOptions): Plan[] {
  const sources = new Map<Geometry, Geometry>();
  const groups = new Map<string, Plan[]>();
  const identities = new Map<object, number>();
  const merging = options.strategy === 'merge-static';
  const pending: {node: ScenegraphNode; parent: Matrix4; ancestors: readonly string[]}[] = [
    {node: root, parent: new Matrix4(), ancestors: []}
  ];
  while (pending.length) {
    const {node, parent, ancestors} = pending.pop()!;
    if (!node.display) continue;
    const path = Object.freeze([...ancestors, node.id]);
    const label = path.join('/');
    const matrix = new Matrix4(parent).multiplyRight(node.matrix);
    const determinant = matrix.determinant();
    if (
      !matrix.every(Number.isFinite) ||
      !determinant ||
      matrix[3] ||
      matrix[7] ||
      matrix[11] ||
      matrix[15] !== 1
    )
      throw Error('Invalid transform at ' + label);
    if (node instanceof GroupNode) {
      const names = new Set<string>();
      for (const child of [...node.children].reverse()) {
        if (names.has(child.id)) throw Error('Duplicate part at ' + label + '/' + child.id);
        names.add(child.id);
        pending.push({node: child, parent: matrix, ancestors: path});
      }
      continue;
    }
    if (!(node instanceof GeometryNode)) throw Error('Unsupported node at ' + label);
    const surface = options.getMaterial(node, path);
    if (!surface) throw Error('Missing material at ' + label);
    let geometry = sources.get(node.geometry);
    if (!geometry) {
      geometry = surfaceGeometry(node.geometry, label);
      sources.set(node.geometry, geometry);
    }
    const mirrored = !merging && determinant < 0;
    const key = [
      getIdentity(identities, surface.material),
      Boolean(surface.doubleSided),
      mirrored,
      merging || getIdentity(identities, geometry)
    ].join();
    const parts = groups.get(key) ?? [];
    const slot = {matrix, ranges: [{first: 0, end: geometry.vertexCount / 3, path}]};
    parts.push({geometry, slots: [slot], surface, mirrored});
    groups.set(key, parts);
  }
  return Array.from(groups.values(), parts =>
    merging ? merge(parts) : {...parts[0], slots: parts.map(part => part.slots[0])}
  );
}

/** Number each object once, so that a string key can contain its identity. */
function getIdentity(identities: Map<object, number>, value: object): number {
  const identity = identities.get(value) ?? identities.size;
  identities.set(value, identity);
  return identity;
}
