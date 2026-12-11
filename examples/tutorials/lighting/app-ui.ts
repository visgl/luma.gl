// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Light} from '@luma.gl/shaders/modules';

/** Add a cool rim or a moving key while preserving the material and camera. */
export function getLights(preset: string, time: number): Light[] {
  const angle = preset === 'moving' ? time / 1000 : -0.8;
  const lights: Light[] = [
    {
      type: 'directional',
      direction: [-Math.sin(angle), -0.65, -Math.cos(angle)],
      color: [1, 0.85, 0.7],
      intensity: 3
    }
  ];
  if (preset !== 'key') {
    lights.push({
      type: 'directional',
      direction: [-1, -0.3, 0.55],
      color: [0.38, 0.72, 1],
      intensity: 5
    });
  }
  return lights;
}

/** Build a compact, keyboard-accessible toolbar local to one lesson. */
export function createLightingControls() {
  const element = document.createElement('form');
  element.style.cssText =
    'position:absolute;bottom:10px;left:50%;transform:translateX(-50%);width:max-content;max-width:95%;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;padding:8px;border-radius:8px;background:#121e32;color:white;font:13px system-ui;accent-color:#58d9e8;color-scheme:dark;';
  element.innerHTML = `
    <select aria-label="Lights" name="preset">
      <option value="key">Key only</option>
      <option value="rim" selected>Key + rim</option>
      <option value="moving">Moving key + rim</option>
    </select>
    <label>Roughness <input style="width:72px" name="roughness" type="range" min="0.05" max="1" step="0.01" value="0.26"></label>
    <label>Metallic <input style="width:72px" name="metallic" type="range" min="0" max="1" step="0.01" value="0.75"></label>
    <label><input name="reflections" type="checkbox" checked> Reflections</label>
    <button type="reset">Reset</button>`;
  const settings = {preset: '', roughness: 0, metallic: 0, reflections: false};
  element.oninput = () => updateSettings(element, settings);
  element.onreset = () => queueMicrotask(() => updateSettings(element, settings));
  updateSettings(element, settings);
  return {element, settings};
}

/** Read form values only when controls change. */
function updateSettings(
  element: HTMLFormElement,
  settings: {preset: string; roughness: number; metallic: number; reflections: boolean}
) {
  const data = new FormData(element);
  settings.preset = String(data.get('preset'));
  settings.roughness = Number(data.get('roughness'));
  settings.metallic = Number(data.get('metallic'));
  settings.reflections = data.has('reflections');
}
