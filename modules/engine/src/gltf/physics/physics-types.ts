// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {GroupNode, ScenegraphJoint} from '@luma.gl/engine/scenegraph';
import type {
  GPURigidBody,
  GPURigidBodyCollider,
  GPURigidBodyJoint,
  GPURigidBodyTrigger
} from '@luma.gl/graph/gpu-physics';

/** Raw glTF JSON, before loaders.gl replaces node indices with objects. */
export type GLTFPhysicsDocument = {
  /** Core analytic shapes in the glTF 2.1 document. */
  shapes?: readonly unknown[];
  /** Scene when supplied. */
  scene?: number;
  /** Scenes when supplied. */
  scenes?: readonly {
    /** Nodes when supplied. */
    nodes?: readonly number[];
  }[];
  /** Nodes when supplied. */
  nodes?: readonly {
    /** Optional author-provided name. */
    name?: string;
    /** Mesh when supplied. */
    mesh?: number;
    /** Skin when supplied. */
    skin?: number;
    /** Weights when supplied. */
    weights?: readonly number[];
    /** Child nodes in traversal order. */
    children?: readonly number[];
    /** Matrix representing the transform. */
    matrix?: readonly number[];
    /** Local translation relative to the parent node. */
    translation?: readonly number[];
    /** Local rotation relative to the parent node. */
    rotation?: readonly number[];
    /** Local scale relative to the parent node. */
    scale?: readonly number[];
    /** Extension payloads keyed by glTF extension name. */
    extensions?: Record<string, unknown>;
  }[];
  /** Skins when supplied. */
  skins?: readonly {
    /** Joints. */
    joints: readonly number[];
  }[];
  /** Extension payloads keyed by glTF extension name. */
  extensions?: Record<string, unknown>;
  /** Extensions used when supplied. */
  extensionsUsed?: readonly string[];
  /** Extensions required when supplied. */
  extensionsRequired?: readonly string[];
  /** Animations when supplied. */
  animations?: readonly {
    /** Channels. */
    channels: readonly {
      /** Target. */
      target: {
        /** Node when supplied. */
        node?: number;
        /** Path when supplied. */
        path?: string;
        /** Extension payloads keyed by glTF extension name. */
        extensions?: Record<string, unknown>;
      };
    }[];
  }[];
};
/** Data describing glTF physics issue. */
export type GLTFPhysicsIssue = {
  /** Code. */
  code: string;
  /** Path. */
  path: string;
  /** Message. */
  message: string;
};
/** Data describing glTF physics body. */
export type GLTFPhysicsBody = {
  /** Identity is scoped to this description; instantiate separate worlds for separate assets. */
  id: string;
  /** Index of the node. */
  nodeIndex: number;
  /** Index of the body. */
  bodyIndex: number;
  /** Indices of the referenced collider entries. */
  colliderIndices: number[];
  /** Node-to-body center offset, expressed in the resolved body's rotation frame. */
  centerOfMass: readonly [number, number, number];
  /** World-space node transform at import time, unaffected by simulation. */
  worldMatrix: readonly number[];
  /** Body. */
  body: GPURigidBody;
};
/** Data describing glTF physics collider. */
export type GLTFPhysicsCollider = {
  /** ID. */
  id: string;
  /** Index of the node. */
  nodeIndex: number;
  /** Index of the body. */
  bodyIndex: number;
  /** Index of the collider. */
  colliderIndex: number;
  /** Cooked collider frame relative to the source node, before node scale. */
  localMatrix: readonly number[];
  /** Original scale used when cooking this collider, independent of live scene animation. */
  cookedScale: readonly number[];
  /** Index of the shape. */
  shapeIndex?: number;
  /** Present only for explicitly enabled legacy mesh geometry. */
  meshIndex?: number;
  /** Draft geometry.node reference, distinct from the collider node and legacy mesh index. */
  geometryNodeIndex?: number;
  /** Index of the material. */
  materialIndex?: number;
  /** Index of the filter. */
  filterIndex?: number;
  /** Collider. */
  collider: GPURigidBodyCollider;
};
/** Data describing glTF physics description. */
export type GLTFPhysicsDescription = {
  /** Draft. */
  draft: {
    /** Rigid bodies. */
    rigidBodies: string;
    /** Implicit shapes. */
    implicitShapes: string;
  };
  /** Whether this feature is supported. */
  supported: boolean;
  /** Issues. */
  issues: GLTFPhysicsIssue[];
  /** Bodies. */
  bodies: GLTFPhysicsBody[];
  /** Colliders. */
  colliders: GLTFPhysicsCollider[];
  /** Triggers. */
  triggers: {
    /** Index of the node. */
    nodeIndex: number;
    /** Trigger. */
    trigger: GPURigidBodyTrigger;
  }[];
  /** Indices of the referenced animated body entries. */
  animatedBodyIndices: number[];
  /** Indices of the referenced animated collider entries. */
  animatedColliderIndices: number[];
  /** Query selections. */
  querySelections: number[][];
  /** Scene joints. */
  sceneJoints: ScenegraphJoint[];
  /** Scene nodes. */
  sceneNodes: Map<number, GroupNode>;
  /** Scene roots. */
  sceneRoots: GroupNode[];
  /** Joints. */
  joints: {
    /** Index of the node. */
    nodeIndex: number;
    /** Index of the connected node. */
    connectedNodeIndex: number;
    /** Index of the joint. */
    jointIndex: number;
    /** Joint. */
    joint: GPURigidBodyJoint;
  }[];
  /** Preserved independently for inspection/export; the source document is never mutated. */
  source: GLTFPhysicsDocument;
};
/** Options for parse glTF physics. */
export type ParseGLTFPhysicsOptions = {
  /** Host will bind authored motion, material and joint property pointers before playback. */
  propertyBindings?: boolean;
  /** Bind rigid node translation/rotation channels through ScenegraphPhysicsMotion. */
  animationOwnership?: 'scenegraph';
  /** Keep authored motion modes so a session can release animation-owned bodies into dynamics. */
  preserveAnimatedBodyModes?: boolean;
  /** Scene when supplied. */
  scene?: number;
  /** Decode one node's own mesh at its initial pose in that node's local space.
   * Include initial skinning and morph weights; the adapter combines child transforms.
   * Called for off-scene references too. Never return an undeformed mesh for a skinned node.
   */
  resolveNodeMeshGeometry?: (nodeIndex: number) =>
    | {
        /** Positions. */
        positions: ArrayLike<number>;
        /** Indices. */
        indices: ArrayLike<number>;
      }
    | undefined;
  /** Opt into legacy geometry.mesh; return decoded, referenced mesh vertices as flat XYZs.
   * Only convex hulls exactly equal to an axis-aligned box are currently supported.
   */
  resolveLegacyMeshPositions?: (meshIndex: number) => ArrayLike<number>;
  /** Explicit sample-era mesh profile; indices describe triangles, positions are flat XYZs. */
  resolveLegacyMeshGeometry?: (meshIndex: number) => {
    /** Positions. */
    positions: ArrayLike<number>;
    /** Indices. */
    indices: ArrayLike<number>;
  };
  /** kg/m³ for additive uniform-density primitive mass calculation. Defaults to 1000. */
  density?: number;
};
