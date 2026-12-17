// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {RenderPass} from '@luma.gl/core/api';
import type {NumericArray} from '@math.gl/core/types';
import {ScenegraphNode, ScenegraphNodeProps} from './scenegraph-node';
import {
  areScenegraphBoundsDefined,
  expandScenegraphBounds,
  makeEmptyScenegraphBounds
} from './scenegraph-bounds';
import type {ScenegraphBounds} from './scenegraph-bounds';
import {Model} from '../api/model/model';
import type {ScenegraphGPUAnimationResources} from '../api/animation/scenegraph-gpu-animation';

/** Options for model node. */
export type ModelNodeProps = ScenegraphNodeProps & {
  /** Model. */
  model: Model;
  /** Optional baked pose storage used by the primitive shader. */
  gpuAnimation?: ScenegraphGPUAnimationResources;
  /** Bounds of one model instance before instance and node transforms. */
  bounds?: ScenegraphBounds;
  /** Optional per-instance transforms used to calculate aggregate local bounds. */
  instanceMatrices?: readonly NumericArray[];
};

/** Leaf node that draws a model with the scenegraph transform. */
export class ModelNode extends ScenegraphNode {
  /** Model. */
  readonly model: Model;
  /** GPU animation when supplied. */
  readonly gpuAnimation?: ScenegraphGPUAnimationResources;
  /** Instance matrices. */
  readonly instanceMatrices: readonly NumericArray[] | null;
  /** Bounds. */
  bounds: ScenegraphBounds | null = null;

  // TODO - is this used? override callbacks to make sure we call them with this
  // onBeforeRender = null;
  // onAfterRender = null;
  // AfterRender = null;

  /** Creates a model node with the supplied inputs. */
  constructor(props: ModelNodeProps) {
    super({...props, owner: undefined});

    // Create new Model or used supplied Model
    this.model = props.model;
    this.gpuAnimation = props.gpuAnimation;
    this.instanceMatrices = props.instanceMatrices || null;
    this.bounds = props.bounds
      ? this.instanceMatrices
        ? getInstancedScenegraphBounds(props.bounds, this.instanceMatrices)
        : props.bounds
      : null;
    this.setProps(props);
    this._initializeOwner(props.owner);
    try {
      this.adopt(this.model);
      if (this.gpuAnimation) this.adopt(this.gpuAnimation);
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  /** Returns the available bounds for this object. */
  override getBounds(): [number[], number[]] | null {
    return this.bounds;
  }

  // Expose model methods
  /** Draws the prepared renderable objects into the supplied pass. */
  draw(renderPass: RenderPass) {
    // Return value indicates if something was actually drawn
    return !this.destroyed && this.model.draw(renderPass);
  }
}

/** Returns instanced scenegraph bounds. */
function getInstancedScenegraphBounds(
  bounds: ScenegraphBounds,
  instanceMatrices: readonly NumericArray[]
): ScenegraphBounds | null {
  const instancedBounds = makeEmptyScenegraphBounds();

  for (const instanceMatrix of instanceMatrices) {
    if (isTranslationMatrix(instanceMatrix)) {
      // A translation preserves the minimum and maximum on each axis.
      for (let axis = 0; axis < 3; axis++) {
        const offset = instanceMatrix[12 + axis];
        instancedBounds[0][axis] = Math.min(instancedBounds[0][axis], bounds[0][axis] + offset);
        instancedBounds[1][axis] = Math.max(instancedBounds[1][axis], bounds[1][axis] + offset);
      }
    } else {
      expandScenegraphBounds(instancedBounds, bounds, instanceMatrix);
    }
  }

  return areScenegraphBoundsDefined(instancedBounds) ? instancedBounds : null;
}

/** Checks the linear and projective components exactly so small rotations still affect bounds. */
function isTranslationMatrix(matrix: NumericArray): boolean {
  return (
    matrix[0] === 1 &&
    matrix[5] === 1 &&
    matrix[10] === 1 &&
    matrix[15] === 1 &&
    matrix[1] === 0 &&
    matrix[2] === 0 &&
    matrix[3] === 0 &&
    matrix[4] === 0 &&
    matrix[6] === 0 &&
    matrix[7] === 0 &&
    matrix[8] === 0 &&
    matrix[9] === 0 &&
    matrix[11] === 0
  );
}
