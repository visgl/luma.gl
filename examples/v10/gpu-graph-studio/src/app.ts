// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {luma, type Device} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import type {GPUGraphExecutionReport} from '@luma.gl/graph/api';
import {StudioProgram, scenarios, type Scenario} from './program';
import {renderField} from './renderer';
import {inspectPanel} from './diagnostics';
import './style.css';

/** Mount the same workbench in the standalone example and documentation. */
export function mountStudio(root: HTMLElement) {
  const frame = document.createElement('section');
  frame.className = 'graph-studio';
  frame.innerHTML = `
 <div class="toolbar"><b><i>◈</i> GPU Graph Studio</b><select aria-label="Workload" data-scenario></select>
 <button data-capture>Capture</button><button data-replay>Replay</button><button data-reset>Reset</button><button data-step>Step</button><button data-many>Run ×10</button><button class="primary" data-run>▶ Run</button></div>
 <div role="status">Connecting to WebGPU…</div>
 <fieldset disabled>
 <div class="work">
 <section class="editor"><div class="caption">01 &nbsp; / &nbsp; GRAPH SOURCE</div>
 <div data-source></div>
 <div class="parameters">
 <label>Gain <input data-gain type="number" step="0.1" min="0" max="2" value="1"></label>
 <label>Phase <input data-phase type="number" step="0.2" value="0"></label>
 <label>Grid <select data-side><option>64</option><option selected>128</option><option>256</option><option>512</option></select></label>
 <label>Chunks <select data-chunks><option>1</option><option>2</option><option>4</option></select></label>
 </div>
 <div class="options"><label><input type="checkbox" data-pin> Keep intermediates</label>
 <label><input type="checkbox" data-cpu> CPU result</label>
 <label><input type="checkbox" data-fuse> Fuse expressions</label>
 <label><input type="checkbox" data-profile> GPU timestamps</label></div>
 </section>
 <section class="display"><div class="caption">02 &nbsp; / &nbsp; PREVIEW <span data-label></span></div>
 <canvas width="1100" height="660" aria-label="Computed field"></canvas>
 <div data-path></div></section>
 </div>
 <div data-stats></div>
 <div data-tabs></div>
 <div data-panel></div>
 <div data-sample hidden><button>Read 16 values</button><output></output></div>
 </fieldset>`;
  root.replaceChildren(frame);
  function find<ElementType extends HTMLElement = HTMLElement>(selector: string) {
    return frame.querySelector<ElementType>(selector)!;
  }
  const input = (name: string) => find<HTMLInputElement>('[data-' + name + ']');
  const button = (name: string) => find<HTMLButtonElement>('[data-' + name + ']');
  const scenario = find<HTMLSelectElement>('[data-scenario]');
  const status = find('[role=status]');
  const editor = find('[data-source]');
  const path = find('[data-path]');
  const tabs = find('[data-tabs]');
  const sample = find('[data-sample]');
  const canvas = find<HTMLCanvasElement>('canvas');
  const controls = find<HTMLFieldSetElement>('fieldset');
  let device: Device | undefined;
  let program: StudioProgram | undefined;
  let report: GPUGraphExecutionReport | undefined;
  let selected = 'result';
  let tab = 'Plan';
  let busy = false;
  const lifetime = new AbortController();
  let disposed = false;
  let history: number[] = [];
  let snapshot: string | undefined;
  for (const [key, [title]] of Object.entries(scenarios)) scenario.add(new Option(title, key));
  function workload(): Scenario {
    return scenario.value as Scenario;
  }
  function configure() {
    const key = workload();
    const texture = key === 'texture';
    const stateful = key === 'solver' || key === 'particles';
    editor.replaceChildren();
    selected = texture ? 'tint' : 'result';
    button('step').hidden = texture;
    input('gain').value = '1';
    input('phase').value = '0';
    input('chunks').value = '1';
    input('side').value = '128';
    input('fuse').disabled = texture || stateful;
    input('fuse').checked =
      input('cpu').checked =
      input('pin').checked =
      input('profile').checked =
        false;
    input('cpu').disabled = texture || stateful;
    input('pin').disabled = input('chunks').disabled = input('phase').disabled = texture;
    function note(message: string) {
      const text = document.createElement('small');
      text.textContent = message;
      editor.append(text);
    }
    if (texture)
      note('tint · fullscreen draw\nimage → mix RGB with inverted BGR using gain → result');
    else {
      note('float32   /   radius, axis, phase, gain');
      scenarios[key].slice(1).forEach((formula, index) => {
        if (index === 1 && stateful)
          note('↻ ' + (key === 'solver' ? 6 : 1) + ' iterations · store field → previous');
        if (index === 1 && key === 'mixed') note('CPU · quantize wave → quantized');
        const label = document.createElement('label');
        label.textContent = ['wave', 'field', 'result'][index] + ' =';
        const field = document.createElement('input');
        field.spellcheck = false;
        field.value = formula;
        field.maxLength = 256;
        label.append(field);
        editor.append(label);
      });
    }
  }
  function inspect() {
    if (!report || !program) return;
    for (const element of tabs.querySelectorAll('button'))
      element.setAttribute('aria-pressed', String(element.textContent === tab));
    inspectPanel(find('[data-panel]'), tab, report, selected, history);
    sample.hidden = tab !== 'Values';
    find('output').textContent = '';
  }
  function preview() {
    if (!report || !program || !device) return;
    const name = selected === 'tint' ? 'result' : selected;
    const current = program.view(name);
    const value = current ?? program.view('result');
    if (!value) throw new Error('No preview output');
    const settings = program.settings;
    renderField(device, value, settings.side, settings.scenario === 'instances');
    find('[data-label]').textContent =
      (current ? name : 'result · ' + name + ' unavailable') +
      ' / ' +
      (settings.side ** 2).toLocaleString() +
      (settings.scenario === 'texture' ? ' pixels' : ' rows');
    for (const element of path.querySelectorAll('button'))
      element.setAttribute('aria-pressed', String(element.textContent === selected));
    find<HTMLButtonElement>('[data-sample] button').disabled = !current;
    inspect();
  }
  function show() {
    if (!report || !program) return;
    path.replaceChildren();
    const names = report.plan.operations.flatMap(
      operation => operation.children?.map(child => child.id) ?? [operation.id]
    );
    for (const name of names) {
      if (path.childElementCount) path.append(' → ');
      const node = document.createElement('button');
      node.textContent = name;
      node.onclick = () => {
        selected = name;
        preview();
      };
      path.append(node);
    }
    const stats = find('[data-stats]');
    stats.replaceChildren();
    const cache = report.stages
      .flatMap(stage => (stage.location === 'gpu' ? [stage.cacheStatus] : []))
      .join(' / ');
    for (const [label, value] of Object.entries({
      'Wall time': report.elapsedMilliseconds.toFixed(2) + ' ms',
      Submissions: report.submissionCount,
      Compilations: report.commandGraphCompilationCount,
      Readbacks: report.cpuReadbackCount,
      Uploads: report.uploadCount,
      Cache: cache
    })) {
      const block = document.createElement('div');
      block.textContent = label;
      const number = document.createElement('strong');
      number.textContent = String(value);
      block.append(number);
      stats.append(block);
    }
    preview();
    status.textContent =
      '●  WebGPU   /   ' +
      history.length +
      ' run' +
      (history.length === 1 ? '' : 's') +
      '   ·   Last execution shown' +
      (program.settings.cpu
        ? '   ·   Preview adds one upload outside graph counts'
        : '   ·   Select a node to inspect');
  }
  function release() {
    program?.destroy();
    program = undefined;
    device?.destroy();
    device = undefined;
  }
  async function perform(action: () => Promise<void>) {
    if (busy || disposed) return;
    busy = true;
    controls.disabled = true;
    for (const control of frame.querySelectorAll<HTMLButtonElement>(
      '.toolbar button,.toolbar select'
    ))
      control.disabled = true;
    status.classList.remove('error');
    try {
      await action();
    } catch (error) {
      status.classList.add('error');
      status.textContent = String(error);
    } finally {
      busy = false;
      if (disposed) release();
      else if (device) {
        controls.disabled = false;
        for (const control of frame.querySelectorAll<HTMLButtonElement>(
          '.toolbar button,.toolbar select'
        ))
          control.disabled = false;
      }
    }
  }
  async function execute(count = 1, reset = false) {
    if (!device) return;
    const settings = {
      scenario: workload(),
      side: Number(input('side').value),
      chunks: Number(input('chunks').value),
      cpu: input('cpu').checked,
      pin: input('pin').checked,
      fuseExpressions: input('fuse').checked,
      formulas: Array.from(editor.querySelectorAll('input'), field => field.value)
    };
    const gain = input('gain').valueAsNumber;
    const phase = input('phase').valueAsNumber;
    if (!Number.isFinite(gain) || !Number.isFinite(phase))
      throw new Error('Enter numeric gain and phase.');
    if (reset || !program || JSON.stringify(settings) !== JSON.stringify(program.settings)) {
      const next = new StudioProgram(device, settings);
      // Keep the last working result available if an edited formula fails at execution time.
      let first: GPUGraphExecutionReport;
      try {
        first = await next.run(gain, phase, input('profile').checked);
      } catch (error) {
        next.destroy();
        throw error;
      }
      program?.destroy();
      program = next;
      report = first;
      history = [first.elapsedMilliseconds];
      count--;
    }
    for (let index = 0; index < count && !disposed; index++) {
      report = await program.run(gain, phase, input('profile').checked);
      history.push(report.elapsedMilliseconds);
    }
    if (!disposed) show();
  }
  for (const title of ['Plan', 'Commands', 'Values', 'Memory', 'Timing', 'WGSL']) {
    const item = document.createElement('button');
    item.textContent = title;
    item.onclick = () => {
      tab = title;
      inspect();
    };
    tabs.append(item);
  }
  find('fieldset').oninput = () => {
    status.textContent = 'Edited · Run to apply changes';
  };
  find('fieldset').onkeydown = event => {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement)
      void perform(() => execute());
  };
  find('button[data-reset]').onclick = scenario.onchange = () =>
    perform(async () => {
      configure();
      await execute(1, true);
    });
  button('capture').onclick = () =>
    perform(async () => {
      if (!program) return;
      snapshot = program.capture();
      status.textContent =
        'Captured ' +
        history.length +
        ' completed runs in this tab. Replay starts from the initial inputs.';
    });
  button('replay').onclick = () =>
    perform(async () => {
      if (!device || !snapshot) {
        status.textContent = 'Capture a run first.';
        return;
      }
      const replay = await StudioProgram.replay(device, snapshot, lifetime.signal);
      program?.destroy();
      program = replay.program;
      if (disposed) return;
      const settings = program.settings;
      scenario.value = settings.scenario;
      configure();
      input('side').value = String(settings.side);
      input('chunks').value = String(settings.chunks);
      input('cpu').checked = settings.cpu;
      input('pin').checked = settings.pin;
      input('fuse').checked = Boolean(settings.fuseExpressions);
      editor.querySelectorAll('input').forEach((field, index) => {
        field.value = settings.formulas[index];
      });
      input('gain').value = String(replay.last.gain);
      input('phase').value = String(replay.last.phase);
      input('profile').checked = replay.last.profile;
      history = replay.history;
      report = replay.report;
      show();
    });
  button('run').onclick = () => perform(() => execute());
  button('many').onclick = () => perform(() => execute(10));
  button('step').onclick = () =>
    perform(() => {
      input('phase').value = (Number(input('phase').value) + 0.2).toFixed(2);
      return execute();
    });
  find('[data-sample] button').onclick = () =>
    perform(async () => {
      if (!program) return;
      const values = await program.sample(selected === 'tint' ? 'result' : selected);
      const output = find('output');
      output.textContent =
        (selected === 'tint' ? '4 RGBA pixels' : 'First 16 rows') +
        ' · outside graph counts\n' +
        values.map(value => value.toFixed(3)).join('  ');
      if (selected !== 'tint' && values.every(Number.isFinite)) {
        const minimum = Math.min(...values);
        const maximum = Math.max(...values);
        const bins = Array<number>(8).fill(0);
        for (const value of values)
          bins[Math.min(7, Math.floor((8 * (value - minimum)) / (maximum - minimum || 1)))]++;
        const histogram = document.createElement('div');
        histogram.className = 'distribution';
        histogram.setAttribute('aria-label', 'Sample histogram');
        bins.forEach((frequency, index) => {
          const bar = document.createElement('span');
          bar.style.height = (100 * frequency) / Math.max(...bins) + '%';
          bar.title = 'Bin ' + (index + 1) + ' · ' + frequency + ' rows';
          histogram.append(bar);
        });
        output.append(
          histogram,
          minimum.toFixed(3) + ' → ' + maximum.toFixed(3) + ' · sample distribution'
        );
      }
    });
  configure();
  void perform(async () => {
    if (!navigator.gpu)
      throw new Error(
        'WebGPU is required. Open this example in a WebGPU browser on localhost or HTTPS.'
      );
    device = await luma.createDevice({
      adapters: [webgpuAdapter],
      type: 'webgpu',
      optionalFeatures: ['timestamp-query'],
      createCanvasContext: {
        canvas,
        width: 1100,
        height: 660,
        autoResize: false,
        useDevicePixels: false
      }
    });
    if (!device.features.has('timestamp-query')) {
      input('profile').disabled = true;
      input('profile').closest('label')?.append(' (unavailable)');
    }
    if (!disposed) await execute();
  });
  return () => {
    disposed = true;
    lifetime.abort();
    frame.remove();
    if (!busy) release();
  };
}
