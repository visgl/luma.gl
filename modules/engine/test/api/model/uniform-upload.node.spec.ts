// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {Buffer, assert} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {GPUVectorModel, ShaderInputs} from '../../../src/api/index';
import {MaterialFactory} from '@luma.gl/engine/materials';
import type {ShaderModule} from '@luma.gl/shaders';

const VERTEX_SHADER =
  '#version 300 es\nin vec3 positions;\nvoid main() {gl_Position = vec4(positions, 1.0);}';
const FRAGMENT_SHADER =
  '#version 300 es\nprecision highp float;\nout vec4 color;\nvoid main() {color = vec4(1.0);}';

const surface: ShaderModule<{value?: number; weights?: number[]}> = {
  name: 'surface',
  uniformTypes: {value: 'f32', weights: 'vec2<f32>'},
  defaultUniforms: {value: 1, weights: [0, 0]},
  getUniforms: props => props || {}
};

const tint: ShaderModule<{amount?: number}> = {
  name: 'tint',
  uniformTypes: {amount: 'f32'},
  defaultUniforms: {amount: 0.5},
  getUniforms: props => props || {}
};

/** Returns the floats in a module's uniform buffer. */
function readFloats(buffer: unknown, count: number): number[] {
  assert(buffer instanceof Buffer);
  return Array.from(new Float32Array(buffer.debugData, 0, count));
}

function makeModel() {
  const device = new NullDevice({});
  const shaderInputs = new ShaderInputs({surface, tint});
  const model = new GPUVectorModel(device, {vs: VERTEX_SHADER, fs: FRAGMENT_SHADER, shaderInputs});
  const setUniforms = vi.spyOn((model as any)._uniformStore, 'setUniforms');
  /** Names of the modules handed to the uniform store by the latest update. */
  const update = () => {
    model.updateShaderInputs();
    return Object.keys(setUniforms.mock.lastCall![0]);
  };
  return {device, shaderInputs, model, update};
}

it('ShaderInputs#getChangedUniformValues returns each module once per change', () => {
  const shaderInputs = new ShaderInputs({surface, tint});
  const seen: Record<string, number> = {};
  expect(Object.keys(shaderInputs.getChangedUniformValues(seen)).sort(), 'first call').toEqual([
    'surface',
    'tint'
  ]);
  expect(shaderInputs.getChangedUniformValues(seen), 'no change').toEqual({});

  shaderInputs.setProps({tint: {amount: 0.25}});
  expect(shaderInputs.getChangedUniformValues(seen), 'one module changed').toEqual({
    tint: shaderInputs.moduleUniforms.tint
  });
  expect(shaderInputs.getChangedUniformValues(seen), 'reported once').toEqual({});

  const otherSeen: Record<string, number> = {};
  expect(
    Object.keys(shaderInputs.getChangedUniformValues(otherSeen)).length,
    'each consumer keeps its own versions'
  ).toBe(2);
});

it('Model does not re-pack modules that did not change', () => {
  const {device, model, update} = makeModel();
  expect(update().sort(), 'first update packs every module').toEqual(['surface', 'tint']);
  expect(update(), 'second update packs nothing').toEqual([]);
  expect(update(), 'third update packs nothing').toEqual([]);
  model.destroy();
  device.destroy();
});

it('Model re-packs only the module whose props were set', () => {
  const {device, shaderInputs, model, update} = makeModel();
  update();

  shaderInputs.setProps({surface: {value: 3}});
  expect(update(), 'only surface changed').toEqual(['surface']);
  expect(readFloats(model.bindings['surfaceUniforms'], 1)).toEqual([3]);
  expect(readFloats(model.bindings['tintUniforms'], 1), 'tint keeps its value').toEqual([0.5]);

  shaderInputs.setProps({tint: {amount: 0.75}});
  expect(update(), 'only tint changed').toEqual(['tint']);
  expect(update(), 'nothing changed').toEqual([]);
  model.destroy();
  device.destroy();
});

it('Model uploads values changed in place in the object from getUniformValues()', () => {
  const {device, shaderInputs, model, update} = makeModel();
  update();

  const uniformValues = shaderInputs.getUniformValues() as Record<string, any>;
  uniformValues['surface'].value = 5;
  uniformValues['surface'].weights[1] = 9;
  expect(update(), 'getUniformValues() marks the modules for comparison').toContain('surface');
  expect(
    readFloats(model.bindings['surfaceUniforms'], 4),
    'in-place changes reach the GPU'
  ).toEqual([5, 0, 0, 9]);

  (shaderInputs.getUniformValues() as Record<string, any>)['surface'].weights[0] = 7;
  update();
  expect(readFloats(model.bindings['surfaceUniforms'], 4), 'a second in-place change').toEqual([
    5, 0, 7, 9
  ]);
  model.destroy();
  device.destroy();
});

it('Reading moduleUniforms does not mark modules as changed', () => {
  const {device, shaderInputs, model, update} = makeModel();
  update();
  expect(shaderInputs.moduleUniforms.surface?.value).toBe(1);
  expect(update()).toEqual([]);
  model.destroy();
  device.destroy();
});

it('Material re-packs only the modules that changed and keeps in-place changes', () => {
  const device = new NullDevice({});
  const factory = new MaterialFactory(device, {
    modules: [
      {...surface, bindingLayout: [{name: 'surface', group: 3}]},
      {...tint, bindingLayout: [{name: 'tint', group: 3}]}
    ] as ShaderModule[]
  });
  const material = factory.createMaterial();
  const setUniforms = vi.spyOn((material as any)._uniformStore, 'setUniforms');
  const update = () => {
    material.updateShaderInputs();
    return Object.keys(setUniforms.mock.lastCall![0]);
  };

  expect(update(), 'the constructor already packed every module').toEqual([]);
  expect(update(), 'no change').toEqual([]);

  material.setProps({tint: {amount: 0.1}});
  expect(update(), 'only tint changed').toEqual(['tint']);

  (material.shaderInputs.getUniformValues() as Record<string, any>)['surface'].value = 6;
  update();
  expect(readFloats(material.getBindings()['surfaceUniforms'], 1), 'in-place change').toEqual([6]);
  material.destroy();
  device.destroy();
});
