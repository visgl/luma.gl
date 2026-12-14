// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {getGPUOperationValueName} from '../gpu-operation-contract';
import {GPUCompositeOperation} from '../gpu-operation';
import {
  GPUExpressionStep,
  getGPUExpressionRowInfo,
  pureExpression,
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

/** Compare two legal topological orders by simultaneous scratch bytes per row.
 * Dynamic vector lengths are unknown, so preserve authored order on ties. */
function peakScratch(plans: GPUExpressionPlan[], selected: Set<string>) {
  const last = new Map<string, number>();
  plans.forEach((plan, index) => {
    for (const name of plan.references) last.set(name, index);
  });
  const sizes = new Map<string, number>();
  let peak = 0;
  let live = 0;
  plans.forEach((plan, index) => {
    const name = plan.operation.output;
    if (!selected.has(name)) {
      const size = 4 * getGPUExpressionRowInfo(plan.format).components;
      sizes.set(name, size);
      live += size;
      peak = Math.max(peak, live);
    }
    for (const input of plan.references)
      if (last.get(input) === index) live -= sizes.get(input) ?? 0;
  });
  return peak;
}

/** Prefer a depth-first traversal only when it reduces peak intermediate storage. */
function scheduleExpressions(plans: GPUExpressionPlan[], selected: Set<string>) {
  const producers = new Map(plans.map(plan => [plan.operation.output, plan]));
  const visited = new Set<string>();
  const ordered: GPUExpressionPlan[] = [];
  // Walk backwards from each observable result. Finish one branch before
  // starting the next, without recursion on deep generated graphs.
  for (const plan of plans) {
    if (!selected.has(plan.operation.output)) continue;
    const stack = [plan];
    while (stack.length) {
      const current = stack.at(-1)!;
      const name = current.operation.output;
      if (visited.has(name)) {
        stack.pop();
        continue;
      }
      const pending = current.references.find(input => producers.has(input) && !visited.has(input));
      if (pending !== undefined) stack.push(producers.get(pending)!);
      else {
        ordered.push(current);
        visited.add(name);
        stack.pop();
      }
    }
  }
  return ordered.length === plans.length &&
    peakScratch(ordered, selected) < peakScratch(plans, selected)
    ? ordered
    : plans;
}

/** Only built-in single-assignment vector expressions are movable. Opaque
 * lowerings, host interactions, state writes and branches retain their order. */
function optimizeExpressions(
  program: GPUExpressionProgram,
  custom: boolean,
  removed: Set<string>,
  eliminated: {operationId: string; replacement?: string}[]
) {
  const changes: string[] = [];
  const privateVectors = new Set(
    program.vectors.filter(vector => vector.role === 'value').map(vector => vector.id)
  );
  const vectorNames = new Set(program.vectors.map(vector => vector.id));
  const selected = new Set(program.outputs);
  if (
    custom ||
    program.requiresCPUExecution ||
    // A loop can remain a single binding operation whose scalar summary omits vector reads.
    program.operations.some(operation => operation instanceof GPUCompositeOperation)
  ) {
    return {expressions: program.expressions, changes};
  }
  const required = new Set(selected);
  let movable = true;
  for (const operation of program.operations) {
    if (
      operation instanceof GPUExpressionStep &&
      pureExpression in operation &&
      privateVectors.has(operation.output)
    )
      continue;
    movable = false;
    const contract = program.contracts.get(operation);
    if (!contract) return {expressions: program.expressions, changes};
    // Keep all resources touched by an effect, including writes to previously
    // initialized storage. Preserve the effect even when it has no outputs.
    for (const use of contract.values) required.add(getGPUOperationValueName(use.value));
  }
  for (let index = program.expressions.length - 1; index >= 0; index--) {
    const plan = program.expressions[index];
    if (required.has(plan.operation.output)) {
      for (const name of plan.references) required.add(name);
    } else {
      removed.add(plan.operation.output);
      eliminated.push({operationId: plan.operation.id});
      changes.push('Unused result · ' + plan.operation.id);
    }
  }
  if (!movable)
    return {
      expressions: program.expressions.filter(plan => !removed.has(plan.operation.output)),
      changes
    };
  const canonical = new Map<string, GPUExpressionPlan>();
  const replacements = new Map<string, string>();
  const retained: GPUExpressionPlan[] = [];
  for (const original of program.expressions) {
    const output = original.operation.output;
    if (removed.has(output)) continue;
    let plan = original;
    for (const input of original.references) {
      const name = replacements.get(input);
      if (name === undefined) continue;
      const {expression} = inlineReference(plan.expression, input, {kind: 'reference', name});
      const references = getGPUExpressionReferences(expression);
      const formats = new Map(plan.formats);
      formats.set(name, formats.get(input)!);
      plan = {
        ...plan,
        expression,
        references,
        formats,
        operation: new FusedExpression(original.operation, references)
      };
    }
    // Constant-only expressions may have different explicit output shapes.
    if (!selected.has(output) && plan.references.some(input => vectorNames.has(input))) {
      const key = JSON.stringify(
        [plan.format, plan.operation.integerRounding, plan.expression],
        (_key, value) => (Object.is(value, -0) ? {negativeZero: true} : value)
      );
      const prior = canonical.get(key);
      if (prior) {
        replacements.set(output, prior.operation.output);
        removed.add(output);
        eliminated.push({operationId: plan.operation.id, replacement: prior.operation.id});
        changes.push('Shared result · ' + plan.operation.id + ' → ' + prior.operation.id);
        continue;
      }
      canonical.set(key, plan);
    }
    retained.push(plan);
  }
  const expressions = scheduleExpressions(retained, selected);
  if (expressions !== retained)
    changes.push(
      'Reduced peak scratch per row · ' + expressions.map(plan => plan.operation.id).join(' → ')
    );
  return {expressions, changes};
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
  const eliminated: {operationId: string; replacement?: string}[] = [];
  const {expressions, changes} = optimizeExpressions(program, custom, removed, eliminated);
  const vectors = new Set(program.vectors.map(vector => vector.id));
  // Bound shader depth and compile time even for long generated programs.
  let chainLength = 1;
  const consumers = new Map<string, number>();
  for (const plan of expressions)
    for (const name of plan.references) consumers.set(name, (consumers.get(name) ?? 0) + 1);
  const straight = program.operations.every(operation => operation instanceof GPUExpressionStep);
  for (const next of expressions) {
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
    changes: Object.freeze(changes),
    eliminated: Object.freeze(eliminated.map(entry => Object.freeze(entry))),
    operations:
      !changes.length && !removed.size
        ? program.operations
        : straight
          ? plans.map(plan => plan.operation)
          : program.operations.filter(
              operation =>
                !(operation instanceof GPUExpressionStep && removed.has(operation.output))
            )
  };
}
