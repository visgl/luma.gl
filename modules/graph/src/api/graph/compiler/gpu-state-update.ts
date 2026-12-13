// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {GPUExpressionStep} from '../expressions/gpu-expression-step';
import {GPUExpressionOperation} from '../expressions/gpu-expression-operation';
import {GPUCopyOperation} from '../operations/gpu-transfer-operation';
import type {GPUExpressionPlan, GPUExpressionProgram} from './gpu-expression-plan';

/** Physical read/write access to a state row. Logical validation uses the original operations. */
class StateUpdate extends GPUExpressionStep {
  /** Retain the original backend implementation. */
  readonly definition: GPUExpressionStep['definition'];

  /** Write the state slot directly instead of publishing an intermediate. */
  constructor(
    operation: GPUExpressionStep,
    target: string,
    private readonly references: readonly string[]
  ) {
    super({...operation, output: target});
    this.definition = operation.definition;
  }

  /** The old row and the destination share exactly one storage binding. */
  override get contract() {
    return {
      values: this.references.map(value => ({
        value,
        access: value === this.output ? ('read-write' as const) : ('read' as const)
      }))
    };
  }
}

/**
 * Prove a closed update with no other observers of the intermediate. Limit the
 * first implementation to single-component storage so a lane cannot overwrite
 * a subsequent lane's input. The invocation still checks chunk and alias safety.
 */
export function planStateUpdate(program: GPUExpressionProgram): GPUExpressionPlan | undefined {
  if (program.requiresCPUExecution || program.operations.length !== 2) return undefined;
  const [expression, copy] = program.operations;
  if (
    !(expression instanceof GPUExpressionOperation) ||
    !(copy instanceof GPUCopyOperation) ||
    Object.getPrototypeOf(expression) !== GPUExpressionOperation.prototype ||
    Object.getPrototypeOf(copy) !== GPUCopyOperation.prototype ||
    copy.input !== expression.output ||
    copy.target === undefined ||
    program.outputs.includes(copy.target) ||
    program.outputs.includes(copy.input)
  )
    return undefined;

  const plan = program.expressions[0];
  if (
    !plan ||
    plan.operation !== expression ||
    !['float32', 'uint32', 'sint32'].includes(plan.format) ||
    !plan.references.includes(copy.target) ||
    !program.vectors.some(vector => vector.role === 'state' && vector.id === copy.target) ||
    !program.vectors.some(vector => vector.role === 'value' && vector.id === copy.input)
  )
    return undefined;
  return {
    ...plan,
    operation: new StateUpdate(expression, copy.target, plan.references),
    stateUpdate: {copyId: copy.id, intermediate: copy.input}
  };
}
