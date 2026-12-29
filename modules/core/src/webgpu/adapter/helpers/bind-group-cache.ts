// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** One step in the path of a bind group's entries. */
type BindGroupNode = {
  /** The nodes of the next entry, by its native handle. */
  byHandle?: WeakMap<object, BindGroupNode>;
  /** The nodes of a range of this node's buffer, by offset and size. */
  byRange?: Map<string, BindGroupNode>;
  /** The bind group whose last entry this node is. */
  cached?: {bindingNumbers: number[]; bindGroup: GPUBindGroup};
};

/** Ranges kept per buffer and path. An application can move a range through a large buffer. */
const MAX_BUFFER_RANGES = 256;

/** The first node of each bind group layout. A layout belongs to one device. */
const rootNodes = new WeakMap<GPUBindGroupLayout, BindGroupNode>();

/**
 * Returns the bind group made earlier for the same layout and the same native handles, or makes it.
 *
 * The key is the native handle of each entry, not the luma.gl resource: a canvas texture and its
 * view get new handles in each frame. The handles are held weakly, so a bind group is released
 * with the first of its resources, and a group with a view of one frame does not outlive the view.
 */
export function getCachedBindGroup(
  layout: GPUBindGroupLayout,
  entries: GPUBindGroupEntry[],
  createBindGroup: () => GPUBindGroup
): GPUBindGroup {
  sortEntries(entries);

  let node = rootNodes.get(layout);
  if (!node) {
    node = {};
    rootNodes.set(layout, node);
  }
  for (const {resource} of entries) {
    const {buffer, offset, size} = resource as GPUBufferBinding;
    node = getHandleNode(node, buffer || resource);
    if (offset !== undefined || size !== undefined) {
      node = getRangeNode(node, `${offset}:${size}`);
    }
  }

  // Only an incomplete group has the same handles at other binding numbers.
  if (
    !node.cached ||
    !node.cached.bindingNumbers.every((number, index) => number === entries[index].binding)
  ) {
    node.cached = {
      bindingNumbers: entries.map(entry => entry.binding),
      bindGroup: createBindGroup()
    };
  }
  return node.cached.bindGroup;
}

function getHandleNode(node: BindGroupNode, handle: object): BindGroupNode {
  node.byHandle ||= new WeakMap();
  let nextNode = node.byHandle.get(handle);
  if (!nextNode) {
    nextNode = {};
    node.byHandle.set(handle, nextNode);
  }
  return nextNode;
}

function getRangeNode(node: BindGroupNode, range: string): BindGroupNode {
  node.byRange ||= new Map();
  let nextNode = node.byRange.get(range);
  if (!nextNode) {
    if (node.byRange.size >= MAX_BUFFER_RANGES) {
      node.byRange.clear();
    }
    nextNode = {};
    node.byRange.set(range, nextNode);
  }
  return nextNode;
}

/** Sorts entries by binding number. They follow the order of the bindings object. */
function sortEntries(entries: GPUBindGroupEntry[]): void {
  for (let index = 1; index < entries.length; index++) {
    if (entries[index - 1].binding > entries[index].binding) {
      entries.sort((left, right) => left.binding - right.binding);
      return;
    }
  }
}
