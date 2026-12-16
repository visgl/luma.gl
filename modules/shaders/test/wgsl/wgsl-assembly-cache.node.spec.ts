// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {WGSLShaderAssembler, type PlatformInfo, type ShaderModule} from '@luma.gl/shaders';
import type {AssembleShaderProps} from '@luma.gl/shaders/wgsl';
import {WGSLAssemblyCache} from '../../src/wgsl/wgsl-assembly-cache';

const platformInfo: PlatformInfo = {
  type: 'webgpu',
  gpu: 'test',
  shaderLanguage: 'wgsl',
  shaderLanguageVersion: 300,
  features: new Set()
};
const createSamplerModule = (name: string): ShaderModule => ({
  name,
  source: `@group(0) @binding(auto) var ${name}: sampler;`
});
const moduleA = createSamplerModule('a');
const moduleB = createSamplerModule('b');
function fixture() {
  const assembler = new WGSLShaderAssembler();
  const store = vi.spyOn(assembler['_cache'], 'put');
  const run = (...modules: ShaderModule[]) =>
    assembler.assembleWGSLShader({source: 'fn main() {}', modules, platformInfo});
  return {assembler, store, run};
}

it('evicts the least recently used result at the byte limit and skips oversized entries', () => {
  const value = {
    source: 'x'.repeat(200),
    bindingTable: [],
    bindingAssignments: [],
    shaderLayout: null
  };
  const cache = new WGSLAssemblyCache(1500);
  cache.put('a', value);
  cache.put('b', value);
  expect(cache.get('a')).toBeDefined();
  cache.put('c', value);
  expect(cache.get('b')).toBeUndefined();
  expect(cache.get('a')).toBeDefined();
  cache.put('large', {...value, source: 'x'.repeat(1000)});
  expect(cache.get('large')).toBeUndefined();
  expect(cache.get('c')).toBeDefined();
});

it('charges the same bytes for equal-length source strings regardless of JSON escaping', () => {
  const output = {
    source: 'x'.repeat(256),
    bindingTable: [],
    bindingAssignments: [],
    shaderLayout: null
  };
  const cache = new WGSLAssemblyCache(800);
  cache.put('a', output);
  expect(cache.get('a')).toEqual(output);
  const escaped = {...output, source: '\n"\\\t'.repeat(64)};
  cache.put('b', escaped);
  expect(cache.get('b')).toEqual(escaped);
  expect(cache.get('a')).toBeUndefined();
});

it('uses the current uniform callback on a hit and invalidates changed source', () => {
  const {run, store} = fixture();
  const first = run({...moduleA, getUniforms: () => ({scale: 1})});
  const second = run({...moduleA, getUniforms: () => ({scale: 2})});
  expect(first.getUniforms({})).toEqual({scale: 1});
  expect(second.getUniforms({})).toEqual({scale: 2});
  expect(store).toHaveBeenCalledTimes(1);
  const changed = run({...moduleA, source: moduleA.source + '\nconst scale = 3;'});
  expect(changed.source).toContain('const scale = 3;');
  expect(store).toHaveBeenCalledTimes(2);
});

it('protects cached layout and debug rows after a hit', () => {
  const {run, store} = fixture();
  const first = run(moduleA);
  const hit = run(moduleA);
  expect(hit.bindingTable).toHaveLength(1);
  expect(hit.shaderLayout?.bindings).toHaveLength(1);
  hit.bindingTable[0].binding = 900;
  hit.shaderLayout!.bindings.length = 0;
  const next = run(moduleA);
  expect(next.shaderLayout).toEqual(first.shaderLayout);
  expect(next.bindingTable).toEqual(first.bindingTable);
  expect(store).toHaveBeenCalledTimes(1);
});

it('can skip an existing result without reading, writing or discarding it', () => {
  const {assembler, store, run} = fixture();
  run(moduleA);
  const lookup = vi.spyOn(assembler['_cache'], 'get');
  assembler.assembleWGSLShader({
    platformInfo,
    source: 'fn main() {}',
    modules: [moduleA],
    cacheWGSL: false
  });
  expect(lookup).not.toHaveBeenCalled();
  run(moduleA);
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(store).toHaveBeenCalledTimes(1);
});

const bypassCases: [string, Partial<AssembleShaderProps>][] = [
  [
    'deprecated module',
    {modules: [{...moduleA, deprecations: [{type: 'function', old: 'old', new: 'current'}]}]}
  ],
  ['explicit compute stage', {shaderStage: 'compute'}],
  ['compute entry point', {computeEntryPoint: 'computeMain'}]
];
it.each(bypassCases)('bypasses lookup and storage for %s', (_description, options) => {
  const {assembler, store} = fixture();
  const lookup = vi.spyOn(assembler['_cache'], 'get');
  assembler.assembleWGSLShader({platformInfo, source: 'fn main() {}', ...options});
  expect(lookup).not.toHaveBeenCalled();
  expect(store).not.toHaveBeenCalled();
});

