// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {GPUExpressionProgram} from './gpu-expression-plan';
import {GPUCPUOperation} from './gpu-cpu-operation';
import {getGPUOperationTree, type GPUGraphOperationTree} from './gpu-operation';
import {getGPUOperationValueName} from './gpu-operation-contract';
import type {GPUGraphLoweringReport} from './gpu-graph-compiler';
import type {
  GPUCommandGraphStats,
  GPUCommandGraphEncodingStats,
  GPUCommandGraphTimingReport
} from './gpu-command-graph';

/** Logical plan before invocation-dependent CPU inputs and shapes are known. */
export type GPUGraphExecutionPlan = {
  operations: (GPUGraphOperationTree & {reads: string[]; writes: string[]})[];
  values: {name: string; kind: string; format: string; role?: string}[];
  stages: {location: 'cpu' | 'gpu'; operations: string[]; reason: string}[];
  /** Required residency changes assuming GPU vector inputs and host scalar inputs. */
  transfers: Omit<GPUGraphTransfer, 'bytes'>[];
  outputs: {name: string; location: 'cpu' | 'gpu'}[];
};

/** Resolved commands and allocation statistics for one prepared GPU stage. */
export type GPUGraphPreparedPlan = {
  lowering: GPUGraphLoweringReport;
  memory: GPUCommandGraphStats;
};

/** One scheduler transfer. Bytes exclude alignment padding beyond the requested range. */
export type GPUGraphTransfer = {
  name: string;
  direction: 'upload' | 'readback';
  bytes: number;
  reason: string;
};

/** Observed invocation. Each submitted GPU stage compiles its own command graph today. */
export type GPUGraphExecutionReport = {
  plan: GPUGraphExecutionPlan;
  stages: (
    | {location: 'cpu'; operation: string; elapsedMilliseconds: number}
    | (GPUGraphPreparedPlan & {
        location: 'gpu';
        preparationMilliseconds: number;
        encoding: GPUCommandGraphEncodingStats;
        timings?: GPUCommandGraphTimingReport;
      })
  )[];
  transfers: GPUGraphTransfer[];
  submissionCount: number;
  commandGraphCompilationCount: number;
  cpuReadbackCount: number;
  uploadCount: number;
  elapsedMilliseconds: number;
};

/** @internal */
export function inspectExecutionPlan(program: GPUExpressionProgram): GPUGraphExecutionPlan {
  const operations = program.operations.map(operation => {
    const uses = program.contracts.get(operation)?.values ?? [];
    return {
      ...getGPUOperationTree(operation),
      reads: uses
        .filter(use => use.access !== 'write')
        .map(use => getGPUOperationValueName(use.value)),
      writes: uses
        .filter(use => use.access !== 'read')
        .map(use => getGPUOperationValueName(use.value))
    };
  });
  const stages: GPUGraphExecutionPlan['stages'] = program.requiresCPUExecution
    ? operations.map((operation, index) =>
        program.operations[index] instanceof GPUCPUOperation
          ? {location: 'cpu', operations: [operation.id], reason: 'CPU callback'}
          : {
              location: 'gpu',
              operations: [operation.id],
              reason: 'Mixed scheduler resolves each operation independently'
            }
      )
    : [
        {
          location: 'gpu',
          operations: operations.map(operation => operation.id),
          reason: 'GPU-resident inputs assumed'
        }
      ];
  const transfers: GPUGraphExecutionPlan['transfers'] = [];
  if (program.requiresCPUExecution) {
    const host = new Set(
      program.scalars.filter(value => value.role === 'input').map(value => value.id)
    );
    const device = new Set(
      program.vectors.filter(value => value.role === 'input').map(value => value.id)
    );
    const ensureLocation = (name: string, cpu: boolean, reason: string) => {
      const available = cpu ? host : device;
      if (available.has(name)) return;
      available.add(name);
      transfers.push({name, direction: cpu ? 'readback' : 'upload', reason});
    };
    operations.forEach((operation, index) => {
      const cpu = stages[index].location === 'cpu';
      for (const name of operation.reads) {
        const scalar = program.scalars.some(value => value.id === name);
        ensureLocation(
          name,
          cpu || scalar,
          cpu ? 'CPU callback' : scalar ? 'Stage scalar' : 'GPU input'
        );
      }
      for (const name of operation.writes) {
        (cpu ? device : host).delete(name);
        (cpu ? host : device).add(name);
      }
    });
    for (const name of program.outputs) {
      const cpu = program.outputLocations[name] === 'cpu';
      ensureLocation(name, cpu, cpu ? 'CPU output' : 'GPU output');
    }
  }
  return {
    transfers,
    operations,
    stages,
    values: [program.scalars, program.vectors, program.textures].flatMap((group, index) =>
      group.map(value => ({
        name: value.id,
        kind: ['scalar', 'vector', 'texture'][index],
        format: value.format,
        role: value.role
      }))
    ),
    outputs: program.outputs.map(name => ({name, location: program.outputLocations[name] ?? 'gpu'}))
  };
}
