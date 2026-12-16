// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {GPUTypeMap} from '../../src/api/tables/gpu-schema';
import type {GPUCommandGraph} from '../../src/api/graph/commands/gpu-command-graph';
import type {GPUDataFrameQuery} from '../../src/gpu-dataframe/gpu-data-frame-query';
import type {
  GPUDataFrameJoinKey,
  GPUDataFrameJoinQuery
} from '../../src/gpu-dataframe/gpu-join-query';
import {planGPUDataFrameJoin} from '../../src/gpu-dataframe/gpu-join-compiler';
import {
  compileGPUDataFrameQuery,
  type GPUDataFrameQueryParameters
} from '../../src/gpu-dataframe/gpu-query-compiler';

/** Exercises the compiler's materialized outputs still used by the GPU SQL adapter. */
export function compileDataFrameQueryForTest<
  Logical extends GPUTypeMap,
  Column extends keyof Logical & string,
  Source extends GPUTypeMap
>(
  query: GPUDataFrameQuery<Logical, Column, Source>,
  graph: GPUCommandGraph<GPUDataFrameQueryParameters>
) {
  return compileGPUDataFrameQuery<Source, Pick<Logical, Column>>(
    query.source,
    query.predicates,
    query.selectedColumns,
    graph,
    query.derivedColumns
  );
}

/** Exercises GPU SQL's standalone join result and its diagnostics. */
export function compileDataFrameJoinForTest<
  Logical extends GPUTypeMap,
  Column extends keyof Logical & string,
  Right extends GPUTypeMap,
  LeftKey extends GPUDataFrameJoinKey<Logical, Column>,
  RightKey extends GPUDataFrameJoinKey<Right, keyof Right & string>,
  Source extends GPUTypeMap
>(
  join: GPUDataFrameJoinQuery<Logical, Column, Right, LeftKey, RightKey, Source>,
  graph: GPUCommandGraph<GPUDataFrameQueryParameters>
) {
  const {query, right, options, joinType} = join;
  return planGPUDataFrameJoin<Source, Pick<Logical, Column>, Right>(
    query.source,
    query.predicates,
    query.selectedColumns,
    query.derivedColumns,
    right,
    options,
    joinType
  ).compile(graph);
}
