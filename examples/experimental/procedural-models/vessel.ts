// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  BoxGeometry,
  CylinderGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry
} from '@math.gl/geometry/primitives';
import {Geometry} from '@luma.gl/engine/api';
import {GeometryNode, GroupNode} from '@luma.gl/engine/scenegraph';

/** Finish with a linear color. */
export type Paint = {color: [number, number, number]; metallic: number; roughness: number};

/** Finishes for the deck, wheelhouse and equipment. */
export const paints: Record<string, Paint> = {
  navy: {color: [0.018, 0.055, 0.092], metallic: 0.25, roughness: 0.46},
  ice: {color: [0.86, 0.92, 0.92], metallic: 0.08, roughness: 0.48},
  glass: {color: [0.014, 0.12, 0.17], metallic: 0.65, roughness: 0.16},
  steel: {color: [0.3, 0.4, 0.47], metallic: 0.7, roughness: 0.38},
  rescue: {color: [1, 0.17, 0.018], metallic: 0.05, roughness: 0.51},
  ocean: {color: [0.008, 0.43, 0.46], metallic: 0.1, roughness: 0.42},
  cobalt: {color: [0.04, 0.18, 0.79], metallic: 0.27, roughness: 0.32}
};

/** Local dimensions or translation, in metres. */
type Triple = [number, number, number];

/** Build a survey catamaran with the bow on positive X. */
export function vessel(
  segments: number,
  explode: number,
  paint: string,
  individual = false,
  movableScanner = false
) {
  const box = new Geometry(new BoxGeometry());
  const cylinder = new Geometry(
    new CylinderGeometry({height: 1, radiusTop: 0.5, radiusBottom: 0.5, nradial: segments})
  );
  const sphere = new Geometry(
    new SphereGeometry({nlat: Math.max(4, segments / 2), nlong: segments})
  );
  const ring = new Geometry(
    new TorusGeometry({
      majorRadius: 0.17,
      minorRadius: 0.046,
      majorSegments: segments,
      minorSegments: 8
    })
  );
  const hull = new Geometry(
    new LatheGeometry({
      points: [
        [0, -3.15],
        [0.33, -3.15],
        [0.43, -2.88],
        [0.45, -2.2],
        [0.45, 1.9],
        [0.4, 2.4],
        [0.26, 2.96],
        [0.11, 3.34],
        [0, 3.43]
      ],
      segments
    })
  );
  const root = new GroupNode({id: 'survey'});
  const finishes = new Map<GeometryNode, string>();
  const deck = new GroupNode({id: 'deck', position: [0, 0.18 * explode, 0]});
  const bridge = new GroupNode({id: 'bridge', position: [0, 0.7 * explode, 0]});
  const radar = new GroupNode({id: 'radar', position: [0, 1.3 * explode, 0]});
  root.add(deck);
  root.add(bridge);
  root.add(radar);
  add(deck, 'platform', box, [0, 0.24, 0], [5.65, 0.17, 2.12], 'steel');
  add(deck, 'nonslip', box, [0, 0.34, 0], [5.54, 0.05, 2.04], 'navy');
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'port' : 'starboard';
    const float = new GroupNode({
      id: name,
      position: [0, -0.15 - 0.42 * explode, side * (0.94 + 0.45 * explode)]
    });
    root.add(float);
    add(float, 'hull', hull, [0, 0, 0], [1, 1, 1], paint, [0, 0, -Math.PI / 2]);
    add(float, 'rubber', box, [-0.21, 0.06, side * 0.42], [5.19, 0.105, 0.09], 'navy');
    add(float, 'sheer', box, [-0.18, 0.23, side * 0.35], [5.18, 0.08, 0.07], 'ice');
    for (let i = 0; i < 4; i++)
      add(
        float,
        'fender' + i,
        cylinder,
        [-2.4 + 1.39 * i, 0.04, side * 0.459],
        [0.14, 0.42, 0.14],
        'navy',
        [0, 0, -0.24]
      );
    add(deck, name + '-rail', cylinder, [-1.84, 0.86, side * 0.97], [0.042, 1.86, 0.042], 'ice', [
      0,
      0,
      Math.PI / 2
    ]);
    for (let i = 0; i < 4; i++)
      add(
        deck,
        name + '-post' + i,
        cylinder,
        [-2.75 + i * 0.61, 0.61, side * 0.97],
        [0.038, 0.5, 0.038],
        'ice'
      );
    add(bridge, name + '-stripe', box, [0.49, 0.62, side * 0.821], [2.48, 0.13, 0.023], paint);
    add(bridge, name + '-buoy', ring, [-0.39, 0.91, side * 0.86], [1, 1, 1], 'rescue', [
      Math.PI / 2,
      0,
      0
    ]);
    for (let i = 0; i < 4; i++)
      add(
        bridge,
        name + '-pane' + i,
        box,
        [-0.36 + 0.56 * i, 1.33, side * 0.793],
        [0.49, 0.45, 0.035],
        'glass'
      );
    add(deck, name + '-winch', cylinder, [-2.16, 0.54, side * 0.46], [0.38, 0.38, 0.38], paint);
    add(deck, name + '-cap', cylinder, [-2.16, 0.75, side * 0.46], [0.44, 0.05, 0.44], 'ice');
    add(
      radar,
      name + '-aerial',
      cylinder,
      [0.05, 2.12, side * 0.75],
      [0.028, 0.74, 0.028],
      'steel'
    );
  }
  add(bridge, 'cabin', box, [0.49, 0.72, 0], [2.49, 0.71, 1.63], 'ice');
  add(bridge, 'windows', box, [0.49, 1.33, 0], [2.27, 0.53, 1.57], 'ice');
  for (let i = 0; i < 3; i++)
    add(bridge, 'windscreen' + i, box, [1.633, 1.33, (i - 1) * 0.51], [0.036, 0.45, 0.45], 'glass');
  add(bridge, 'roof', box, [0.49, 1.65, 0], [2.65, 0.13, 1.86], paint);
  add(bridge, 'canopy', box, [0.49, 1.75, 0], [2.56, 0.08, 1.78], 'ice');
  add(radar, 'pedestal', cylinder, [0.42, 2, 0], [0.21, 0.47, 0.21], 'steel');
  // Keep both aerials outside the swept radius of the scanner.
  const scanner = movableScanner ? new GroupNode({id: 'scannerPivot'}) : null;
  const scannerPivot: Triple = [0.42, 2.25 + 1.3 * explode, 0];
  add(
    scanner ?? radar,
    'scanner',
    box,
    scanner ? [0, 0, 0] : [0.42, 2.25, 0],
    [0.21, 0.14, 1.34],
    'ice'
  );
  add(radar, 'mast', cylinder, [-0.36, 2.14, 0], [0.085, 0.78, 0.085], 'navy');
  add(radar, 'dome', sphere, [-0.36, 2.6, 0], [0.34, 0.34, 0.34], 'ice');
  add(deck, 'hatch', box, [2.25, 0.46, 0], [0.73, 0.19, 1.07], 'steel');
  return {root, finishes, scanner, scannerPivot};

  /** Each leaf has its own name and material, but shares a mesh. */
  function add(
    parent: GroupNode,
    id: string,
    geometry: Geometry,
    position: Triple,
    scale: Triple,
    color: string,
    rotation?: Triple
  ) {
    const node = new GeometryNode({
      id,
      geometry: individual ? new Geometry(geometry) : geometry,
      position,
      scale,
      rotation
    });
    parent.add(node);
    finishes.set(node, color);
  }
}
