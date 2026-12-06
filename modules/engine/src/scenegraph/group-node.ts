// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Matrix4, Vector3} from '@math.gl/core/matrix';
import type {NumericArray} from '@math.gl/core/types';
import {assert, log} from '@luma.gl/core/api';
import {ScenegraphNode, ScenegraphNodeProps} from './scenegraph-node';
import {
  areScenegraphBoundsDefined,
  expandScenegraphBounds,
  makeEmptyScenegraphBounds
} from './scenegraph-bounds';
import type {ScenegraphBounds} from './scenegraph-bounds';
import type {ScenegraphTransformSource} from './transform-source';

/** Options for group node. */
export type GroupNodeProps = ScenegraphNodeProps & {
  /** Child nodes in traversal order. */
  children?: ScenegraphNode[];
  /** Transform source when supplied. */
  transformSource?: ScenegraphTransformSource;
};

/** Camera-relative ordering options for a flattened scenegraph traversal. */
export type DepthSortedTraversalOptions = {
  /** Transform from world space into camera space. */
  viewMatrix: NumericArray;
  /** Transform from local node coordinates into world space. */
  worldMatrix?: NumericArray;
  /** Order when supplied. */
  order?: 'back-to-front' | 'front-to-back';
};

/** Model transform, local aggregate bounds, and positive camera depth for one visited node. */
export type DepthSortedTraversalContext = {
  /** Transform from local node coordinates into world space. */
  worldMatrix: Matrix4;
  /** Bounds. */
  bounds: [number[], number[]] | null;
  /** Depth. */
  depth: number;
};

/** Transform node that groups, traverses, and disposes its child nodes. */
export class GroupNode extends ScenegraphNode {
  /** Child nodes in traversal order. */
  children: ScenegraphNode[] = [];
  /** Optional evaluated GPU poses; authored matrices remain unchanged. */
  transformSource: ScenegraphTransformSource | null;

  /** Creates a group node with the supplied inputs. */
  constructor(children: ScenegraphNode[]);
  /** Creates a group node with the supplied inputs. */
  constructor(props?: GroupNodeProps);

  /** Creates a group node with the supplied inputs. */
  constructor(props: ScenegraphNode[] | GroupNodeProps = {}) {
    props = Array.isArray(props) ? {children: props} : props;
    const {children = []} = props;
    log.assert(
      children.every(child => child instanceof ScenegraphNode),
      'every child must an instance of ScenegraphNode'
    );
    super({...props, owner: undefined});
    this.transformSource = props.transformSource ?? null;
    this._initializeOwner(props.owner);
    try {
      this.add(children);
    } catch (error) {
      for (const child of this.children) {
        if (child.owner === this) child.transferOwnershipTo(undefined);
      }
      this.destroy();
      throw error;
    }
  }

  /** Returns the available bounds for this object. */
  override getBounds(): ScenegraphBounds | null {
    const result = makeEmptyScenegraphBounds();

    this.traverse((node, {worldMatrix}) => {
      const bounds = node.getBounds();
      if (!bounds) {
        return;
      }
      const nodeWorldMatrix = new Matrix4(worldMatrix).multiplyRight(node.matrix);
      expandScenegraphBounds(result, bounds, nodeWorldMatrix);
    });
    return areScenegraphBoundsDefined(result) ? result : null;
  }

  protected override onDestroy(): void {
    this.children = [];
  }

  // Unpacks arrays and nested arrays of children
  /** Adds nodes to traversal order and adopts nodes that lack an owner. */
  add(...children: (ScenegraphNode | ScenegraphNode[])[]): this {
    log.assert(!this.destroyed, 'Cannot add children to a destroyed group');
    for (const child of children) {
      if (Array.isArray(child)) {
        this.add(...child);
      } else {
        this.children.push(this.adopt(child));
      }
    }
    return this;
  }

  /** Removes the supplied child from traversal. */
  remove(child: ScenegraphNode): this {
    const children = this.children;
    const indexOf = children.indexOf(child);
    if (indexOf > -1) {
      children.splice(indexOf, 1);
    }
    return this;
  }

  /** Removes every child from traversal. */
  removeAll(): this {
    this.children = [];
    return this;
  }

  /** Resolve one exact ID or path. Missing nodes return undefined; ambiguous paths throw. */
  findNode(path: string): ScenegraphNode | undefined {
    const matches = this.findNodes(path);
    if (matches.length > 1) {
      throw new Error(`Ambiguous scenegraph path: ${path} (${matches.length} matches)`);
    }
    return matches[0];
  }

