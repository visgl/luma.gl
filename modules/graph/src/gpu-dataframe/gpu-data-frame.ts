// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// SPDX-FileComment: Independently implemented for WebGPU; inspired by NVIDIA RAPIDS cuDF.

import {graphDispose} from '../utils/graph-dispose';
import {
  GPUDataFrameJoinPairsQuery,
  type CompiledGPUDataFrameJoinPairs,
  type GPUDataFrameJoinPairsOptions
} from './gpu-join-pairs';
import type {GPUCommandGraph} from '../api/graph/commands/gpu-command-graph';
import type {GPUDataFrameQueryParameters} from './gpu-query-compiler';
import type {BufferLayout} from '@luma.gl/core/api';
import {GPUData} from '../api/data/gpu-data';
import {GPUVector} from '../api/data/gpu-vector';
import {type GPUVectorFormat} from '../api/data/gpu-vector-format';
import {GPURecordBatch, type GPURecordBatchSourceInfo} from '../api/tables/gpu-record-batch';
import {GPUTable, type GPUColumn} from '../api/tables/gpu-table';
import {type GPUField, type GPUSchema, type GPUTypeMap} from '../api/tables/gpu-schema';
import {GPUDataFrameQuery} from './gpu-data-frame-query';

/** Whether a dataframe borrows its source resources or destroys them on disposal. */
export type GPUDataFrameOwnership = 'borrowed' | 'owned';

/** One existing varying or constant GPU table column exposed by a dataframe. */
export type GPUDataFrameColumn<Format extends GPUVectorFormat = GPUVectorFormat> =
  GPUColumn<Format>;

/**
 * Source-row identity retained for one dataframe batch, when supplied by the source adapter.
 * `null` marks a batch packed from several source batches, which has no single source identity.
 */
export type GPUDataFrameSourceInfo = GPURecordBatchSourceInfo | null | undefined;

/** A source-row-aligned GPU validity mask for each explicitly nullable dataframe column. */
export type GPUDataFrameValidity<T extends GPUTypeMap = GPUTypeMap> = Partial<{
  [Name in keyof T & string]: GPUVector<'uint32'>;
}>;

/** Adapter-owned categorical labels retained without depending on Apache Arrow. */
export type GPUDataFrameDictionary =
  | readonly unknown[]
  | Readonly<{
      /** Dictionary values referenced by integer GPU column indices. */
      values: readonly unknown[];
      /** Whether the source dictionary establishes an explicit category order. */
      ordered?: boolean;
    }>;

/** Adapter-owned dictionary metadata keyed by existing dataframe column names. */
export type GPUDataFrameDictionaries<T extends GPUTypeMap = GPUTypeMap> = Partial<{
  [Name in keyof T & string]: GPUDataFrameDictionary;
}>;

/** Existing GPU table resources and optional explicit analytical sidecars. */
export type GPUDataFrameProps<T extends GPUTypeMap = GPUTypeMap> = {
  /** Existing GPU table whose preserved batches provide dataframe storage. */
  table: GPUTable<T>;
  /** Optional, batch-aligned GPU validity masks. Missing masks remain explicitly unknown. */
  validity?: GPUDataFrameValidity<T>;
  /** Optional source-adapter categorical labels. */
  dictionaries?: GPUDataFrameDictionaries<T>;
  /** Ownership of the source table and supplied validity masks. Defaults to `borrowed`. */
  ownership?: GPUDataFrameOwnership;
};

/**
 * Immutable analytical views over existing GPU-resident table columns and record batches.
 *
 * Constructing or projecting a dataframe creates only lightweight CPU metadata. Source buffers,
 * Arrow record-batch boundaries, explicit validity sidecars, and stable source-row identities are
 * retained without copying, repacking, submitting GPU work, or reading GPU data.
 */
export class GPUDataFrame<T extends GPUTypeMap = GPUTypeMap> {
  /** Original table or a non-destructive table projection with borrowed GPU data chunks. */
  readonly table: GPUTable<T>;
  /** Explicit, GPU-resident validity masks retained for selected columns. */
  readonly validity: Readonly<GPUDataFrameValidity<T>>;
  /** Adapter-owned categorical labels retained for selected columns. */
  readonly dictionaries: Readonly<GPUDataFrameDictionaries<T>>;
  /** Whether this particular dataframe directly owns its source resources. */
  readonly ownership: GPUDataFrameOwnership;

  private ownsProjectedTable = false;
  private destroyed = false;

