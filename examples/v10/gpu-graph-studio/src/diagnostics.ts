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
    let physicalOperation = selected;
    for (const pair of stage.fusion ?? []) {
      const active = physicalOperation === pair.producer || physicalOperation === pair.consumer;
      if (tab === 'Plan' || tab === 'Commands')
        row(
          pair.fused ? 'Fused' : 'Separate',
          pair.producer + ' → ' + pair.consumer + ' · ' + pair.reason,
          active
        );
      if (pair.fused && physicalOperation === pair.producer) physicalOperation = pair.consumer;
    }
    if (tab === 'Commands') {
      if (stage.cacheReason) row('Cache', stage.cacheReason);
      row(label, stage.cacheStatus + '  ·  ' + stage.lowering.nodes.length + ' commands');
      for (const node of stage.lowering.nodes)
        row(
          node.nodeType,
          node.operationPath.join(' → ') + '  ·  ' + node.nodeId,
          node.operationPath.includes(physicalOperation)
        );
      for (const decision of stage.lowering.decisions)
        row(
          decision.operationId,
          decision.lowering + '  ·  ' + decision.reason,
          decision.operationId === physicalOperation
        );
    }
    if (tab === 'Memory') {
      const memory = stage.memory;
      row(label + ' · logical', bytes(memory.logicalResourceBytes) + ' total');
      const logical = memory.logicalTransientBytes + memory.logicalTransientTextureBytes;
      row(
        'Transient',
        bytes(logical) +
          ' logical · ' +
          bytes(memory.physicalTransientResourceBytes) +
          ' physical · ' +
          bytes(memory.reusedTransientBytes + memory.reusedTransientTextureBytes) +
          ' reused'
      );
      if (memory.peakLiveTransientBytes !== undefined)
        row(
          'Peak live',
          bytes(memory.peakLiveTransientBytes) +
            ' transient · ' +
            memory.nodeOrder.length +
            ' commands'
        );
      const timeline = document.createElement('div');
      timeline.className = 'lifetimes';
      const count = memory.nodeOrder.length;
      for (const interval of memory.resourceLifetimes ?? []) {
        const line = document.createElement('div');
        const title = document.createElement('span');
        title.textContent = interval.id + ' · ' + bytes(interval.byteLength);
        const track = document.createElement('div');
        const range = document.createElement('span');
        range.style.marginLeft = (100 * interval.firstUse) / count + '%';
        range.style.width = (100 * (interval.lastUse - interval.firstUse + 1)) / count + '%';
        range.className = interval.allocation ? 'scratch' : 'imported';
        track.append(range);
        const summary = document.createElement('span');
        summary.textContent =
          (interval.allocation ?? 'import') +
          ' · ' +
          (interval.firstUse + 1) +
          '–' +
          (interval.lastUse + 1);
        line.title =
          memory.nodeOrder[interval.firstUse] + ' → ' + memory.nodeOrder[interval.lastUse];
        if (interval.id === selected || interval.id.startsWith(selected + '-chunk-'))
          line.className = 'selected';
        line.append(title, track, summary);
        timeline.append(line);
      }
      panel.append(timeline);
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
        if (decision.operationId === physicalOperation && decision.shaderSource)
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
