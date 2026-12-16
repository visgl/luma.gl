// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {traceGPUGraphOperation, type GPUGraphExecutionReport} from '@luma.gl/graph/api';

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
    const trace = traceGPUGraphOperation(stage, selected);
    if (tab === 'Plan' || tab === 'Commands')
      for (const entry of stage.lowering.eliminated ?? [])
        row(
          entry.replacement === undefined ? 'Unused' : 'Shared',
          entry.replacement === undefined
            ? entry.operationId
            : entry.operationId + ' → ' + entry.replacement,
          trace.eliminated.includes(entry)
        );
    for (const pair of stage.fusion ?? []) {
      const active = trace.fusion.includes(pair);
      if (tab === 'Plan' || tab === 'Commands')
        row(
          pair.fused ? 'Fused' : 'Separate',
          pair.producer + ' → ' + pair.consumer + ' · ' + pair.reason,
          active
        );
    }
    if (tab === 'Commands') {
      if (stage.cacheReason) row('Cache', stage.cacheReason);
      row(label, stage.cacheStatus + '  ·  ' + stage.lowering.nodes.length + ' commands');
      for (const node of stage.lowering.nodes)
        row(
          node.nodeType,
          node.operationPath.join(' → ') + '  ·  ' + node.nodeId,
          trace.commands.includes(node)
        );
      for (const decision of stage.lowering.decisions)
        row(
          decision.operationId,
          decision.lowering + '  ·  ' + decision.reason,
          trace.decisions.includes(decision)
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
        if (
          trace.lifetimes?.includes(interval) ||
          interval.id === selected ||
          interval.id.startsWith(selected + '-chunk-')
        )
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
      for (const node of stage.encoding.nodes) {
        const timing = stage.timings?.nodes.find(item => item.id === node.id);
        row(
          node.id,
          'CPU ' +
            milliseconds(node.cpuEncodeTimeMilliseconds) +
            ' · GPU ' +
            (timing?.gpuTimeMilliseconds === undefined
              ? 'unavailable'
              : milliseconds(timing.gpuTimeMilliseconds)),
          trace.commands.some(command => command.nodeId === node.id)
        );
      }
      // The two clocks have distinct origins and may have different resolutions.
      for (const clock of ['CPU', 'GPU'] as const) {
        const intervals =
          clock === 'CPU'
            ? stage.encoding.nodes.map(node => ({
                id: node.id,
                start: node.cpuEncodeStartTimeMilliseconds,
                end: node.cpuEncodeEndTimeMilliseconds
              }))
            : (stage.timings?.nodes.map(node => ({
                id: node.id,
                start: node.gpuStartTimeMilliseconds,
                end: node.gpuEndTimeMilliseconds
              })) ?? []);
        const measured = intervals.flatMap(({id, start, end}) =>
          start !== undefined && end !== undefined && end >= start ? [{id, start, end}] : []
        );
        if (!measured.length) continue;
        const origin = measured.reduce((value, item) => Math.min(value, item.start), Infinity);
        const span = measured.reduce((value, item) => Math.max(value, item.end), origin) - origin;
        if (!span) continue;
        row(clock + ' timeline', milliseconds(span) + ' · relative to first measured command');
        const timeline = document.createElement('div');
        timeline.className = 'lifetimes';
        for (const item of measured) {
          const line = document.createElement('div');
          const title = document.createElement('span');
          title.textContent = item.id;
          const track = document.createElement('div');
          const bar = document.createElement('span');
          bar.className = clock === 'CPU' ? 'imported' : 'scratch';
          bar.style.marginLeft = (100 * (item.start - origin)) / span + '%';
          bar.style.width = (100 * (item.end - item.start)) / span + '%';
          track.append(bar);
          const offset = document.createElement('span');
          offset.textContent = '+' + milliseconds(item.start - origin);
          if (trace.commands.some(command => command.nodeId === item.id))
            line.className = 'selected';
          line.append(title, track, offset);
          timeline.append(line);
        }
        panel.append(timeline);
      }
    }
    if (tab === 'WGSL')
      for (const decision of stage.lowering.decisions) {
        if (trace.decisions.includes(decision) && decision.shaderSource)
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
