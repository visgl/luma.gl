// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// SPDX-FileComment: Independently implemented for WebGPU; inspired by NVIDIA RAPIDS cuSpatial.
import type {GPUPointSpatialQueryPolygon} from './gpu-point-spatial-query';
import {
  getViewElementOffset,
  validatePackedUint32View,
  validatePackedView
} from '../api/graph/utils/graph-data-view-utils';

/** Validate the ring layout shared by compact queries and source-aligned filters. */
export function validateSpatialPolygon({
  id,
  kind,
  dimension,
  polygon
}: {
  /** Operation name used in validation errors. */
  id: string;
  /** Requested point predicate. */
  kind: string;
  /** Number of components in a source point. */
  dimension: number;
  /** Packed vertices and ring offsets for polygon predicates only. */
  polygon?: GPUPointSpatialQueryPolygon;
}): void {
  if (kind === 'polygon') {
    if (dimension !== 2 || !polygon) {
      throw new Error(`${id} polygon queries require two-dimensional polygon data`);
    }
    validatePackedView(polygon.positions, ['float32x2'], `${id} polygon positions`);
    validatePackedUint32View(polygon.ringOffsets, `${id} polygon ringOffsets`);
    if (polygon.ringOffsets.length < 2) {
      throw new Error(`${id} polygon ringOffsets must contain at least two offsets`);
    }
  } else if (polygon) {
    throw new Error(`${id} polygon data is only valid for polygon queries`);
  }
}

/** Both query paths use identical boundary inclusion and even/odd ring semantics. */
export function makePolygonShader(
  polygon: GPUPointSpatialQueryPolygon | undefined,
  firstBinding: number
): string {
  if (!polygon) return '';
  /** Two consecutive storage bindings following the caller’s point and candidate inputs. */
  const polygonBindings = `@group(0) @binding(${firstBinding}) var<storage, read> polygonPositions: array<f32>;
@group(0) @binding(${firstBinding + 1}) var<storage, read> ringOffsets: array<u32>;`;
  /** Scalar offsets within aligned storage bindings and logical bounds for ring traversal. */
  const polygonConstants = `const POLYGON_POSITIONS_OFFSET: u32 = ${getViewElementOffset(polygon.positions)}u;
const POLYGON_POSITION_COUNT: u32 = ${polygon.positions.length}u;
const RING_OFFSETS_OFFSET: u32 = ${getViewElementOffset(polygon.ringOffsets)}u;
const RING_COUNT: u32 = ${polygon.ringOffsets.length - 1}u;`;

  return (
    polygonConstants +
    '\n' +
    polygonBindings +
    `
fn readPolygonPosition(index: u32) -> vec2<f32> {
  let offset = POLYGON_POSITIONS_OFFSET + index * 2u;
  return vec2<f32>(polygonPositions[offset], polygonPositions[offset + 1u]);
}

fn pointOnSegment(point: vec2<f32>, start: vec2<f32>, end: vec2<f32>) -> bool {
  let segment = end - start;
  let relative = point - start;
  let leftProduct = segment.x * relative.y;
  let rightProduct = segment.y * relative.x;
  let crossProduct = leftProduct - rightProduct;
  // Cross products scale quadratically. A fixed minimum makes tiny triangles fill their bounds.
  let tolerance = (abs(leftProduct) + abs(rightProduct)) * 9.5367431640625e-7;
  return abs(crossProduct) <= tolerance &&
    dot(relative, point - end) <= 0.0;
}

fn pointInPolygon(point: vec2<f32>) -> bool {
  var inside = false;
  for (var ring = 0u; ring < RING_COUNT; ring++) {
    let first = min(ringOffsets[RING_OFFSETS_OFFSET + ring], POLYGON_POSITION_COUNT);
    let end = min(ringOffsets[RING_OFFSETS_OFFSET + ring + 1u], POLYGON_POSITION_COUNT);
    if (end <= first) { continue; }
    var previous = readPolygonPosition(end - 1u);
    if (!finite(previous.x) || !finite(previous.y)) { return false; }
    for (var vertexIndex = first; vertexIndex < end; vertexIndex++) {
      let current = readPolygonPosition(vertexIndex);
      if (!finite(current.x) || !finite(current.y)) { return false; }
      if (pointOnSegment(point, previous, current)) { return true; }
      if ((current.y > point.y) != (previous.y > point.y)) {
        let intersectionX = (previous.x - current.x) * (point.y - current.y) /
          (previous.y - current.y) + current.x;
        if (point.x < intersectionX) { inside = !inside; }
      }
      previous = current;
    }
  }
  return inside;
}`
  );
}
