// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {
  GPUGraphExecutionPlan,
  GPUGraphExecutionReport,
  GPUGraphInvocationPlan
} from '../gpu-execution-report';

/** Follow successful fusions to the commands and decisions that implement an authored operation. */
export function traceGPUGraphOperation(stage: GPUGraphInvocationPlan, operationId: string) {
  const fusion = stage.fusion ?? [];
  const successors = new Map(
    fusion.filter(pair => pair.fused).map(pair => [pair.producer, pair.consumer])
  );
  const path = new Set<string>();
  let target = operationId;
  while (!path.has(target)) {
    path.add(target);
    const next = successors.get(target);
    if (next === undefined) break;
    target = next;
  }
  const nodes = new Map(stage.lowering.nodes.map(node => [node.nodeId, node]));
  return {
    operationId,
    target,
    fusion: fusion.filter(pair => path.has(pair.producer) || path.has(pair.consumer)),
    commands: stage.memory.nodeOrder.flatMap(id => {
      const node = nodes.get(id);
      return node?.operationPath.includes(target) ? [node] : [];
    }),
    decisions: stage.lowering.decisions.filter(decision => decision.operationId === target)
  };
}

/** Format planned, bound or observed work without executing commands or printing shader sources. */
export function explainGPUGraph(
  source: GPUGraphExecutionPlan | GPUGraphInvocationPlan | GPUGraphExecutionReport
): string {
  if ('lowering' in source) return ['Bound GPU stage', ...describeStage(source)].join('\n');
  const observed = 'plan' in source;
  const lines: string[] = [];
  if (observed) {
    lines.push(
      `Observed · ${source.submissionCount} submissions · ${source.commandGraphCompilationCount} compilations`
    );
    for (const stage of source.stages) {
      if (stage.location === 'cpu')
        lines.push(`CPU ${stage.operation} · ${stage.elapsedMilliseconds} ms`);
      else lines.push('GPU', ...describeStage(stage));
    }
  } else {
    lines.push('Planned · assumes GPU vector inputs');
    for (const stage of source.stages)
      lines.push(
        `${stage.location.toUpperCase()} ${stage.operations.join(', ')} · ${stage.reason}`
      );
    lines.push(...describeFusion(source.fusion));
  }
  for (const transfer of source.transfers) {
    const size = 'bytes' in transfer ? ` · ${transfer.bytes} B` : '';
    lines.push(`${transfer.direction} ${transfer.name}${size} · ${transfer.reason}`);
  }
  return lines.join('\n');
}

/** Include both successful inlining and reasons for keeping expressions separate. */
function describeFusion(fusion: GPUGraphInvocationPlan['fusion'] = []) {
  return fusion.map(
    pair =>
      `  ${pair.fused ? 'Fused' : 'Separate'} ${pair.producer} → ${pair.consumer} · ${pair.reason}`
  );
}

/** List concrete commands in submission order, including commands without a semantic origin. */
function describeStage(stage: GPUGraphInvocationPlan) {
  const lines = describeFusion(stage.fusion);
  if (stage.cacheStatus)
    lines.push(`  Cache ${stage.cacheStatus} · ${stage.cacheReason ?? ''}`.trimEnd());
  const nodes = new Map(stage.lowering.nodes.map(node => [node.nodeId, node]));
  for (const id of stage.memory.nodeOrder) {
    const node = nodes.get(id);
    lines.push(
      node ? `  ${node.operationPath.join(' → ')} → ${node.nodeType} ${id}` : `  Command ${id}`
    );
  }
  for (const decision of stage.lowering.decisions)
    lines.push(`  ${decision.operationId} · ${decision.lowering} · ${decision.reason}`);
  lines.push(`  Physical transient capacity · ${stage.memory.physicalTransientResourceBytes} B`);
  return lines;
}
