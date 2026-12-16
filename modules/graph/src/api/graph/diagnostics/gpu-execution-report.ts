// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  inspectGraph,
  type CompiledGPUGraph,
  type GPUGraphBindingsFor,
  type InputSchema,
  type StateSchema
} from '../compiled-gpu-graph';
import {executeGraph} from '../execution/execute-graph';
import type {GPUGraphOutputs} from '../compiler/gpu-texture-plan';
import type {GPUExpressionProgram, GPUGraphRunOptions} from '../compiler/gpu-expression-plan';
import {GPUUploadOperation} from '../operations/gpu-transfer-operation';
import {planGPUStages} from '../compiler/gpu-stage-plan';
import {GPUCPUOperation} from '../operations/gpu-cpu-operation';
import {getGPUOperationTree, type GPUGraphOperationTree} from '../gpu-operation';
import {getGPUOperationValueName} from '../gpu-operation-contract';
import type {GPUGraphLoweringReport} from '../compiler/gpu-graph-compiler';
import type {
  GPUCommandGraphStats,
  GPUCommandGraphEncodingStats,
  GPUCommandGraphTimingReport
} from '../commands/gpu-command-graph';

/** Decision for a pair of numeric expressions in a GPU region. */
export type GPUGraphFusionDecision = {
  /** Source operation ID. */
  producer: string;
  /** Downstream operation ID. */
  consumer: string;
  /** Whether the source is inlined into the consumer. */
  fused: boolean;
  /** Eligibility or blocking constraint. */
  reason: string;
};
/** Logical plan before invocation-dependent CPU inputs and shapes are known. */
export type GPUGraphExecutionPlan = {
  /** Private result elimination, sharing and scheduling decisions. */
  optimizations?: readonly string[];
  /** Local idle command cache. Excludes active leases, persistent executables and child stages. */
  cache?: {
    /** Maximum number of idle layouts. */
    capacity: number;
    /** Layouts available for immediate reuse. */
    idle: number;
    /** Physical scratch capacity retained by idle layouts. */
    transientBytes: number;
    /** Lookups that acquired an idle executable. */
    hits: number;
    /** Eligible lookups without an idle match, including layout changes. */
    misses: number;
    /** Invocations ineligible for reuse or run with caching disabled. */
    bypasses: number;
    /** Idle entries discarded to honor the cache limit. */
    capacityEvictions: number;
  };
  /** Pairwise compiler decisions for this stage. */
  fusion?: readonly GPUGraphFusionDecision[];
  /** Authored scopes, before inlining subgraphs. */
  hierarchy?: readonly GPUGraphOperationTree[];
  /** Scheduling operations with logical access names. */
  operations: (GPUGraphOperationTree & {reads: string[]; writes: string[]})[];
  /** Declared input, state and result formats. */
  values: {
    name: string;
    kind: string;
    format: string;
    role?: string;
    length?: number;
    chunkLengths?: readonly number[];
  }[];
  /** Ordered regions and the reasons for their placement. */
  stages: {location: 'cpu' | 'gpu'; operations: string[]; reason: string}[];
  /** Required residency changes assuming GPU vector inputs and host scalar inputs. */
  transfers: Omit<GPUGraphTransfer, 'bytes'>[];
  /** Requested result names and residency. */
  outputs: {name: string; location: 'cpu' | 'gpu'}[];
};

/** Resolved commands and allocation statistics for one prepared GPU stage. */
export type GPUGraphInvocationPlan = {
  /** Hit reuses an idle specialization. Bypass means an unsupported layout or operation. */
  cacheStatus?: 'hit' | 'miss' | 'layout-change' | 'bypass';
  /** Why this executable was reused, rebuilt or bypassed. */
  cacheReason?: string;
  /** Actual stage fusion decisions, including mixed graph regions. */
  fusion?: readonly GPUGraphFusionDecision[];
  /** Logical origins and backend choices. */
  lowering: GPUGraphLoweringReport;
  /** Logical and physical transient allocation estimates. */
  memory: GPUCommandGraphStats;
};

/** One scheduler transfer. Bytes exclude alignment padding beyond the requested range. */
export type GPUGraphTransfer = {
  /** Logical value crossing a residency boundary. */
  name: string;
  /** Host to device or device to host. */
  direction: 'upload' | 'readback';
  /** Total requested byte ranges over the chunks. */
  bytes: number;
  /** Consumer or explicit transfer that required the copy. */
  reason: string;
};

