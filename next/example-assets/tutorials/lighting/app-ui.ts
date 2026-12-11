// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {createTutorialControls} from '../tutorial-controls';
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
  const settings = {preset: '', roughness: 0, metallic: 0, reflections: false};
  const element = createTutorialControls(
    'Lighting',
    `
    <select aria-label="Lights" name="preset">
      <option value="key">Key only</option>
      <option value="rim" selected>Key + rim</option>
      <option value="moving">Moving key + rim</option>
    </select>
    <label>Roughness <input name="roughness" type="range" min="0.05" max="1" step="0.01" value="0.26"></label>
    <label>Metallic <input name="metallic" type="range" min="0" max="1" step="0.01" value="0.75"></label>
    <label><input name="reflections" type="checkbox" checked> Reflections</label>
    <button type="reset">Reset</button>`,
    values => {
      settings.preset = String(values.get('preset'));
      settings.roughness = Number(values.get('roughness'));
      settings.metallic = Number(values.get('metallic'));
      settings.reflections = values.has('reflections');
    }
  );
  return {element, settings};
}
