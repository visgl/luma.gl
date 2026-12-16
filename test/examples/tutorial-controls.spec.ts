// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {userEvent} from 'vitest/browser';
import {createLightingControls} from '../../examples/tutorials/lighting/app-ui';

test('lighting settings follow input and native reset independently for each canvas', async () => {
  const {element, settings} = createLightingControls();
  document.body.append(element);
  try {
    const second = createLightingControls();
    const defaults = {preset: 'rim', roughness: 0.26, metallic: 0.75, reflections: true};
    expect(settings).toEqual(defaults);
    const roughness = element.querySelector<HTMLInputElement>('[name="roughness"]')!;
    roughness.value = '0.8';
    roughness.dispatchEvent(new Event('input', {bubbles: true}));
    expect(settings.roughness).toBe(0.8);
    element.querySelector<HTMLInputElement>('[name="reflections"]')!.click();
    expect(settings.reflections).toBe(false);
    expect(second.settings).toEqual(defaults);

    await userEvent.click(element.querySelector<HTMLButtonElement>('button[type="reset"]')!);
    await expect.poll(() => settings).toEqual(defaults);
    expect(roughness.value).toBe('0.26');
  } finally {
    element.remove();
  }
});

test('lighting controls wrap inside a narrow, positioned canvas host', () => {
  const host = document.createElement('div');
  host.style.cssText = 'position:relative;width:360px;height:400px';
  const {element} = createLightingControls();
  host.append(element);
  document.body.append(host);
  try {
    const bounds = element.getBoundingClientRect();
    const parent = host.getBoundingClientRect();
    expect(bounds.left).toBeGreaterThan(parent.left);
    expect(bounds.right).toBeLessThan(parent.right);
    expect(bounds.top).toBeGreaterThan(parent.top + parent.height / 2);
    expect(bounds.bottom).toBeLessThan(parent.bottom);
    expect(element.scrollWidth).toBe(element.clientWidth);
    expect(element.scrollHeight).toBe(element.clientHeight);
  } finally {
    host.remove();
  }
});
