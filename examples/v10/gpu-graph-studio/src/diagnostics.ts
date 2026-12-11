// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {GPUGraphExecutionReport} from '@luma.gl/graph/api';

/** Display invocation results without interpreting generated text as HTML. */
export function inspectPanel(
  panel: HTMLElement,
  tab: string,
  report: GPUGraphExecutionReport,
  selected: string,
  history: number[]
) {
  panel.replaceChildren();
  function row(label: string, detail: string, active = false) {
    const line = document.createElement('div');
    line.className = active ? 'record selected' : 'record';
    const title = document.createElement('strong');
    title.textContent = label;
    const text = document.createElement('span');
    text.textContent = detail;
    line.append(title, text);
    panel.append(line);
  }
  const milliseconds = (value: number) => value.toFixed(3) + ' ms';
  const bytes = (value: number) => value.toLocaleString() + ' B';
  if (tab === 'Plan') {
    report.plan.stages.forEach((stage, index) =>
      row(
        stage.location.toUpperCase() + ' 0' + (index + 1),
        stage.operations.join(' → ') + '   ·   ' + stage.reason,
        stage.operations.includes(selected)
      )
    );
    for (const operation of report.plan.operations)
      row(
        operation.id,
        operation.reads.join(', ') + '  →  ' + operation.writes.join(', '),
        operation.id === selected
      );
    for (const transfer of report.transfers)
      row(
        transfer.direction,
        transfer.name + '  ·  ' + bytes(transfer.bytes) + '  ·  ' + transfer.reason
      );
    if (!report.transfers.length) row('Transfers', 'No vector uploads or readbacks');
  }
  if (tab === 'Timing') {
    row(
      'Last run',
      milliseconds(report.elapsedMilliseconds) +
        ' wall time  ·  ' +
        history.length +
        ' runs  ·  first ' +
        milliseconds(history[0])
    );
    row(
      'Average',
      milliseconds(history.reduce((total, value) => total + value, 0) / history.length) +
        ' per invocation, excluding preview'
    );
  }
  if (tab === 'Values')
    for (const value of report.plan.values)
      row(
        value.name,
        [value.role, value.kind, value.format].filter(Boolean).join('  ·  '),
        value.name === selected
      );
  const shaders = new Set<string>();
  report.stages.forEach((stage, index) => {
    if (stage.location === 'cpu') {
      if (tab === 'Commands' || tab === 'Timing')
        row(
          'CPU · ' + stage.operation,
          milliseconds(stage.elapsedMilliseconds),
          selected === stage.operation
        );
      return;
    }
    const label = 'GPU ' + (index + 1);
    if (tab === 'Commands') {
      row(label, stage.cacheStatus + '  ·  ' + stage.lowering.nodes.length + ' commands');
      for (const node of stage.lowering.nodes)
        row(
          node.nodeType,
          node.operationPath.join(' → ') + '  ·  ' + node.nodeId,
          node.operationPath.includes(selected)
        );
      for (const decision of stage.lowering.decisions)
        row(
          decision.operationId,
          decision.lowering + '  ·  ' + decision.reason,
          decision.operationId === selected
        );
    }
    if (tab === 'Memory') {
      const memory = stage.memory;
      row(label + ' · logical', bytes(memory.logicalResourceBytes) + ' total');
      row(
        'Transient',
        bytes(memory.logicalTransientBytes) +
          ' logical  ·  ' +
          bytes(memory.physicalTransientResourceBytes) +
          ' physical  ·  ' +
          bytes(memory.reusedTransientBytes) +
          ' reused'
      );
      const meter = document.createElement('meter');
      meter.max = Math.max(1, memory.logicalTransientBytes);
      meter.value = memory.physicalTransientResourceBytes;
      meter.setAttribute('aria-label', 'Physical fraction of logical transient bytes');
      panel.append(meter);
    }
    if (tab === 'Timing') {
      row(
        label,
        milliseconds(stage.preparationMilliseconds) +
          ' preparation  ·  ' +
          milliseconds(stage.encoding.cpuEncodeTimeMilliseconds) +
          ' encoding'
      );
      row(
        'GPU timestamps',
        stage.timings?.gpuTimeMilliseconds === undefined
          ? 'Off or unavailable'
          : milliseconds(stage.timings.gpuTimeMilliseconds)
      );
    }
    if (tab === 'WGSL')
      for (const decision of stage.lowering.decisions) {
        if (decision.operationId === selected && decision.shaderSource)
          shaders.add(decision.shaderSource);
      }
  });
  if (tab === 'WGSL') {
    if (!shaders.size) row(selected, 'No shader recorded for this operation');
    for (const shader of shaders) {
      const source = document.createElement('pre');
      source.textContent = shader;
      panel.append(source);
    }
  }
}