  /** Wraps one existing GPU table without allocating or submitting any GPU work. */
  constructor({
    table,
    validity = {},
    dictionaries = {},
    ownership = 'borrowed'
  }: GPUDataFrameProps<T>) {
    if (ownership !== 'borrowed' && ownership !== 'owned') {
      throw new Error('GPUDataFrame ownership must be borrowed or owned');
    }

    assertValidDataFrameValidity(table, validity);
    assertValidDataFrameDictionaries(table, dictionaries);

    this.table = table;
    this.validity = Object.freeze({...validity});
    this.dictionaries = Object.freeze({...dictionaries});
    this.ownership = ownership;
  }

  /** GPU-facing fields and source-adapter schema metadata in dataframe column order. */
  get schema(): GPUSchema<T> {
    return this.table.schema;
  }

  /** Logical row count across preserved source record batches. */
  get numRows(): number {
    return this.table.numRows;
  }

  /** Number of selected varying and constant GPU table columns. */
  get numCols(): number {
    return this.table.numCols;
  }

  /** Selected column names in their requested logical order. */
  get columnNames(): readonly (keyof T & string)[] {
    return this.schema.fields.map(field => field.name);
  }

  /** Existing record-batch boundaries, including intentionally empty source batches. */
  get batches(): readonly GPURecordBatch[] {
    return this.table.batches;
  }

  /** Source-batch indices, stable source-row offsets, and source-row counts in batch order. */
  get sourceInfo(): readonly GPUDataFrameSourceInfo[] {
    return this.batches.map(batch => batch.sourceInfo);
  }

  /** Returns one existing varying GPU vector or immutable logical constant by column name. */
  column<Name extends keyof T & string>(columnName: Name): GPUDataFrameColumn<T[Name]> {
    this.assertAvailable();
    const column = this.table.gpuColumns[columnName];
    if (!column) {
      throw new Error(`GPUDataFrame column "${columnName}" does not exist`);
    }
    return column as GPUDataFrameColumn<T[Name]>;
  }

  /** Starts an immutable query plan over this dataframe's columns. */
  query(): GPUDataFrameQuery<T> {
    this.assertAvailable();
    return new GPUDataFrameQuery(this, [], this.columnNames);
  }

  /** Plans a bounded GPU row-pair join with repeated or composite keys. */
  joinPairs<Right extends GPUTypeMap>(
    right: GPUDataFrame<Right>,
    options: GPUDataFrameJoinPairsOptions<keyof T & string, keyof Right & string>
  ): GPUDataFrameJoinPairsQuery<T, Right>;
  /** Compiles the join immediately when the caller supplies a command graph. */
  joinPairs<Right extends GPUTypeMap>(
    right: GPUDataFrame<Right>,
    options: GPUDataFrameJoinPairsOptions<keyof T & string, keyof Right & string>,
    graph: GPUCommandGraph<GPUDataFrameQueryParameters>
  ): CompiledGPUDataFrameJoinPairs;
  joinPairs<Right extends GPUTypeMap>(
    right: GPUDataFrame<Right>,
    options: GPUDataFrameJoinPairsOptions<keyof T & string, keyof Right & string>,
    graph?: GPUCommandGraph<GPUDataFrameQueryParameters>
  ): GPUDataFrameJoinPairsQuery<T, Right> | CompiledGPUDataFrameJoinPairs {
    this.assertAvailable();
    const query = new GPUDataFrameJoinPairsQuery(this, right, options);
    return graph ? query.compile(graph) : query;
  }

  /**
   * Projects columns as a zero-copy view whose source storage lifetime stays with its owner.
   * Keep the source table and validity buffers alive through every use of the view.
   */
  select<ColumnName extends keyof T & string>(
    columnNames: readonly ColumnName[]
  ): GPUDataFrame<Pick<T, ColumnName>> {
    this.assertAvailable();
    assertSelectedDataFrameColumns(this.table, columnNames);

    const projectedTable = createProjectedDataFrameTable(this.table, columnNames);
    const projectedValidity = selectDataFrameMetadata(this.validity, columnNames);
    const projectedDictionaries = selectDataFrameMetadata(this.dictionaries, columnNames);
    const projection = new GPUDataFrame<Pick<T, ColumnName>>({
      table: projectedTable,
      validity: projectedValidity,
      dictionaries: projectedDictionaries,
      ownership: 'borrowed'
    });

    projection.ownsProjectedTable = true;
    return projection;
  }

  /** Releases this object at scope exit. */
  [graphDispose](): void {
    this.destroy();
  }

