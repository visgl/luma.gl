// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {
  GLSLShaderAssembler,
  WGSLShaderAssembler,
  getShaderModuleUniforms,
  initializeShaderModule,
  preprocess,
  type PlatformInfo
} from '@luma.gl/shaders';
import {debugText} from '@luma.gl/shaders/modules';
import {DEBUG_TEXT_FONT} from '../../../src/modules/debug/debug-text/debug-text';

const WGSL_PLATFORM: PlatformInfo = {
  type: 'webgpu',
  gpu: 'test',
  shaderLanguage: 'wgsl',
  shaderLanguageVersion: 100,
  features: new Set()
};
const GLSL_PLATFORM: PlatformInfo = {
  type: 'webgl',
  gpu: 'test',
  shaderLanguage: 'glsl',
  shaderLanguageVersion: 300,
  features: new Set()
};

const WGSL_SOURCE = /* wgsl */ `\
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  return vec4<f32>(0.0, 0.0, 0.0, 1.0);
}
@fragment fn fragmentMain(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  var color = vec4<f32>(0.0, 0.0, 0.0, 1.0);
#ifdef SHADER_DEBUG
  var pen = debugText_begin(position.xy, vec2<f32>(4.0, 4.0), 1.0);
  debugText_float(&pen, position.x, 2u);
  color = debugText_apply(color, pen);
#endif
  return color;
}
`;
const GLSL_VERTEX_SHADER = /* glsl */ `\
#version 300 es
void main() {
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
}
`;
const GLSL_FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;
out vec4 fragmentColor;
void main() {
  vec4 color = vec4(0.0, 0.0, 0.0, 1.0);
#ifdef SHADER_DEBUG
  DebugTextPen pen = debugText_begin(gl_FragCoord.xy, vec2(4.0, 60.0), 1.0);
  debugText_float(pen, gl_FragCoord.x, 2u);
  color = debugText_apply(color, pen);
#endif
  fragmentColor = color;
}
`;

/** Removes comment lines, blank lines and `#define MODULE_*` lines that name a module. */
function getShaderCode(source: string): string {
  return source
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('//') && !line.startsWith('#define MODULE_'))
    .join('\n');
}

function assembleWGSL(modules: (typeof debugText)[], defines: Record<string, boolean> = {}) {
  return new WGSLShaderAssembler().assembleWGSLShader({
    platformInfo: WGSL_PLATFORM,
    source: WGSL_SOURCE,
    modules,
    defines
  }).source;
}

function assembleGLSL(modules: (typeof debugText)[], defines: Record<string, boolean> = {}) {
  return new GLSLShaderAssembler().assembleGLSLShaderPair({
    platformInfo: GLSL_PLATFORM,
    vs: GLSL_VERTEX_SHADER,
    fs: GLSL_FRAGMENT_SHADER,
    modules,
    defines
  });
}

test('debugText is a WGSL and GLSL fragment module without uniforms or bindings', () => {
  initializeShaderModule(debugText);
  expect(debugText.name).toBe('debugText');
  expect(debugText.source).toContain('fn debugText_float(');
  expect(debugText.fs).toContain('void debugText_float(');
  expect(debugText).not.toHaveProperty('vs');
  expect(debugText).not.toHaveProperty('uniformTypes');
  expect(debugText).not.toHaveProperty('bindingLayout');
  expect(getShaderModuleUniforms(debugText, {}, {})).toEqual({});
  // Every line of module code is inside the SHADER_DEBUG block.
  for (const moduleSource of [debugText.source, debugText.fs]) {
    expect(moduleSource.startsWith('#ifdef SHADER_DEBUG\n')).toBe(true);
    expect(moduleSource.trimEnd().endsWith('#endif')).toBe(true);
    expect(preprocess(moduleSource, {defines: {}}).trim()).toBe('');
  }
});

test('debugText font has 40 glyphs of 5x6 pixels', () => {
  expect(DEBUG_TEXT_FONT).toHaveLength(40);
  for (const glyph of DEBUG_TEXT_FONT) {
    expect(glyph >>> 30, 'only bits 0-29 are pixels').toBe(0);
  }
  // Glyph 12 is the space and has no pixels. Glyph 10 is '-': only the middle row (row 3).
  expect(DEBUG_TEXT_FONT[12]).toBe(0);
  expect(DEBUG_TEXT_FONT[10]).toBe(0b11111 << 10);
});

test('debugText adds no WGSL code when SHADER_DEBUG is not defined', () => {
  const baseline = assembleWGSL([]);
  const withModule = assembleWGSL([debugText]);
  expect(getShaderCode(withModule)).toBe(getShaderCode(baseline));
  expect(getShaderCode(withModule)).not.toMatch(/debugText|DebugTextPen|SHADER_DEBUG/);

  const enabled = assembleWGSL([debugText], {SHADER_DEBUG: true});
  expect(enabled).toContain('fn debugText_float(');
  expect(enabled).toContain('debugText_float(&pen, position.x, 2u);');
  expect(enabled.length).toBeGreaterThan(withModule.length * 3);
});

test('debugText adds no GLSL code when SHADER_DEBUG is not defined', () => {
  const baseline = assembleGLSL([]);
  const withModule = assembleGLSL([debugText]);
  // The GLSL assembler leaves #ifdef blocks to the driver preprocessor. Nothing defines
  // SHADER_DEBUG, so the driver removes the module and the call sites.
  expect(withModule.fs).not.toMatch(/#define SHADER_DEBUG\b/);
  expect(getShaderCode(withModule.vs)).toBe(getShaderCode(baseline.vs));
  const preprocessedBaseline = getShaderCode(preprocess(baseline.fs, {defines: {}}));
  const preprocessedModule = getShaderCode(preprocess(withModule.fs, {defines: {}}));
  expect(preprocessedModule).toBe(preprocessedBaseline);
  expect(preprocessedModule).not.toMatch(/debugText|DebugTextPen/);

  const enabled = assembleGLSL([debugText], {SHADER_DEBUG: true});
  expect(enabled.fs).toMatch(/#define SHADER_DEBUG\b/);
  expect(preprocess(enabled.fs, {defines: {SHADER_DEBUG: true}})).toContain(
    'void debugText_float('
  );
});