const renderSource = `
struct VertexOutput {
 @builtin(position) position: vec4<f32>,
 @location(0) value: f32,
};
struct FragmentInput {
 @location(0) value: f32,
};
@vertex
fn vertexMain(@location(0) value: f32) -> VertexOutput {
 var output: VertexOutput;
 output.position = vec4<f32>(0.0);
 output.value = value;
 return output;
}
@fragment
fn fragmentMain(input: FragmentInput) -> @location(0) vec4<f32> {
 return vec4<f32>(input.value);
}
`;
const target = {name: 'FILTER_COLOR', stage: 'fragment' as const, wgsl: {parameters: ''}};
const keyCases: [string, Partial<AssembleShaderProps>][] = [
  ['application source', {source: renderSource + '\nconst scale=2;'}],
  ['module name', {modules: [{...moduleA, name: 'renamed'}, moduleB]}],
  [
    'module source',
    {modules: [{...moduleA, source: moduleA.source + '\nconst value=1;'}, moduleB]}
  ],
  ['module order', {modules: [moduleB, moduleA]}],
  ['binding hint', {modules: [{...moduleA, firstBindingSlot: 102}, moduleB]}],
  ['uniform types', {modules: [{...moduleA, uniformTypes: {value: 'f32'}}, moduleB]}],
  ['defines', {defines: {FEATURE: true}}],
  ['platform defines', {platformInfo: {...platformInfo, gpu: 'apple'}}],
  ['injection targets', {injectionTargets: [target]}],
  ['plugin targets', {pluginInjectionTargets: [target]}],
  ['injections', {inject: {'vs:#decl': 'const injected=1;'}}],
  [
    'plugin injections',
    {pluginInjections: {'vs:#decl': [{injection: 'const added=1;', order: 0}]}}
  ],
  ['plugin vertex inputs', {pluginVertexInputs: {offset: 'f32'}}],
  [
    'plugin interstage variables',
    {pluginInterStageVariables: {extra: {type: 'f32', interpolation: 'smooth'}}}
  ],
  ['vertex entry point', {vertexEntryPoint: 'vertexMain'}],
  ['fragment entry point', {fragmentEntryPoint: 'fragmentMain'}],
  ['attribute scan', {scanVertexAttributes: false}]
];
it.each(keyCases)('uses a separate result for changed %s', (_description, change) => {
  const {assembler, store} = fixture();
  const initial = {platformInfo, source: renderSource, modules: [moduleA, moduleB]};
  assembler.assembleWGSLShader(initial);
  assembler.assembleWGSLShader({...initial, ...change});
  assembler.assembleWGSLShader({...initial, ...change});
  expect(store).toHaveBeenCalledTimes(2);
});

it('matches uncached results across interleaved shader configurations', () => {
  const {assembler, store} = fixture();
  const reference = new WGSLShaderAssembler();
  const hinted = {...moduleB, firstBindingSlot: 101};
  for (const modules of [
    [moduleA],
    [hinted, moduleA],
    [moduleB],
    [moduleA],
    [moduleB],
    [hinted, moduleA]
  ]) {
    const props = {platformInfo, modules, source: renderSource};
    const cold = reference.assembleWGSLShader({...props, cacheWGSL: false});
    const warm = assembler.assembleWGSLShader(props);
    expect(warm).toEqual({...cold, getUniforms: expect.any(Function)});
    expect(warm.getUniforms({})).toEqual(cold.getUniforms({}));
  }
  expect(store).toHaveBeenCalledTimes(3);
});

it('isolates assignments and layout from the first caller and subsequent hits', () => {
  const {run, store} = fixture();
  for (let call = 0; call < 3; call++) {
    const result = run(moduleA);
    expect(result.bindingAssignments[0].location).toBe(100);
    expect(result.bindingTable[0].binding).toBe(100);
    expect(result.shaderLayout?.bindings).toHaveLength(1);
    result.bindingAssignments[0].location = 900;
    result.bindingTable[0].binding = 900;
    result.shaderLayout!.bindings.length = 0;
  }
  expect(store).toHaveBeenCalledTimes(1);
});

it('does not store failed assembly', () => {
  const {run, store} = fixture();
  const invalid = {
    ...moduleA,
    source: '@group(0) @binding(auto) @size(16) var<uniform> unresolved: f32;'
  };
  expect(() => run(invalid)).toThrow();
  expect(store).not.toHaveBeenCalled();
});

it('matches uncached preprocessing for non-finite defines', () => {
  const {assembler, store} = fixture();
  const source = '#if LIMIT > 0\nconst branch=1;\n#else\nconst branch=0;\n#endif\n';
  const results = [Infinity, -Infinity, NaN].map(LIMIT => {
    const props = {platformInfo, source, defines: {LIMIT}};
    const actual = assembler.assembleWGSLShader(props).source;
    expect(actual).toBe(assembler.assembleWGSLShader({...props, cacheWGSL: false}).source);
    return actual;
  });
  expect(results[0]).not.toEqual(results[1]);
  expect(store).not.toHaveBeenCalled();
});

it('matches uncached injection priority for non-finite orders', () => {
  const {assembler, store} = fixture();
  const results = [Infinity, -Infinity, NaN].map(order => {
    const props = {
      platformInfo,
      source: renderSource,
      pluginInjections: {
        'vs:#decl': [
          {injection: 'const variablePriority=1;', order},
          {injection: 'const fixedPriority=2;', order: 0}
        ]
      }
    };
    const actual = assembler.assembleWGSLShader(props).source;
    expect(actual).toBe(assembler.assembleWGSLShader({...props, cacheWGSL: false}).source);
    return actual;
  });
  expect(results[0]).not.toEqual(results[1]);
  expect(store).not.toHaveBeenCalled();
});
