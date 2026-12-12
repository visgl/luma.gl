// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert} from '@luma.gl/core/api';
import {GPUCPUOperation} from '../operations/gpu-cpu-operation';
import type {GPUExpressionProgram} from './gpu-expression-plan';
import type {GPUGraphEntry} from '../gpu-operation';
import {getGPUOperationValueName} from '../gpu-operation-contract';

/** Ordered host barriers and the values that must escape each GPU region. @internal */
export type GPUGraphStage =
  | GPUCPUOperation
  | {
      /** Contiguous device operations in source order. */
      operations: GPUGraphEntry[];
      /** External reads and results from preceding regions. */
      inputs: string[];
      /** Every write, including temporary values whose shape constraints must survive. */
      writes: string[];
      /** Selected values and values needed after this region. */
      outputs: string[];
    };

/** Partition a numeric program by host callbacks, then determine live values at the boundaries. */
export function planGPUStages(program: GPUExpressionProgram): GPUGraphStage[] {
  const stages: GPUGraphStage[] = [];
  for (const operation of program.operations) {
    if (operation instanceof GPUCPUOperation) {
      stages.push(operation);
      continue;
    }
    const previous = stages.at(-1);
    if (previous && !(previous instanceof GPUCPUOperation)) previous.operations.push(operation);
    else stages.push({operations: [operation], inputs: [], writes: [], outputs: []});
  }
  // Compute live-outs backwards. Only host consumers and selected results need handles.
  const live = new Set(program.outputs);
  for (let index = stages.length - 1; index >= 0; index--) {
    const stage = stages[index];
    if (stage instanceof GPUCPUOperation) {
      for (const name of Object.keys(stage.outputs)) live.delete(name);
      for (const name of Object.values(stage.inputs)) live.add(name);
      continue;
    }
    const inputs = new Set<string>();
    const produced = new Set<string>();
    for (const operation of stage.operations) {
      const contract = program.operationContracts.get(operation);
      // Mixed execution requires explicit access contracts.
      assert(contract);
      for (const use of contract.values) {
        const name = getGPUOperationValueName(use.value);
        if (use.access !== 'write' && !produced.has(name)) inputs.add(name);
      }
      for (const use of contract.values)
        if (use.access !== 'read') produced.add(getGPUOperationValueName(use.value));
    }
    stage.inputs = [...inputs];
    stage.writes = [...produced];
    stage.outputs = stage.writes.filter(name => live.has(name));
    for (const name of produced) live.delete(name);
    for (const name of inputs) live.add(name);
  }
  return stages;
}
