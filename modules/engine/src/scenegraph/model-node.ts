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
    expandScenegraphBounds(instancedBounds, bounds, instanceMatrix);
  }

  return areScenegraphBoundsDefined(instancedBounds) ? instancedBounds : null;
}
