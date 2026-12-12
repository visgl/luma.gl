// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  GPUExpressionStep,
  getGPUExpressionReferences,
  type GPUExpression
} from '../expressions/gpu-expression-step';
import type {GPUExpressionPlan, GPUExpressionProgram} from './gpu-expression-plan';
import type {GPUGraphFusionDecision} from '../diagnostics/gpu-execution-report';

/** The original program has already resolved and validated every declaration. Only
 * physical access contracts change when an intermediate is removed. */
class FusedExpression extends GPUExpressionStep {
  /** Reuse the consumer's backend implementations. */
  readonly definition: GPUExpressionStep['definition'];
  constructor(
    operation: GPUExpressionStep,
    private readonly inputs: readonly string[]
  ) {
    super(operation);
    this.definition = operation.definition;
  }
  override get contract() {
    return {
      values: [
        ...this.inputs.map(value => ({value, access: 'read' as const})),
        {value: this.output, access: 'write' as const}
      ]
    };
  }
}

/** Substitute a checked tree, never user text. Avoid duplicating multi-use producers. */
function inlineReference(tree: GPUExpression, name: string, replacement: GPUExpression) {
  let count = 0;
  function visit(node: GPUExpression): GPUExpression {
    switch (node.kind) {
      case 'literal':
        return node;
      case 'reference':
        if (node.name !== name) return node;
        count++;
        return replacement;
      case 'binary':
        return {...node, left: visit(node.left), right: visit(node.right)};
      case 'construct':
      case 'call':
        return {...node, arguments: node.arguments.map(visit)};
      default:
        return {...node, argument: visit(node.argument)};
    }
  }
  const expression = visit(tree);
  return {expression, count};
}

/** Plan straight-line, single-consumer vector chains while keeping the original
 * shape checks in GPUExpressionProgram.prepare. */
export function planExpressionFusion(
  program: GPUExpressionProgram,
  enabled: boolean,
  storageLimit: number,
  custom: boolean
) {
  const decisions: GPUGraphFusionDecision[] = [];
  const removed = new Set<string>();
  const plans: GPUExpressionPlan[] = [];
  const vectors = new Set(program.vectors.map(vector => vector.id));
  // Bound shader depth and compile time even for long generated programs.
  let chainLength = 1;
  const consumers = new Map<string, number>();
  for (const plan of program.expressions)
    for (const name of plan.references) consumers.set(name, (consumers.get(name) ?? 0) + 1);
  const straight = program.operations.every(operation => operation instanceof GPUExpressionStep);
  for (const next of program.expressions) {
    const prior = plans.at(-1);
    if (!prior) {
      plans.push(next);
      continue;
    }
    const name = prior.operation.output;
    const reject = (reason: string) => {
      decisions.push({
        producer: prior.operation.id,
        consumer: next.operation.id,
        fused: false,
        reason
      });
      plans.push(next);
      chainLength = 1;
    };
    if (!enabled) {
      reject('Fusion disabled');
      continue;
    }
    if (!straight || custom) {
      reject('Control flow, transfer or custom lowering');
      continue;
    }
    if (!next.references.includes(name)) {
      reject('No direct dependency');
      continue;
    }
    if (program.outputs.includes(name)) {
      reject('Intermediate selected as an output');
      continue;
    }
    if (consumers.get(name) !== 1) {
      reject('Multiple consumers');
      continue;
    }
    if (
      !vectors.has(name) ||
      !vectors.has(next.operation.output) ||
      !prior.references.some(input => vectors.has(input)) ||
      prior.format !== 'float32' ||
      next.format !== 'float32'
    ) {
      reject('Requires row-wise float32 vectors');
      continue;
    }
    if (chainLength >= 8) {
      reject('Eight-expression fusion limit');
      continue;
    }
    if (prior.operation.integerRounding !== next.operation.integerRounding) {
      reject('Different rounding modes');
      continue;
    }
    const {expression, count} = inlineReference(next.expression, name, prior.expression);
    if (count !== 1) {
      reject('Repeated reference');
      continue;
    }
    const references = getGPUExpressionReferences(expression);
    const buffers = references.filter(input => vectors.has(input)).length;
    if (buffers + 1 + Number(buffers < references.length) > storageLimit) {
      reject('Storage binding limit');
      continue;
    }
    const formats = new Map([...prior.formats, ...next.formats]);
    formats.delete(name);
    chainLength++;
    removed.add(name);
    plans[plans.length - 1] = {
      ...next,
      operation: new FusedExpression(next.operation, references),
      references,
      expression,
      formats
    };
    decisions.push({
      producer: prior.operation.id,
      consumer: next.operation.id,
      fused: true,
      reason: 'Single-use float32 intermediate'
    });
  }
  return {
    plans,
    decisions: Object.freeze(decisions.map(decision => Object.freeze(decision))),
    removed,
    operations: removed.size ? plans.map(plan => plan.operation) : program.operations
  };
}
