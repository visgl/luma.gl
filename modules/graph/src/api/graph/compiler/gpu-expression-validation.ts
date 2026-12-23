// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {GPUVector} from '../../data/gpu-vector';
import {GPUGraphScalar, GPUGraphVector, type GPUGraphTexture} from '../gpu-graph-value';
import type {GPUGraphOperationContract} from '../gpu-operation-contract';
import type {GPUExpressionPlan, GPUExpressionVectorShape} from './gpu-expression-plan';
import {
  type GPUExpressionStep,
  parsedExpression,
  getGPUExpressionReferences,
  type GPUExpressionRowFormat,
  isGPUExpressionRowFormat,
  getGPUExpressionFormat
} from '../expressions/gpu-expression-step';

/** Validate a numeric step against the declarations available at its position in the graph. */
export function planExpressionStep(
  operation: GPUExpressionStep,
  contract: GPUGraphOperationContract | undefined,
  declarations: ReadonlyMap<string, GPUGraphVector | GPUGraphScalar | GPUGraphTexture>,
  available: ReadonlySet<string>,
  initializedScalars: ReadonlySet<string>
): GPUExpressionPlan {
  const output = declarations.get(operation.output);
  if (!output || !isGPUExpressionRowFormat(output.format))
    throw new Error(
      `Expression output ${operation.output} must declare a 32-bit numeric row of width 1–4`
    );
  const expression =
    (contract as GPUExpressionStep['contract'])?.[parsedExpression] ??
    operation.definition.getContract(operation)[parsedExpression];
  const references = getGPUExpressionReferences(expression);
  if (references.includes(operation.output))
    throw new Error(`Reads ${operation.output} before it is produced`);
  const formats = new Map<string, GPUExpressionRowFormat>();
  for (const name of references) {
    const declaration = declarations.get(name);
    if (!declaration || !isGPUExpressionRowFormat(declaration.format))
      throw new Error(`Expression input ${name} must declare a 32-bit numeric row of width 1–4`);
    formats.set(name, declaration.format);
    if (!available.has(name)) throw new Error(`Reads ${name} before it is produced`);
  }
  if (
    output instanceof GPUGraphScalar &&
    references.some(name => declarations.get(name) instanceof GPUGraphVector)
  )
    throw new Error(`Vector expression cannot write scalar ${operation.output}`);
  if (
    output instanceof GPUGraphVector &&
    !references.some(name => declarations.get(name) instanceof GPUGraphVector) &&
    !(output.role === 'value' && output.length !== undefined)
  )
    throw new Error(
      `Vector expression ${operation.output} requires a vector input to determine its shape`
    );
  const format = getGPUExpressionFormat(expression, formats);
  if (output.format !== format)
    throw new Error('Expression result type must match its output declaration');

  return {
    operation,
    expression,
    format,
    formats,
    references,
    gpuScalarInputs: references.filter(name => initializedScalars.has(name))
  };
}

/** Resolve row counts from this invocation, including vectors with deferred storage. */
export function resolveExpressionShape(
  plan: GPUExpressionPlan,
  vectors: ReadonlyMap<string, GPUGraphVector>,
  values: ReadonlyMap<string, GPUVector | number>,
  getShape: (name: string) => GPUExpressionVectorShape | undefined
): GPUExpressionVectorShape {
  let chunkLengths: readonly number[] | undefined;
  for (const name of plan.references) {
    const shape = getShape(name);
    if (!shape && !values.has(name) && !plan.gpuScalarInputs.includes(name))
      throw new Error(`Missing execution binding ${name}`);
    // A scalar produced on the GPU also has storage, but cannot determine the row count.
    if (!shape || !vectors.has(name)) continue;
    if (chunkLengths && !haveMatchingChunks(chunkLengths, shape.chunkLengths))
      throw new Error(`Expression ${plan.operation.id} requires matching vector chunk boundaries`);
    chunkLengths ??= shape.chunkLengths;
  }
  const output = vectors.get(plan.operation.output);
  if (!output) return {length: 1, chunkLengths: [1]};
  chunkLengths ??=
    output.chunkLengths ?? (output.length === undefined ? undefined : [output.length]);
  if (!chunkLengths) throw new Error(`Cannot infer length of ${output.id}`);
  const length = chunkLengths.reduce((total, count) => total + count, 0);
  if (output.length !== undefined && output.length !== length)
    throw new Error(`Length constraint failed for ${output.id}`);
  if (output.chunkLengths && !haveMatchingChunks(chunkLengths, output.chunkLengths))
    throw new Error(`Chunk constraint failed for ${output.id}`);
  return {length, chunkLengths};
}

/** Compare ordered chunk boundaries, including empty chunks. */
function haveMatchingChunks(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((count, index) => count === right[index]);
}
