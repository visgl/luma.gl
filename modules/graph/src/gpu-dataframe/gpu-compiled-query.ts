// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// SPDX-FileComment: Independently implemented for WebGPU; inspired by NVIDIA RAPIDS cuDF.

// Keep runtime imports of other dataframe modules out of this file. They lead back to the compiled
// query subclasses, and a bundler can then evaluate a subclass before its base class.
import type {CommandEncoder} from '@luma.gl/core/api';
import type {GPUVector} from '../api/data/gpu-vector';
import type {
  CompiledGPUCommandGraph,
  GPUCommandGraphEncoding
} from '../api/graph/commands/gpu-command-graph';
import type {GPUTypeMap} from '../api/tables/gpu-schema';
import type {GPUTable} from '../api/tables/gpu-table';
import {graphDispose} from '../utils/graph-dispose';
import type {GPUDataFrame, GPUDataFrameDictionaries, GPUDataFrameValidity} from './gpu-data-frame';
import type {GPUDataFrameNormalizedSortOptions} from './gpu-sort-query';

/** Caller-owned scalar values supplied to an already compiled dataframe filter. */
export type GPUDataFrameQueryParameters = Readonly<Record<string, number | boolean | null>>;

/** Internal ownership transferred to a query contribution or compiled query. @internal */
export type GPUDataFrameQueryResources<T extends GPUTypeMap> = {
  table: GPUTable<T>;
  validity: Readonly<GPUDataFrameValidity<T>>;
  dictionaries: Readonly<GPUDataFrameDictionaries<T>>;
  selectionMask: GPUVector<'uint32'>;
  rowIndices: GPUVector<'uint32'>;
  selectedCounts: GPUVector<'uint32'>;
  sourceViews: readonly Pick<GPUDataFrame, 'destroy'>[];
  ownedTables?: readonly Pick<GPUTable, 'destroy'>[];
  ownedVectors?: readonly GPUVector[];
};

/** Internal resources and graph transferred to a compiled dataframe query. */
export type CompiledGPUDataFrameQueryProps<T extends GPUTypeMap> = GPUDataFrameQueryResources<T> & {
  graph: CompiledGPUCommandGraph<GPUDataFrameQueryParameters>;
};

/** Releases the outputs and borrowed source views held by a query. @internal */
export function destroyGPUDataFrameQueryResources<T extends GPUTypeMap>(
  resources: GPUDataFrameQueryResources<T>
): void {
  resources.selectionMask.destroy();
  resources.rowIndices.destroy();
  resources.selectedCounts.destroy();
  for (const table of resources.ownedTables ?? []) table.destroy();
  for (const vector of resources.ownedVectors ?? []) vector.destroy();
  for (const sourceView of resources.sourceViews) sourceView.destroy();
}

/**
 * Reusable GPU dataframe query with source-aligned masks and stable per-batch selected row IDs.
 *
 * Encoding records work on a caller-owned command encoder. Submission and any optional readback
 * remain entirely application controlled; destroying a query never releases borrowed source data.
 */
export class CompiledGPUDataFrameQuery<T extends GPUTypeMap = GPUTypeMap> {
  /** Non-destructive projection of the original source table. */
  readonly table: GPUTable<T>;
  /** Explicit validity sidecars for every selected nullable source or derived column. */
  readonly validity: Readonly<GPUDataFrameValidity<T>>;
  /** Source categorical labels retained for selected, unmodified dictionary columns. */
  readonly dictionaries: Readonly<GPUDataFrameDictionaries<T>>;
  /** Canonical 0/1 selection flags with exactly the original source batch topology. */
  readonly selectionMask: GPUVector<'uint32'>;
  /** Stable, batch-local compacted source-row identities. */
  readonly rowIndices: GPUVector<'uint32'>;
  /** One GPU-resident selected-row count for every preserved source record batch. */
  readonly selectedCounts: GPUVector<'uint32'>;

  private readonly graph: CompiledGPUCommandGraph<GPUDataFrameQueryParameters>;
  private readonly resources: GPUDataFrameQueryResources<T>;
  private destroyed = false;

  /** @internal */
  constructor(props: CompiledGPUDataFrameQueryProps<T>) {
    this.table = props.table;
    this.validity = props.validity;
    this.dictionaries = props.dictionaries;
    this.selectionMask = props.selectionMask;
    this.rowIndices = props.rowIndices;
    this.selectedCounts = props.selectedCounts;
    this.graph = props.graph;
    this.resources = props;
  }

  /** Encodes reusable graph work without finishing or submitting the application encoder. */
  encode(
    commandEncoder: CommandEncoder,
    parameters: GPUDataFrameQueryParameters = {}
  ): GPUCommandGraphEncoding {
    if (this.destroyed) {
      throw new Error('Compiled GPUDataFrame query has been destroyed');
    }
    return this.graph.encode(commandEncoder, {parameters});
  }

  /** Releases this object at scope exit. */
  [graphDispose](): void {
    this.destroy();
  }

  /** Releases owned graph/output resources and borrowed source views. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;
    this.graph.destroy();
    destroyGPUDataFrameQueryResources(this.resources);
  }
}

/** Stable, source-batch-preserving numeric row ordering with optional per-batch top-K limits. */
export class CompiledGPUDataFrameSort<
  T extends GPUTypeMap = GPUTypeMap
> extends CompiledGPUDataFrameQuery<T> {
  /** Selected numeric source or derived column used to produce the row permutation. */
  readonly sortColumn: keyof T & string;
  /** Final order of valid numeric source values. */
  readonly direction: GPUDataFrameNormalizedSortOptions['direction'];
  /** Placement of explicitly null source rows, outside the numeric/NaN groups. */
  readonly nulls: GPUDataFrameNormalizedSortOptions['nulls'];
  /** Placement of NaN source rows within the non-null group. */
  readonly nans: GPUDataFrameNormalizedSortOptions['nans'];
  /** Stable sort algorithm requested independently for every source batch. */
  readonly algorithm: GPUDataFrameNormalizedSortOptions['algorithm'];
  /** Optional maximum number of retained rows in each original source batch. */
  readonly limit?: number;

  /** @internal */
  constructor(
    props: CompiledGPUDataFrameQueryProps<T>,
    column: keyof T & string,
    options: GPUDataFrameNormalizedSortOptions
  ) {
    super(props);
    this.sortColumn = column;
    this.direction = options.direction;
    this.nulls = options.nulls;
    this.nans = options.nans;
    this.algorithm = options.algorithm;
    this.limit = options.limit;
  }
}
