// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {VectorFieldPreset} from './vector-field-presets';

export type VectorFieldOverlayElements = {
  formula: HTMLElement | null;
  probe: HTMLElement | null;
};

export function getVectorFieldOverlayHtml(): string {
  return `
  <style>
    .field-quadrants { position:absolute; inset:0; pointer-events:none; display:grid; grid-template:1fr 1fr / 1fr 1fr; }
    .field-quadrants span { place-self:end center; margin:0 4px 10px; padding:5px 9px; border-radius:5px; background:rgb(1 9 19 / 80%); color:#d9f6ff; font:600 11px/1.3 system-ui,sans-serif; letter-spacing:.05em; text-align:center; }
  </style>
  <div class="field-quadrants">
    ${'<span data-field-panel-label></span>'.repeat(4)}
  </div>`;
}

export function makeVectorFieldControlsHtml(props: {
  defaultPresetIndex: number;
  graphNodeCount: number;
  presets: readonly VectorFieldPreset[];
  resolution: number;
}): string {
  return `
    <style>
      [data-vector-field-lab] { color:#d8edff; font:12px/1.45 system-ui,sans-serif; }
      [data-vector-field-lab] p { color:#9fb8cc; margin:0 0 12px; }
      [data-vector-field-lab] label { display:grid; gap:5px; margin:10px 0; }
      [data-vector-field-lab] select, [data-vector-field-lab] button { width:100%; color:#e7f7ff; background:#0d2132; border:1px solid #28506a; border-radius:6px; padding:7px; }
      [data-vector-field-lab] .toggle { display:flex; align-items:center; gap:8px; }
      [data-vector-field-lab] .toggle input { accent-color:#4ed6d1; }
      [data-vector-field-lab] .card { margin-top:10px; padding:9px; border:1px solid #1d4057; border-radius:7px; background:rgb(4 19 31 / 72%); color:#9ec8d9; }
      [data-vector-field-lab] .card strong { color:#68e0d2; }
    </style>
    <div data-vector-field-lab>
      <p>Orbit four synchronized ray-marched volumes. One sampled 3D field feeds four second-order WGSL operators.</p>
      <p data-field-formula></p>
      <label>Field preset<select data-field-preset>
        ${props.presets.map((preset, index) => `<option value="${preset.id}"${index === props.defaultPresetIndex ? ' selected' : ''}>${preset.name}</option>`).join('')}
      </select></label>
      <label class="toggle"><input type="checkbox" data-field-playing checked /> Animate field evolution</label>
      <button type="button" data-field-center>Reset orbit camera</button>
      <div data-field-probe class="card" style="display:grid;gap:3px;font-variant-numeric:tabular-nums"></div>
      <div class="card"><strong>${props.resolution}³ voxels · ${props.graphNodeCount} compute nodes</strong><br />Centered O(h²) interior · O(h²) one-sided edges · f32 storage · no volume readback</div>
      <div class="card">Drag to orbit every volume together. Use the wheel to fly closer or farther.</div>
    </div>`;
}

export function bindVectorFieldControls(
  root: HTMLElement,
  callbacks: {
    onCenter: () => void;
    onPlayingChange: (playing: boolean) => void;
    onPresetChange: (presetId: string) => void;
  }
): void {
  root
    .querySelector<HTMLSelectElement>('[data-field-preset]')
    ?.addEventListener('change', event => {
      callbacks.onPresetChange((event.currentTarget as HTMLSelectElement).value);
    });
  root
    .querySelector<HTMLInputElement>('[data-field-playing]')
    ?.addEventListener('change', event => {
      callbacks.onPlayingChange((event.currentTarget as HTMLInputElement).checked);
    });
  root
    .querySelector<HTMLButtonElement>('[data-field-center]')
    ?.addEventListener('click', callbacks.onCenter);
}

export function getVectorFieldOverlayElements(root: HTMLElement): VectorFieldOverlayElements {
  return {
    formula: root.querySelector<HTMLElement>('[data-field-formula]'),
    probe: root.querySelector<HTMLElement>('[data-field-probe]')
  };
}

export function updateVectorFieldPanelLabels(root: HTMLElement, preset: VectorFieldPreset): void {
  const labels =
    preset.kind === 'scalar'
      ? ['Scalar volume φ', 'Gradient volume ∇φ', 'Laplacian volume ∇²φ', 'Curvature topology']
      : ['Vector volume F', 'Divergence volume ∇·F', 'Curl / vorticity ∇×F', 'Flow topology'];
  root.querySelectorAll<HTMLElement>('[data-field-panel-label]').forEach((element, index) => {
    element.textContent = labels[index] ?? '';
  });
}

export function updateVectorFieldOverlay(
  elements: VectorFieldOverlayElements,
  preset: VectorFieldPreset,
  time: number
): void {
  if (elements.formula) elements.formula.textContent = preset.formula;
  if (!elements.probe) return;
  const value = preset.probe(0, 0, 0, time);
  const vector = preset.kind === 'scalar' ? value.gradient : value.vector;
  elements.probe.innerHTML =
    `<strong>center probe · p = (0, 0, 0)</strong>` +
    `<span>${preset.kind === 'scalar' ? 'φ' : 'F'} = ${preset.kind === 'scalar' ? formatValue(value.scalar) : formatVector(value.vector)}</span>` +
    `<span>${preset.kind === 'scalar' ? '∇φ' : 'velocity'} = ${formatVector(vector)}</span>` +
    `<span>∇·F ${formatValue(value.divergence)} · curl ${formatVector(value.curl)} · ∇²φ ${formatValue(value.laplacian)}</span>`;
}

function formatValue(value: number): string {
  return Math.abs(value) < 0.0005 ? '0.000' : value.toFixed(3);
}

function formatVector(vector: readonly [number, number, number]): string {
  return `(${formatValue(vector[0])}, ${formatValue(vector[1])}, ${formatValue(vector[2])})`;
}
