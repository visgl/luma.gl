// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Geometry} from '../api/geometry/geometry';
import {ScenegraphNode, type ScenegraphNodeProps} from './scenegraph-node';
import type {ScenegraphBounds} from './scenegraph-bounds';

/** Options for geometry node. */
export type GeometryNodeProps = ScenegraphNodeProps & {
  /** Geometry. */
  geometry: Geometry;
};

/** Retained CPU geometry shared by render adapters and collider cooking. */
export class GeometryNode extends ScenegraphNode {
  /** Geometry. */
  readonly geometry: Geometry;
  /** Creates a geometry node with the supplied inputs. */
  constructor(props: GeometryNodeProps) {
    super(props);
    this.geometry = props.geometry;
  }

  /** Returns the available bounds for this object. */
  override getBounds(): ScenegraphBounds | null {
    const positions = this.geometry.attributes['POSITION'];
    if (!positions || positions.size !== 3 || !positions.value.length) return null;
    const minimum: [number, number, number] = [Infinity, Infinity, Infinity];
    const maximum: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    for (let index = 0; index < positions.value.length; index++) {
      const axis = index % 3;
      minimum[axis] = Math.min(minimum[axis], positions.value[index]);
      maximum[axis] = Math.max(maximum[axis], positions.value[index]);
    }
    return [minimum, maximum];
  }
}
