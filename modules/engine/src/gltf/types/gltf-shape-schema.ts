// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// Copyright (c) vis.gl contributors

/** A draft glTF 2.1 implicit shape definition. */
export type GLTFShape = {
  /** Shape discriminator. */
  type:
    | 'box'
    | 'capsule'
    | 'cylinder'
    | 'plane'
    | 'sphere'
    | 'ellipsoid region'
    | 's2'
    | 'cylinder region'
    | string;
  /** Box parameters, when `type` is `box`. */
  box?: {
    /** Size. */
    size: [number, number, number];
  };
  /** Capsule parameters, when `type` is `capsule`. */
  capsule?: {
    /** Height of the resource or region. */
    height: number;
    /** Radius bottom when supplied. */
    radiusBottom?: number;
    /** Radius top when supplied. */
    radiusTop?: number;
  };
  /** Cylinder parameters, when `type` is `cylinder`. */
  cylinder?: {
    /** Height of the resource or region. */
    height: number;
    /** Radius bottom when supplied. */
    radiusBottom?: number;
    /** Radius top when supplied. */
    radiusTop?: number;
  };
  /** Plane parameters, when `type` is `plane`. */
  plane?: {
    /** Size x when supplied. */
    sizeX?: number;
    /** Size z when supplied. */
    sizeZ?: number;
  };
  /** Sphere parameters, when `type` is `sphere`. */
  sphere?: {
    /** Radius. */
    radius: number;
  };
  /** Optional author-provided name. */
  name?: string;
  /** Extension payloads keyed by glTF extension name. */
  extensions?: Record<string, unknown>;
  /** Application-specific data from the asset. */
  extras?: unknown;
};

/** A node bounding-volume reference in draft glTF 2.1. */
export type GLTFBoundingVolume = {
  /** Index into the glTF `shapes` array. */
  shape: number;
  /** Optional local transform applied to the referenced shape. */
  matrix?: number[];
  /** Optional local translation, mutually exclusive with `matrix`. */
  translation?: [number, number, number];
  /** Optional local quaternion rotation, mutually exclusive with `matrix`. */
  rotation?: [number, number, number, number];
  /** Optional local scale, mutually exclusive with `matrix`. */
  scale?: [number, number, number];
  /** Extension payloads keyed by glTF extension name. */
  extensions?: Record<string, unknown>;
  /** Application-specific data from the asset. */
  extras?: unknown;
};
