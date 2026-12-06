// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {DISPOSE_SYMBOL} from '../api/utils/disposal-symbol';
import {Vector3, Matrix4} from '@math.gl/core/matrix';
import {NumericArray} from '@math.gl/core/types';
import {uid} from '../api/utils/uid';

/** Throws when a required scenegraph invariant is false. */
function assert(condition: boolean, message?: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

/** Properties for creating a new Scenegraph */
export type ScenegraphNodeProps = {
  /** Stable identifier for the node. A missing ID is generated. */
  id?: string;
  /** Local selection eligibility; ancestors can disable their entire subtree. */
  selectable?: boolean;
  /** Local hover eligibility; ancestors can disable their entire subtree. */
  hoverable?: boolean;
  /** whether to display the object at all */
  display?: boolean;
  /** Matrix representing the transform. */
  matrix?: NumericArray;
  /** Local translation as a three-component vector. */
  position?: NumericArray;
  /** Local rotation relative to the parent node. */
  rotation?: NumericArray;
  /** Local scale relative to the parent node. */
  scale?: NumericArray;
  /** Whether to recompose the local matrix after applying component changes. */
  update?: boolean;
};

/** Base node for transforms, visibility, and spatial bounds in a scenegraph. */
export class ScenegraphNode {
  /** Stable identifier used to address this node. */
  readonly id: string;
  /** Matrix representing the transform. */
  matrix: Matrix4 = new Matrix4();

  /** Whether this node participates in drawing. */
  display = true;
  /** Local selection eligibility, independent of visibility. */
  selectable = true;
  /** Local hover eligibility, independent of visibility. */
  hoverable = true;
  /** Current local translation relative to the parent. */
  position = new Vector3();
  /** Local rotation relative to the parent node. */
  rotation = new Vector3();
  /** Local scale relative to the parent node. */
  scale = new Vector3(1, 1, 1);
  /** Structured metadata associated with this scene node. */
  metadata: Record<string, unknown> = {};
  /** Application-defined data attached to this node. */
  userData: Record<string, unknown> = {};

  /** Properties supplied when configuring this node. */
  props: ScenegraphNodeProps = {};

  /** Creates a scenegraph node with the supplied inputs. */
  constructor(props: ScenegraphNodeProps = {}) {
    const {id} = props;

    this.id = id || uid(this.constructor.name);

    this._setScenegraphNodeProps(props);
  }

  /** Returns the available bounds for this object. */
  getBounds(): [number[], number[]] | null {
    return null;
  }

  /** Destroys the node when leaving a using scope. */
  [DISPOSE_SYMBOL](): void {
    this.destroy();
  }

  /** Allows subclasses to release resources they manage. */
  destroy(): void {}

  /** @deprecated use .destroy() */
  delete(): void {
    this.destroy();
  }
  /** Updates props. */
  setProps(props: ScenegraphNodeProps): this {
    this._setScenegraphNodeProps(props);
    return this;
  }

  /** Returns the human-readable debug label. */
  toString(): string {
    return `{type: ScenegraphNode, id: ${this.id})}`;
  }

  /** Sets the local translation. Call updateMatrix() to apply it. */
  setPosition(position: any): this {
    assert(position.length === 3, 'setPosition requires vector argument');
    this.position = position;
    return this;
  }

  /** Sets the local Euler angles or quaternion. Call updateMatrix() to apply it. */
  setRotation(rotation: any): this {
    assert(rotation.length === 3 || rotation.length === 4, 'setRotation requires vector argument');
    this.rotation = rotation;
    return this;
  }

  /** Sets the local scale factors. Call updateMatrix() to apply them. */
  setScale(scale: any): this {
    assert(scale.length === 3, 'setScale requires vector argument');
    this.scale = scale;
    return this;
  }

  /** Updates the local matrix used during scene traversal. */
  setMatrix(matrix: any, copyMatrix: boolean = true): void {
    if (copyMatrix) {
      this.matrix.copy(matrix);
    } else {
      this.matrix = matrix;
    }
  }

  /** Sets the supplied transform components and optionally recomposes the matrix. */
  setMatrixComponents(components: {
    /** Local translation as a three-component vector. */
    position?: any;
    /** Local rotation relative to the parent node. */
    rotation?: any;
    /** Local scale relative to the parent node. */
    scale?: any;
    /** Whether to recompose the local matrix after applying component changes. */
    update?: boolean;
  }): this {
    const {position, rotation, scale, update = true} = components;
    if (position) {
      this.setPosition(position);
    }
    if (rotation) {
      this.setRotation(rotation);
    }
    if (scale) {
      this.setScale(scale);
    }
    if (update) {
      this.updateMatrix();
    }
    return this;
  }

  /** Updates the local matrix used during scene traversal. */
  updateMatrix(): this {
    this.matrix.identity();
    this.matrix.translate(this.position);
    if (this.rotation.length === 4) {
      const rotationMatrix = new Matrix4().fromQuaternion(this.rotation);
      this.matrix.multiplyRight(rotationMatrix);
    } else {
      this.matrix.rotateXYZ(this.rotation);
    }
    this.matrix.scale(this.scale);

    return this;
  }

  /** Performs the update operation. */
  update({
    position,
    rotation,
    scale
  }: {
    /** Local translation as a three-component vector. */
    position?: any;
    /** Local rotation relative to the parent node. */
    rotation?: any;
    /** Local scale relative to the parent node. */
    scale?: any;
  } = {}): this {
    if (position) {
      this.setPosition(position);
    }
    if (rotation) {
      this.setRotation(rotation);
    }
    if (scale) {
      this.setScale(scale);
    }

    this.updateMatrix();

    return this;
  }

  /** Returns coordinate uniforms. */
  getCoordinateUniforms(
    viewMatrix: any,
    modelMatrix?: any
  ): {
    /** Transform from world space into camera space. */
    viewMatrix: any;
    /** Model matrix. */
    modelMatrix: any;
    /** Object matrix. */
    objectMatrix: any;
    /** Transform from local node coordinates into world space. */
    worldMatrix: any;
    /** World inverse matrix. */
    worldInverseMatrix: any;
    /** World inverse transpose matrix. */
    worldInverseTransposeMatrix: any;
  } {
    // TODO - solve multiple class problem
    // assert(viewMatrix instanceof Matrix4);
    // assert(viewMatrix);
    modelMatrix = modelMatrix || this.matrix;
    const worldMatrix = new Matrix4(viewMatrix).multiplyRight(modelMatrix);
    const worldInverse = worldMatrix.invert();
    const worldInverseTranspose = worldInverse.transpose();

    return {
      viewMatrix,
      modelMatrix,
      objectMatrix: modelMatrix,
      worldMatrix,
      worldInverseMatrix: worldInverse,
      worldInverseTransposeMatrix: worldInverseTranspose
    };
  }

  // TODO - copied code, not yet vetted
  /*
  transform() {
    if (!this.parent) {
      this.endPosition.set(this.position);
      this.endRotation.set(this.rotation);
      this.endScale.set(this.scale);
    } else {
      const parent = this.parent;
      this.endPosition.set(this.position.add(parent.endPosition));
      this.endRotation.set(this.rotation.add(parent.endRotation));
      this.endScale.set(this.scale.add(parent.endScale));
    }

    const ch = this.children;
    for (let i = 0; i < ch.length; ++i) {
      ch[i].transform();
    }

    return this;
  }
  */

  /** Performs the  set scenegraph node props operation. */
  _setScenegraphNodeProps(props: ScenegraphNodeProps): void {
    if (props.selectable !== undefined) this.selectable = props.selectable;
    if (props.hoverable !== undefined) this.hoverable = props.hoverable;
    if (props.display !== undefined) {
      this.display = props.display;
    }

    if (props?.position) {
      this.setPosition(props.position);
    }
    if (props?.rotation) {
      this.setRotation(props.rotation);
    }
    if (props?.scale) {
      this.setScale(props.scale);
    }

    this.updateMatrix();

    // Matrix overwrites other props
    if (props?.matrix) {
      this.setMatrix(props.matrix);
    }

    Object.assign(this.props, props);
  }
}