  /** Find structural matches in preorder, including hidden nodes and the search root. */
  findNodes(path: string): ScenegraphNode[] {
    const anchored = path.startsWith('/');
    const segments =
      path === '/'
        ? []
        : (anchored ? path.slice(1) : path).split('/').map(segment => {
            if (!segment || /~(?![01])/.test(segment)) {
              throw new Error(`Invalid scenegraph path: ${path}`);
            }
            return segment.replace(/~1/g, '/').replace(/~0/g, '~');
          });
    const matches: ScenegraphNode[] = [];
    const ancestors: string[] = [];
    const visited = new Set<ScenegraphNode>();
    const pending: {
      /** Node. */
      node: ScenegraphNode;
      /** Depth. */
      depth: number;
    }[] = [{node: this, depth: 0}];
    while (pending.length) {
      const {node, depth} = pending.pop()!;
      if (node.destroyed) continue;
      // Structural lookup requires a tree: cycles and shared node objects are invalid.
      assert(!visited.has(node));
      visited.add(node);
      ancestors.length = depth;
      ancestors.push(node.id);
      const offset = ancestors.length - segments.length;
      if (
        (anchored ? offset === 1 : offset >= 0) &&
        segments.every((segment, index) => segment === ancestors[offset + index])
      ) {
        matches.push(node);
      }
      if (node instanceof GroupNode) {
        for (let index = node.children.length - 1; index >= 0; index--) {
          pending.push({node: node.children[index], depth: depth + 1});
        }
      }
    }
    return matches;
  }

  /** Visits the node hierarchy with the accumulated world matrix. */
  traverse(
    visitor: (
      node: ScenegraphNode,
      context: {
        /** Transform from local node coordinates into world space. */
        worldMatrix: Matrix4;
      }
    ) => void,
    {worldMatrix = new Matrix4()} = {}
  ) {
    if (this.destroyed || !this.display) {
      return;
    }

    const modelMatrix = new Matrix4(worldMatrix).multiplyRight(this.matrix);

    for (const child of this.children) {
      if (child.destroyed || !child.display) {
        continue;
      }
      if (child instanceof GroupNode) {
        child.traverse(visitor, {worldMatrix: modelMatrix});
      } else {
        visitor(child, {worldMatrix: modelMatrix});
      }
    }
  }

  /** Visits leaf nodes ordered by the camera-space centers of their aggregate bounds. */
  traverseDepthSorted(
    visitor: (node: ScenegraphNode, context: DepthSortedTraversalContext) => void,
    {viewMatrix, worldMatrix = new Matrix4(), order = 'back-to-front'}: DepthSortedTraversalOptions
  ): void {
    const cameraMatrix = new Matrix4(viewMatrix);
    const nodes: {
      /** Node. */
      node: ScenegraphNode;
      /** Context. */
      context: DepthSortedTraversalContext;
      /** Index of this entry in its containing collection. */
      index: number;
    }[] = [];

    this.traverse(
      (node, context) => {
        const bounds = node.getBounds();
        const nodeWorldMatrix = new Matrix4(context.worldMatrix).multiplyRight(node.matrix);
        nodes.push({
          node,
          context: {
            worldMatrix: nodeWorldMatrix,
            bounds,
            depth: getScenegraphDepth(bounds, nodeWorldMatrix, cameraMatrix)
          },
          index: nodes.length
        });
      },
      {worldMatrix: new Matrix4(worldMatrix)}
    );

    const direction = order === 'back-to-front' ? -1 : 1;
    nodes.sort(
      (first, second) =>
        direction * (first.context.depth - second.context.depth) || first.index - second.index
    );

    for (const {node, context} of nodes) {
      visitor(node, context);
    }
  }

  /** Visits each parent before its children with the accumulated world matrix. */
  preorderTraversal(
    visitor: (
      node: ScenegraphNode,
      context: {
        /** Transform from local node coordinates into world space. */
        worldMatrix: Matrix4;
      }
    ) => void,
    {worldMatrix = new Matrix4()} = {}
  ) {
    if (this.destroyed) return;
    const modelMatrix = new Matrix4(worldMatrix).multiplyRight(this.matrix);
    visitor(this, {worldMatrix: modelMatrix});

    for (const child of this.children) {
      if (child.destroyed) continue;
      if (child instanceof GroupNode) {
        child.preorderTraversal(visitor, {worldMatrix: modelMatrix});
      } else {
        visitor(child, {worldMatrix: modelMatrix});
      }
    }
  }
}

/** Positive camera-space depth at the center of local bounds, or the node origin without bounds. */
export function getScenegraphDepth(
  bounds: [number[], number[]] | null,
  worldMatrix: Matrix4,
  viewMatrix: Matrix4
): number {
  const center = bounds ? new Vector3(bounds[0]).add(bounds[1]).scale(0.5) : new Vector3();
  worldMatrix.transformAsPoint(center, center);
  viewMatrix.transformAsPoint(center, center);
  return -center[2];
}
