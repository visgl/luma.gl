// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Ordering properties of a prepared draw, independent of its source material or renderer. */
export type SceneDrawOrder = {
  /** Masked geometry writes depth alongside opaque geometry. */
  alphaMode: 'OPAQUE' | 'MASK' | 'BLEND';
  /** Whether this surface samples the captured scene color. */
  transmissive: boolean;
  /** Positive camera-space depth, used to sort blended draws farthest first. */
  depth: number;
};

/** Stable sort comparator for opaque, transmissive, then back-to-front blended draws. */
export function compareSceneDrawOrder(
  firstSurface: SceneDrawOrder,
  secondSurface: SceneDrawOrder
): number {
  const firstIsTransparent = firstSurface.alphaMode === 'BLEND';
  const secondIsTransparent = secondSurface.alphaMode === 'BLEND';
  if (firstIsTransparent !== secondIsTransparent) {
    return firstIsTransparent ? 1 : -1;
  }
  if (!firstIsTransparent && firstSurface.transmissive !== secondSurface.transmissive) {
    return firstSurface.transmissive ? 1 : -1;
  }
  return firstIsTransparent ? secondSurface.depth - firstSurface.depth : 0;
}

/**
 * Returns draws with blending disabled first, then blended draws.
 * Preserves input order within each group and leaves the input unchanged.
 * Classify each draw using its material state. An undefined result means blending is disabled.
 */
export function orderDrawsByBlend<DrawT>(
  draws: readonly DrawT[],
  isBlended: (draw: DrawT) => boolean | undefined
): DrawT[] {
  const opaqueDraws: DrawT[] = [];
  const blendedDraws: DrawT[] = [];
  for (const draw of draws) {
    (isBlended(draw) ? blendedDraws : opaqueDraws).push(draw);
  }
  return opaqueDraws.concat(blendedDraws);
}
