// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  type BillboardControllerProps,
  type BillboardBinding,
  type BillboardOrientation,
  type GroupNode
} from '@luma.gl/engine/scenegraph';
import type {GLTFPostprocessed} from '../types/gltf-postprocessed-schema';
import {assert} from '@luma.gl/core/api';

/** Data describing glTF billboard definition. */
export type GLTFBillboardDefinition = Omit<BillboardOrientation, 'rotationAxis'> & {
  /** Rotation axis when supplied. */
  rotationAxis?: ('X' | 'Y' | 'Z')[] | 'y';
};

/** Options for parse glTF billboards. */
export type ParseGLTFBillboardsProps = {
  /** Whether to allow legacy y axis. */
  allowLegacyYAxis?: boolean;
  /** Postprocessed glTF asset used as the source. */
  gltf: Pick<GLTFPostprocessed, 'nodes'>;
  /** Scenes. */
  scenes: readonly GroupNode[];
  /** GlTF node index to node map. */
  gltfNodeIndexToNodeMap: ReadonlyMap<number, GroupNode>;
};

/** Resolve draft KHR_billboard attachments for the engine controller. */
export function parseGLTFBillboards(props: ParseGLTFBillboardsProps): BillboardControllerProps {
  const bindings: BillboardBinding[] = [];
  props.gltf.nodes.forEach((source, index) => {
    const definition = source.extensions?.['KHR_billboard'] as GLTFBillboardDefinition | undefined;
    if (!definition) return;
    const node = props.gltfNodeIndexToNodeMap.get(index);
    assert(node);
    // Lowercase y is a compatibility spelling accepted only for opted-in legacy assets.
    const axes = definition.rotationAxis || ['X', 'Y', 'Z'];
    assert(
      axes === 'y'
        ? props.allowLegacyYAxis === true
        : axes.length === 3 &&
            new Set(axes).size === 3 &&
            axes.every(axis => ['X', 'Y', 'Z'].includes(axis))
    );
    bindings.push({
      node,
      definition: {
        ...definition,
        ...(definition.viewDirection ? {viewDirection: [...definition.viewDirection]} : {}),
        ...(definition.up ? {up: [...definition.up]} : {}),
        rotationAxis: definition.rotationAxis === 'y' ? 'y' : 'all'
      },
      matrixAuthored: Boolean(source.matrix)
    });
  });
  return {scenes: props.scenes, bindings};
}
