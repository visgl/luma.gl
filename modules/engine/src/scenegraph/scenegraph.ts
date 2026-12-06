// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Resource, assert, type RenderPass} from '@luma.gl/core/api';
import {Matrix4} from '@math.gl/core/matrix';
import {GroupNode} from './group-node';

/** Camera uniforms shared by all placements in a draw. */
export type ScenegraphView = {
  /** Combined camera view and projection matrix. */
  viewProjectionMatrix: Matrix4;
  /** Camera position in world space. */
  cameraPosition: [number, number, number];
};

/** Prepared source for repeated placements. Instances borrow the source from its owner. */
export abstract class ScenegraphAsset extends Resource {
  /** Create the rendering state shared by placements in one scenegraph. */
  abstract createBatch(): ScenegraphBatch;
}

/** Per-graph rendering state for all visible placements of one asset. */
export abstract class ScenegraphBatch extends Resource {
  /** Submit compatible primitives and return the number of draws. */
  abstract draw(pass: RenderPass, transforms: readonly Matrix4[], view: ScenegraphView): number;
}

/** Transform group that releases its scenegraph batch reference when destroyed. */
class Placement extends GroupNode {
  /** Creates a placement with the supplied inputs. */
  constructor(
    /** Release. */
    private release: (() => void) | null
  ) {
    super();
  }

  /** Releases the resources managed by this object. */
  override destroy(): void {
    const release = this.release;
    this.release = null;
    try {
      release?.();
    } finally {
      super.destroy();
    }
  }
}

/** Renderable mesh data resolved for a runtime node. */
export type ScenegraphMesh = {
  /** Runtime group containing the drawable primitives. */
  group: GroupNode;
  /** Imported index counts by primitive, when supplied by the source. */
  primitiveIndexCounts?: readonly (number | undefined)[];
};

/** A level-of-detail alternative resolved from an imported asset. */
export type ScenegraphLODLevel = {
  /** Runtime node providing this level's mesh. */
  nodeIndex: number;
  /** Screen coverage threshold for selecting this level. */
  screenCoverage: number;
};

/** Runtime scene roots and independently movable, batched asset placements. */
export class Scenegraph extends Resource {
  /** Transform parent of the scene's placements. */
  readonly root = new GroupNode();
  /** Additional scene roots supplied by an importer or application. */
  scenes: GroupNode[] = [];
  /** Preferred index into scenes. */
  defaultSceneIndex = 0;
  /** Runtime nodes keyed by stable numeric identifiers. */
  nodesByIndex: ReadonlyMap<number, GroupNode> = new Map();
  /** Runtime nodes keyed by stable string identifiers. */
  nodesById: ReadonlyMap<string, GroupNode> = new Map();
  /** Renderable meshes keyed by the runtime nodes they belong to. */
  meshesByNode: ReadonlyMap<GroupNode, ScenegraphMesh> = new Map();
  /** Detail alternatives keyed by the node index of the highest-detail level. */
  lodLevelsByNodeIndex: ReadonlyMap<number, readonly ScenegraphLODLevel[]> = new Map();
  /** Batches. */
  private readonly batches = new Map<
    ScenegraphAsset,
    {
      /** Batch. */
      batch: ScenegraphBatch;
      /** Count. */
      count: number;
    }
  >();
  /** Placement assets. */
  private readonly placementAssets = new Map<GroupNode, ScenegraphAsset>();

  /** Place a borrowed asset under the scene root. Destroy the returned group to remove it. */
  instantiate(asset: ScenegraphAsset): GroupNode {
    assert(!this.destroyed && !asset.destroyed);
    let entry = this.batches.get(asset);
    if (!entry) {
      entry = {batch: asset.createBatch().transferOwnershipTo(this), count: 0};
      this.batches.set(asset, entry);
    }
    entry.count++;
    const placement = new Placement(() => this.releasePlacement(placement));
    this.placementAssets.set(placement, asset);
    this.root.add(placement);
    return placement;
  }

  /** Batch visible root placements by asset, composing the scene and placement transforms. */
  draw(pass: RenderPass, view: ScenegraphView): number {
    const transforms = new Map<ScenegraphAsset, Matrix4[]>();
    if (!this.root.display) return 0;
    for (const node of this.root.children) {
      if (!(node instanceof Placement) || !node.display) continue;
      const asset = this.placementAssets.get(node);
      if (!asset) continue;
      const matrices = transforms.get(asset) ?? [];
      matrices.push(new Matrix4(this.root.matrix).multiplyRight(node.matrix));
      transforms.set(asset, matrices);
    }
    let draws = 0;
    for (const [asset, matrices] of transforms) {
      assert(!asset.destroyed);
      draws += this.batches.get(asset)!.batch.draw(pass, matrices, view);
    }
    return draws;
  }

  /** Unregisters the placement and releases the batch after its last placement is removed. */
  private releasePlacement(placement: GroupNode): void {
    const asset = this.placementAssets.get(placement);
    if (!asset) return;
    this.placementAssets.delete(placement);
    this.root.remove(placement);
    const entry = this.batches.get(asset)!;
    if (--entry.count === 0) {
      this.batches.delete(asset);
      entry.batch.destroy();
    }
  }

  /** Releases scene objects that borrow resources before owned children are destroyed. */
  protected override onBeforeDestroy(): void {
    // A detached placement still belongs to this graph until explicitly destroyed.
    const errors: unknown[] = [];
    for (const placement of this.placementAssets.keys()) {
      try {
        placement.destroy();
      } catch (error) {
        errors.push(error);
      }
    }
    this.root.removeAll();
    this.batches.clear();
    if (errors.length) throw new AggregateError(errors);
  }
}