  /** Releases owned source storage or the projection-local table wrapper. */
  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    if (this.ownsProjectedTable || this.ownership === 'owned') {
      this.table.destroy();
    }
    if (this.ownership === 'owned') {
      for (const validity of new Set(Object.values(this.validity))) validity?.destroy();
    }
  }

  /** Prevents new queries or column access after this dataframe view has been released. */
  private assertAvailable(): void {
    if (this.destroyed) {
      throw new Error('GPUDataFrame has been destroyed');
    }
  }
}

/** Ensures every provided GPU validity vector follows the source table's exact batch topology. */
function assertValidDataFrameValidity<T extends GPUTypeMap>(
  table: GPUTable<T>,
  validity: GPUDataFrameValidity<T>
): void {
  for (const [columnName, vector] of Object.entries(validity)) {
    if (!table.schema.fields.some(field => field.name === columnName)) {
      throw new Error(`GPUDataFrame validity column "${columnName}" does not exist`);
    }
    if (!table.gpuVectors[columnName]) {
      throw new Error(`GPUDataFrame validity column "${columnName}" must contain GPU vector data`);
    }
    if (!vector || !(vector instanceof GPUVector) || vector.format !== 'uint32') {
      throw new Error(`GPUDataFrame validity column "${columnName}" requires a uint32 GPUVector`);
    }
    if (vector.length !== table.numRows) {
      throw new Error(
        `GPUDataFrame validity column "${columnName}" must match the table row count`
      );
    }
    if (vector.data.length !== table.batches.length) {
      throw new Error(
        `GPUDataFrame validity column "${columnName}" must match source batch chunks`
      );
    }
    for (const [batchIndex, batch] of table.batches.entries()) {
      if (vector.data[batchIndex]?.length !== batch.numRows) {
        throw new Error(
          `GPUDataFrame validity column "${columnName}" must match source batch ${batchIndex}`
        );
      }
    }
  }
}

/** Ensures dictionary labels describe columns already present in the existing GPU table. */
function assertValidDataFrameDictionaries<T extends GPUTypeMap>(
  table: GPUTable<T>,
  dictionaries: GPUDataFrameDictionaries<T>
): void {
  for (const columnName of Object.keys(dictionaries)) {
    if (!table.schema.fields.some(field => field.name === columnName)) {
      throw new Error(`GPUDataFrame dictionary column "${columnName}" does not exist`);
    }
  }
}

/** Rejects missing and repeated columns before allocating any projection metadata. */
function assertSelectedDataFrameColumns<T extends GPUTypeMap>(
  table: GPUTable<T>,
  columnNames: readonly (keyof T & string)[]
): void {
  const selectedNames = new Set<string>();
  for (const columnName of columnNames) {
    if (!table.schema.fields.some(field => field.name === columnName)) {
      throw new Error(`GPUDataFrame column "${columnName}" does not exist`);
    }
    if (selectedNames.has(columnName)) {
      throw new Error(`GPUDataFrame column "${columnName}" cannot be selected more than once`);
    }
    selectedNames.add(columnName);
  }
}

/** Creates projected batches and constants without borrowing the source table's ownership handles. */
function createProjectedDataFrameTable<T extends GPUTypeMap, ColumnName extends keyof T & string>(
  source: GPUTable<T>,
  columnNames: readonly ColumnName[]
): GPUTable<Pick<T, ColumnName>> {
  const projectedFields = columnNames.map(columnName =>
    copyDataFrameField(getRequiredDataFrameField(source.schema.fields, columnName))
  );
  const projectedSchema: GPUSchema<Pick<T, ColumnName>> = {
    fields: projectedFields as GPUSchema<Pick<T, ColumnName>>['fields'],
    metadata: new Map(source.schema.metadata)
  };
  const projectedLayouts = selectDataFrameBufferLayouts(source.bufferLayout, columnNames);

  if (source.batches.length === 0) {
    return new GPUTable<Pick<T, ColumnName>>({
      schema: projectedSchema,
      bufferLayout: projectedLayouts
    });
  }

  const projectedBatches = source.batches.map(batch =>
    createProjectedDataFrameBatch<T, ColumnName>(batch, columnNames)
  );
  const projectedConstants = Object.fromEntries(
    columnNames.flatMap(columnName => {
      const constant = source.gpuConstants[columnName];
      return constant ? [[columnName, constant]] : [];
    })
  );
  const projectedTable = new GPUTable<Pick<T, ColumnName>>({
    batches: projectedBatches,
    constants: projectedConstants
  });

  // GPUTable appends constant fields after varying fields; dataframe selection preserves caller order.
  projectedTable.schema = projectedSchema;
  projectedTable.numCols = projectedFields.length;
  synchronizeProjectedDataFrameColumns(projectedTable, columnNames);
  return projectedTable;
}

