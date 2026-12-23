// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {
  clouds,
  globeClouds,
  valueNoise,
  getShaderModuleDependencies,
  getShaderModuleUniforms,
  getShaderModuleUniformLayoutValidationResult
} from '@luma.gl/shaders';

test('globe clouds preserve shared cloud uniforms and a single noise dependency', () => {
  expect(getShaderModuleUniformLayoutValidationResult(globeClouds, 'fragment')?.matches).toBe(true);
  expect(getShaderModuleUniformLayoutValidationResult(globeClouds, 'wgsl')?.matches).toBe(true);
  expect(globeClouds.defaultUniforms.planetRadius).toBe(6370972);
  const dependencies = getShaderModuleDependencies([globeClouds, clouds]);
  expect(dependencies.filter(module => module === valueNoise)).toHaveLength(1);
  expect(dependencies.filter(module => module === clouds)).toHaveLength(1);
  expect(dependencies.indexOf(clouds)).toBeLessThan(dependencies.indexOf(globeClouds));
});

test('globe clouds night strength defaults to full darkening and merges incrementally', () => {
  expect(globeClouds.defaultUniforms.night).toBe(1);
  expect(globeClouds.uniformTypes.night).toBe('f32');
  const faded = getShaderModuleUniforms(globeClouds, {night: 0});
  expect(faded).toEqual({planetRadius: 6370972, night: 0});
  const updated = globeClouds.getUniforms(
    {planetRadius: 1000},
    globeClouds.getUniforms({night: 0.25})
  );
  expect(updated).toEqual({planetRadius: 1000, night: 0.25});
});
