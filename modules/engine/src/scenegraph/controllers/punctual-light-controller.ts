// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Matrix4} from '@math.gl/core/matrix';
import {
  normalizeByteColor3,
  type DirectionalLight,
  type Light,
  type PointLight,
  type SpotLight
} from '@luma.gl/shaders';
import type {GroupNode} from '../group-node';
import type {ScenegraphNode} from '../scenegraph-node';

/** Light parameters in local space with normalized RGB color. */
export type PunctualLightDefinition = {
  /** Discriminator for the kind of entry. */
  type: 'directional' | 'point' | 'spot';
  /** Color when supplied. */
  color?: [number, number, number];
  /** Intensity when supplied. */
  intensity?: number;
  /** Range when supplied. */
  range?: number;
  /** Spot when supplied. */
  spot?: {
    /** Inner cone angle when supplied. */
    innerConeAngle?: number;
    /** Outer cone angle when supplied. */
    outerConeAngle?: number;
  };
};

/** A light and its root-to-light scenegraph path. */
export type PunctualLightBinding = {
  /** Path. */
  path: readonly ScenegraphNode[];
  /** Definition. */
  definition: PunctualLightDefinition;
};

/** Projects bound lights using live node transforms and inherited visibility. */
export class PunctualLightController {
  /** Lights. */
  readonly lights: Light[] = [];

  /** Creates a punctual light controller with the supplied inputs. */
  constructor(
    /** Bindings. */
    private readonly bindings: readonly PunctualLightBinding[],
    /** Whether to use byte colors. */
    private readonly useByteColors = true
  ) {
    this.update();
  }

  /** Refreshes the stable light array after node or light properties change. */
  update(): void {
    this.lights.length = 0;
    this.collectLights(this.lights);
  }

  /** Projects visible lights that belong to the selected scene. */
  getSceneLights(scene: GroupNode): Light[] {
    const lights: Light[] = [];
    if (scene.display) this.collectLights(lights, scene);
    return lights;
  }

  /** Collects lights. */
  private collectLights(lights: Light[], scene?: GroupNode): void {
    for (const {path, definition} of this.bindings) {
      const start = scene ? path.findIndex(node => scene.children.includes(node)) : 0;
      if (start < 0 || start >= path.length) continue;
      const scenePath = start === 0 ? path : path.slice(start);
      if (scenePath.some(node => !node.display)) continue;
      const worldMatrix = scene ? new Matrix4(scene.matrix) : new Matrix4();
      for (const node of scenePath) worldMatrix.multiplyRight(node.matrix);
      const light = makePunctualLight(definition, worldMatrix, this.useByteColors);
      if (light) lights.push(light);
    }
  }
}

/** Projects a local light definition into the shader's world-space light format. */
export function makePunctualLight(
  definition: PunctualLightDefinition,
  worldMatrix: Matrix4,
  useByteColors: boolean
): Light | undefined {
  const color = normalizePunctualLightColor(definition.color || [1, 1, 1], useByteColors);
  const intensity = definition.intensity ?? 1;
  switch (definition.type) {
    case 'directional':
      return makeDirectionalLight(worldMatrix, color, intensity);
    case 'point':
      return makePointLight(worldMatrix, color, intensity, definition.range);
    case 'spot':
      return makeSpotLight(worldMatrix, color, intensity, definition.range, definition.spot);
    default:
      return undefined;
  }
}

/**
 * Converts normalized colors from the 0-1 spec range to the configured luma light convention.
 */
function normalizePunctualLightColor(
  color: [number, number, number],
  useByteColors: boolean
): [number, number, number] {
  if (useByteColors) {
    return color.map(component => component * 255) as [number, number, number];
  }
  return normalizeByteColor3(color, false) as [number, number, number];
}

/**
 * Converts a punctual light attached to a node into a point light.
 */
function makePointLight(
  worldMatrix: Matrix4,
  color: [number, number, number],
  intensity: number,
  range?: number
): PointLight {
  const position = getLightPosition(worldMatrix);

  return {
    type: 'point',
    position,
    color,
    intensity,
    attenuation: getPunctualAttenuation(range)
  };
}

/**
 * Converts a punctual light attached to a node into a directional light.
 */
function makeDirectionalLight(
  worldMatrix: Matrix4,
  color: [number, number, number],
  intensity: number
): DirectionalLight {
  const direction = getLightDirection(worldMatrix);

  return {
    type: 'directional',
    direction,
    color,
    intensity
  };
}

/**
 * Converts a punctual light attached to a node into a spot light.
 */
function makeSpotLight(
  worldMatrix: Matrix4,
  color: [number, number, number],
  intensity: number,
  range?: number,
  spot: {
    /** Inner cone angle when supplied. */
    innerConeAngle?: number;
    /** Outer cone angle when supplied. */
    outerConeAngle?: number;
  } = {}
): SpotLight {
  const position = getLightPosition(worldMatrix);
  const direction = getLightDirection(worldMatrix);

  return {
    type: 'spot',
    position,
    direction,
    color,
    intensity,
    attenuation: getPunctualAttenuation(range),
    innerConeAngle: spot.innerConeAngle ?? 0,
    outerConeAngle: spot.outerConeAngle ?? Math.PI / 4
  };
}

/** Unlimited punctual lights follow inverse-square falloff. Keep the denominator finite at the emitter. */
function getPunctualAttenuation(range?: number): [number, number, number] {
  return range !== undefined && range > 0 ? [1, 0, 1 / (range * range)] : [0.000001, 0, 1];
}

/**
 * Resolves the world-space position of a light node.
 */
function getLightPosition(worldMatrix: Matrix4): [number, number, number] {
  return worldMatrix.transformAsPoint([0, 0, 0]) as [number, number, number];
}

/**
 * Resolves the world-space forward direction of a light node.
 */
function getLightDirection(worldMatrix: Matrix4): [number, number, number] {
  return worldMatrix.transformAsVector([0, 0, -1]) as [number, number, number];
}