/** Rebuilds one record batch with non-owning data wrappers and its original source-row identity. */
function createProjectedDataFrameBatch<T extends GPUTypeMap, ColumnName extends keyof T & string>(
  source: GPURecordBatch,
  columnNames: readonly ColumnName[]
): GPURecordBatch<Pick<T, ColumnName>> {
  const projectedData: Record<string, GPUData> = {};
  const projectedFields: GPUField[] = [];

  for (const columnName of columnNames) {
    const sourceData = source.gpuData[columnName];
    if (!sourceData) {
      continue;
    }
    projectedData[columnName] = createBorrowedDataFrameData(sourceData);
    projectedFields.push(
      copyDataFrameField(getRequiredDataFrameField(source.schema.fields, columnName))
    );
  }

  const projectedLayouts = selectDataFrameBufferLayouts(source.bufferLayout, columnNames);
  return new GPURecordBatch<Pick<T, ColumnName>>({
    gpuData: projectedData,
    bufferLayout: projectedLayouts,
    fields: projectedFields,
    numRows: source.numRows,
    metadata: new Map(source.schema.metadata),
    sourceInfo: source.sourceInfo,
    nullCount: source.nullCount
  });
}

/** Copies one chunk's complete logical layout while borrowing its existing physical GPU buffer. */
export function createBorrowedDataFrameData(source: GPUData): GPUData {
  return new GPUData({
    buffer: source.buffer,
    bufferOwnership: 'borrow',
    format: source.format,
    length: source.length,
    valueLength: source.valueLength,
    stride: source.stride,
    byteOffset: source.byteOffset,
    byteStride: source.byteStride,
    rowByteLength: source.rowByteLength,
    readbackMetadata: source.readbackMetadata,
    valueOffsets: source.valueOffsets,
    nullBitmap: source.nullBitmap,
    valueByteLength: source.valueByteLength,
    dataType: source.dataType
  });
}

/** Finds an existing source schema field without silently synthesizing analytical type metadata. */
function getRequiredDataFrameField(fields: GPUField[], columnName: string): GPUField {
  const field = fields.find(candidate => candidate.name === columnName);
  if (!field) {
    throw new Error(`GPUDataFrame source schema is missing column "${columnName}"`);
  }
  return field;
}

/** Copies field metadata maps so editing a projection cannot mutate source-adapter schema metadata. */
function copyDataFrameField(field: GPUField): GPUField {
  return {
    ...field,
    ...(field.metadata ? {metadata: new Map(field.metadata)} : {})
  };
}

/** Copies selected buffer and attribute layouts so logical projection metadata remains independent. */
function selectDataFrameBufferLayouts(
  layouts: readonly BufferLayout[],
  columnNames: readonly string[]
): BufferLayout[] {
  return columnNames.flatMap(columnName =>
    layouts
      .filter(layout => layout.name === columnName)
      .map(layout => ({
        ...layout,
        ...(layout.attributes
          ? {attributes: layout.attributes.map(attribute => ({...attribute}))}
          : {})
      }))
  );
}

/** Keeps physical column maps in requested order even when constants and vectors are interleaved. */
function synchronizeProjectedDataFrameColumns<T extends GPUTypeMap>(
  table: GPUTable<T>,
  columnNames: readonly string[]
): void {
  for (const columnName of Object.keys(table.gpuColumns)) {
    delete table.gpuColumns[columnName];
  }
  for (const columnName of columnNames) {
    const column = table.gpuVectors[columnName] ?? table.gpuConstants[columnName];
    if (column) {
      table.gpuColumns[columnName] = column;
    }
  }
}

/** Selects explicitly supplied metadata without copying GPU vectors or adapter-owned dictionaries. */
function selectDataFrameMetadata<Value, ColumnName extends string>(
  metadata: Readonly<Partial<Record<string, Value>>>,
  columnNames: readonly ColumnName[]
): Partial<Record<ColumnName, Value>> {
  const selected: Partial<Record<ColumnName, Value>> = {};
  for (const columnName of columnNames) {
    const value = metadata[columnName];
    if (value !== undefined) {
      selected[columnName] = value;
    }
  }
  return selected;
}