/** Observed invocation. Cache hits submit without command graph compilation. */
export type GPUGraphExecutionReport = {
  /** Static schedule assuming device-resident vector inputs. */
  plan: GPUGraphExecutionPlan;
  /** Actual callbacks and GPU submissions in execution order. */
  stages: (
    | {location: 'cpu'; operation: string; elapsedMilliseconds: number}
    | (GPUGraphInvocationPlan & {
        location: 'gpu';
        /** CPU time spent binding and preparing this stage. */
        preparationMilliseconds: number;
        /** Per-node CPU encoding measurements. */
        encoding: GPUCommandGraphEncodingStats;
        /** Optional timestamp results, absent when the device cannot return them. */
        timings?: GPUCommandGraphTimingReport;
      })
  )[];
  /** Observed data movement, excluding user-managed reads. */
  transfers: GPUGraphTransfer[];
  /** Submitted command graphs, including scheduler uploads. */
  submissionCount: number;
  /** Fresh command graph compilations, excluding reused executables. */
  commandGraphCompilationCount: number;
  /** Logical vector readbacks. Multiple chunks count once. */
  cpuReadbackCount: number;
  /** Explicit and scheduler-created vector uploads. */
  uploadCount: number;
  /** Wall time through return, including any requested timestamp reads. */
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
  const regions = program.requiresCPUExecution ? planGPUStages(program) : [];
  const stages: GPUGraphExecutionPlan['stages'] = program.requiresCPUExecution
    ? regions.map(stage =>
        stage instanceof GPUCPUOperation
          ? {location: 'cpu', operations: [stage.id], reason: 'CPU callback'}
          : {
              location: 'gpu',
              operations: stage.operations.map(operation => getGPUOperationTree(operation).id),
              reason: 'Contiguous GPU operations between host boundaries'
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
  if (!program.requiresCPUExecution) collectUploads(program.operations, transfers);
  if (program.requiresCPUExecution) {
    const host = new Set(
      program.scalars.filter(value => value.role === 'input').map(value => value.id)
    );
    const device = new Set(
      program.vectors.filter(value => value.role !== 'value').map(value => value.id)
    );
    regions.forEach(stage => {
      const cpu = stage instanceof GPUCPUOperation;
      for (const name of cpu ? Object.values(stage.inputs) : stage.inputs) {
        const scalar = program.scalars.some(value => value.id === name);
        ensureLocation(
          transfers,
          host,
          device,
          name,
          cpu || scalar,
          cpu ? 'CPU callback' : scalar ? 'Stage scalar' : 'GPU input'
        );
      }
      if (!cpu) collectUploads(stage.operations, transfers);
      for (const name of cpu ? Object.keys(stage.outputs) : stage.outputs) {
        (cpu ? device : host).delete(name);
        (cpu ? host : device).add(name);
      }
    });
    for (const name of program.outputs) {
      const cpu = program.outputLocations[name] === 'cpu';
      ensureLocation(transfers, host, device, name, cpu, cpu ? 'CPU output' : 'GPU output');
    }
  }
  return {
    hierarchy: program.hierarchy,
    transfers,
    operations,
    stages,
    values: [program.scalars, program.vectors, program.textures].flatMap((group, index) =>
      group.map(value => ({
        name: value.id,
        kind: ['scalar', 'vector', 'texture'][index],
        format: value.format,
        role: value.role,
        ...('length' in value && value.length !== undefined ? {length: value.length} : {}),
        ...('chunkLengths' in value && value.chunkLengths
          ? {chunkLengths: [...value.chunkLengths]}
          : {})
      }))
    ),
    outputs: program.outputs.map(name => ({name, location: program.outputLocations[name] ?? 'gpu'}))
  };
}

/** Record an actual data dependency only once per resident copy. */
function ensureLocation(
  transfers: GPUGraphExecutionPlan['transfers'],
  host: Set<string>,
  device: Set<string>,
  name: string,
  cpu: boolean,
  reason: string
): void {
  const available = cpu ? host : device;
  if (available.has(name)) return;
  available.add(name);
  transfers.push({name, direction: cpu ? 'readback' : 'upload', reason});
}

/** Explicit upload operations are visible even in a single GPU region. */
function collectUploads(
  operations: GPUExpressionProgram['operations'],
  transfers: GPUGraphExecutionPlan['transfers']
): void {
  for (const operation of operations)
    if (operation instanceof GPUUploadOperation)
      transfers.push({name: operation.output, direction: 'upload', reason: 'Vector upload'});
}

/** Inspect logical operations, cache usage and scheduling without binding resources. */
export function inspectCompiledGPUGraph<
  Outputs extends GPUGraphOutputs,
  Inputs extends InputSchema,
  State extends StateSchema
>(graph: CompiledGPUGraph<Outputs, Inputs, State>): GPUGraphExecutionPlan {
  return graph[inspectGraph](inspectExecutionPlan);
}

/** Run once with transfer and submission diagnostics. GPU timing can introduce synchronization. */
export async function runGPUGraphWithReport<
  Outputs extends GPUGraphOutputs,
  Inputs extends InputSchema,
  State extends StateSchema
>(
  graph: CompiledGPUGraph<Outputs, Inputs, State>,
  supplied: GPUGraphBindingsFor<NoInfer<Outputs>, NoInfer<Inputs>, NoInfer<State>>,
  options: GPUGraphRunOptions<NoInfer<Outputs>> & {gpuTiming?: boolean} = {}
): Promise<{outputs: Outputs; report: GPUGraphExecutionReport}> {
  const start = performance.now();
  const report: GPUGraphExecutionReport = {
    plan: inspectCompiledGPUGraph(graph),
    stages: [],
    transfers: [],
    submissionCount: 0,
    commandGraphCompilationCount: 0,
    cpuReadbackCount: 0,
    uploadCount: 0,
    elapsedMilliseconds: 0
  };
  const {gpuTiming, ...runOptions} = options;
  const outputs = await graph[executeGraph](supplied, runOptions, report, gpuTiming);
  report.elapsedMilliseconds = performance.now() - start;
  report.cpuReadbackCount = report.transfers.filter(
    transfer => transfer.direction === 'readback'
  ).length;
  report.uploadCount = report.transfers.length - report.cpuReadbackCount;
  return {outputs, report};
}
