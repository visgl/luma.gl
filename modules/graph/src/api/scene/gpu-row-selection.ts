// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert} from '@luma.gl/core/api';
import type {GPUCommandGraph, GPUGraphDataView} from '../graph/commands/gpu-command-graph';
import type {GPURowSelectionMask} from '../graph/utils/graph-data-view-utils';
import {validateChunkViews} from '../graph/utils/gpu-chunk-utils';
import {getGraphVectorData} from '../graph/utils/graph-vector-view-utils';
import {
  GPUGather,
  type GPUGatherFormat,
  type GPUGatherProps
} from '../../gpu-primitives/gpu-gather';
import {GPUVisibilityWorkflow} from './gpu-visibility-workflow';

/** Borrowed storage for a stable selection over one logical sequence of source rows. */
export type GPURowSelectionProps<
  Mask extends GPURowSelectionMask = GPURowSelectionMask,
  Indices extends GPURowSelectionMask = GPURowSelectionMask
> = {
  id?: string;
  /** Source-aligned flags. Every nonzero word selects its row. */
  mask: Mask;
  /** Destination for compacted zero-based row positions, never application IDs. */
  indices: Indices;
  /** One writable word, optionally an indirect record's instance count. */
  count: GPUGraphDataView<'uint32'>;
  /** Optional resident sequence 0..length-1 in source order. Generated when omitted. */
  identity?: GPURowSelectionMask;
};

/** Publish a stable row prefix once and reuse it across gathers, analytics and indirect draws. */
export class GPURowSelection<
  Mask extends GPURowSelectionMask = GPURowSelectionMask,
  Indices extends GPURowSelectionMask = GPURowSelectionMask
> {
  readonly id: string;
  readonly mask: Mask;
  readonly indices: Indices;
  readonly count: GPUGraphDataView<'uint32'>;
  /** Allocated index rows. Only the first count entries are live. */
  readonly capacity: number;
  private readonly workflow: GPUVisibilityWorkflow;

  constructor(props: GPURowSelectionProps<Mask, Indices>) {
    this.id = props.id ?? 'row-selection';
    this.mask = props.mask;
    this.indices = props.indices;
    this.count = props.count;
    this.capacity = this.indices.length;
    // The count is a scalar. Compaction must not overwrite its inputs or the count record.
    assert(this.count.length === 1 && this.mask.length <= 0xffffffff);
    const destinations = new Set(getGraphVectorData(this.indices).map(view => view.buffer));
    assert(!destinations.has(this.count.buffer));
    destinations.add(this.count.buffer);
    for (const input of props.identity ? [this.mask, props.identity] : [this.mask]) {
      for (const chunk of getGraphVectorData(input)) assert(!destinations.has(chunk.buffer));
    }
    this.workflow = new GPUVisibilityWorkflow({
      id: this.id,
      predicates: [{kind: 'selection', mask: this.mask}],
      outputMask: this.mask,
      sourceIds: props.identity,
      output: this.indices,
      count: this.count
    });
  }

  /** Add this selection to the graph before adding any consumers. */
  getCommandNodes<Parameters>(graph: GPUCommandGraph<Parameters>) {
    // Disjoint ranges in one buffer are legal, but compacted rows must not overwrite each other.
    if ('data' in this.indices && this.indices.data.length > 1) {
      validateChunkViews(graph, [], [this.indices]);
    }
    return this.workflow.getCommandNodes(graph);
  }

  /** Gather an aligned column, including repeated application IDs, only over the live prefix. */
  gather<Format extends GPUGatherFormat>(
    props: Pick<GPUGatherProps<Format>, 'source' | 'output' | 'id'>
  ): GPUGather<Format> {
    // A gather addresses the same source row domain, regardless of physical partitioning.
    assert(props.source.length === this.mask.length);
    return new GPUGather({...props, indices: this.indices, count: this.count});
  }
}
