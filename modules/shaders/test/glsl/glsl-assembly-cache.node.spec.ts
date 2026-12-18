// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {GLSLShaderAssembler, type AssembleShaderProps} from '@luma.gl/shaders/glsl';
import {GLSLAssemblyCache} from '../../src/glsl/glsl-assembly-cache';

const source = '#version 300 es\nvoid main() {}';
const props: AssembleShaderProps = {
  vs: source,
  fs: source,
  platformInfo: {
    type: 'webgl',
    shaderLanguage: 'glsl',
    shaderLanguageVersion: 300,
    gpu: 'intel',
    features: new Set()
  },
  modules: [{name: 'parent', dependencies: [{name: 'child'}]}]
};
function fixture() {
  const assembler = new GLSLShaderAssembler();
  const store = vi.spyOn(assembler['_cache'], 'put');
  const run = (options: Parameters<GLSLShaderAssembler['assembleGLSLShaderPair']>[0]) =>
    assembler.assembleGLSLShaderPair(options);
  return {assembler, store, run};
}

const changes: Record<string, (input: AssembleShaderProps) => void> = {
  vertex: p => {
    p.vs += '\n// vertex';
  },
  fragment: p => {
    p.fs += '\n// fragment';
  },
  module: p => {
    p.modules![0].vs = 'float local;';
  },
  name: p => {
    p.modules![0].name = 'other';
  },
  dependency: p => {
    p.modules![0].dependencies![0].fs = 'float nested;';
  },
  moduleDefines: p => {
    p.modules![0].defines = {N: 2};
  },
  uniformTypes: p => {
    p.modules![0].uniformTypes = {amount: 'f32'};
  },
  defines: p => {
    p.defines = {N: 3};
  },
  injection: p => {
    p.inject = {'vs:#decl': 'float extra;'};
  },
  target: p => {
    p.injectionTargets = [{name: 'hook', stage: 'vertex', glsl: {parameters: 'float x'}}];
  },
  pluginTarget: p => {
    p.pluginInjectionTargets = [{name: 'hook', stage: 'fragment', glsl: {parameters: ''}}];
  },
  pluginInjection: p => {
    p.pluginInjections = {'fs:#decl': [{injection: 'float extra;', order: 1}]};
  },
  input: p => {
    p.pluginVertexInputs = {position: 'vec3<f32>'};
  },
  varying: p => {
    p.pluginInterStageVariables = {color: {type: 'vec4<f32>', interpolation: 'smooth'}};
  },
  prologue: p => {
    p.prologue = false;
  },
  gpu: p => {
    p.platformInfo.gpu = 'nvidia';
  },
  device: p => {
    p.platformInfo.type = 'unknown';
  },
  version: p => {
    p.platformInfo.shaderLanguageVersion = 100;
  }
};
it.each(Object.keys(changes))('invalidates a change to %s and matches uncached assembly', name => {
  const {store, run} = fixture();
  const input = structuredClone(props);
  const original = run(input);
  changes[name](input);
  const expected = run({...input, cacheGLSL: false});
  for (const result of [run(input), run(structuredClone(input))]) {
    expect(result.vs).toBe(expected.vs);
    expect(result.fs).toBe(expected.fs);
    expect(result.getUniforms({})).toEqual(expected.getUniforms({}));
  }
  expect(run(props).vs).toBe(original.vs);
  expect(store).toHaveBeenCalledTimes(2);
});

it('does not read device limits, because GLSL assembly does not use them', () => {
  const {store, run} = fixture();
  const read = vi.fn(() => {
    throw new Error('unused limit');
  });
  const limits = {} as Record<string, number>;
  Object.defineProperty(limits, 'maxVertexAttributes', {enumerable: true, get: read});
  const input = {...props, platformInfo: {...props.platformInfo, limits}};
  const expected = run({...input, cacheGLSL: false});
  const first = run(input);
  expect(first.vs).toBe(expected.vs);
  expect(run(input).vs).toBe(first.vs);
  expect(read).not.toHaveBeenCalled();
  expect(store).toHaveBeenCalledTimes(1);
});

const blockSource = (layout: string) =>
  `#version 300 es\n${layout}uniform Block { float value; } block;\nvoid main() {}`;

it('warns on every logged hit of a pair with a non-std140 block', () => {
  const {assembler, run} = fixture();
  const mark = vi.spyOn(assembler['_cache'], 'mark');
  const input = {...props, vs: blockSource(''), fs: source};
  run(input);
  const warn = vi.fn(() => () => {});
  const log = {warn} as any;
  run({...input, log});
  run({...input, log});
  expect(warn).toHaveBeenCalledTimes(2);
  expect(mark).not.toHaveBeenCalled();
});

it('stops scanning a std140 pair after the first logged hit', () => {
  const {assembler, run} = fixture();
  const mark = vi.spyOn(assembler['_cache'], 'mark');
  const isMarked = vi.spyOn(assembler['_cache'], 'isMarked');
  const input = {...props, vs: blockSource('layout(std140) '), fs: source};
  // A first call without a logger leaves the entry unchecked.
  run(input);
  expect(mark).not.toHaveBeenCalled();
  const warn = vi.fn(() => () => {});
  const log = {warn} as any;
  const results = [run({...input, log}), run({...input, log}), run({...input, log})];
  expect(warn).not.toHaveBeenCalled();
  expect(mark).toHaveBeenCalledTimes(1);
  expect(isMarked.mock.results.map(result => result.value)).toEqual([false, true, true]);
  // Each hit returns a fresh pair.
  expect(results[0]).not.toBe(results[1]);
  expect(results[1].vs).toBe(results[0].vs);
});

it('does not check device features, because they do not change GLSL output', () => {
  const {store, run} = fixture();
  // WebGLDeviceFeatures checks each feature as it yields it. Chrome logs a warning for
  // 'polygon-mode-webgl', so the device does not check that feature by default.
  const features = new Set<string>(['polygon-mode-webgl']);
  const iterate = vi.spyOn(features, Symbol.iterator);
  const has = vi.spyOn(features, 'has');
  const input = {...props, platformInfo: {...props.platformInfo, features}};
  const first = run(input);
  const expected = run({...props, cacheGLSL: false});
  expect(first.vs).toBe(expected.vs);
  expect(first.fs).toBe(expected.fs);
  expect(run(props).vs).toBe(first.vs);
  expect(iterate).not.toHaveBeenCalled();
  expect(has).not.toHaveBeenCalled();
  expect(store).toHaveBeenCalledTimes(1);
});

it('uses current callbacks, their dependency order and fresh results on every hit', () => {
  const {run, store} = fixture();
  const input = (value: number): AssembleShaderProps => ({
    ...props,
    modules: [
      {
        name: 'parent',
        dependencies: [{name: 'child', getUniforms: () => ({value})}],
        getUniforms: (options, uniforms) => ({
          total: Number(uniforms?.['value']) + Number(options?.['offset'])
        })
      }
    ]
  });
  const first = run(input(1));
  const current = input(5);
  const second = run(current);
  expect(first.getUniforms({offset: 2})).toEqual({value: 1, total: 3});
  expect(second.getUniforms({offset: 2})).toEqual({value: 5, total: 7});
  expect(second.modules[0]).toBe(current.modules![0]);
  first.vs = 'changed';
  second.fs = 'changed';
  second.modules.pop();
  const third = run(input(3));
  expect(third.vs).toBe(second.vs);
  expect(third.fs).toBe(first.fs);
  expect(third.modules).toHaveLength(1);
  expect(third.getUniforms({offset: 4})).toEqual({value: 3, total: 7});
  expect(store).toHaveBeenCalledTimes(1);
});

it('uses translated output even if the registered compiler changes', () => {
  const {assembler, store, run} = fixture();
  const foreign = {...props, sourceLanguage: 'custom'};
  for (const version of [1, 2, 1]) {
    assembler.addShaderTranspiler({
      sourceLanguage: 'custom',
      name: 'test',
      transpile: ({stage}) => ({code: source + '\n// ' + stage + version})
    });
    const assembled = run(foreign);
    expect(assembled.vs).toContain('vertex' + version);
    expect(assembled.fs).toContain('fragment' + version);
    expect(assembled.fs).toBe(run({...foreign, cacheGLSL: false}).fs);
  }
  expect(store).toHaveBeenCalledTimes(2);
});

it('uses defaults and registered hooks and reads current injection priority', () => {
  const {assembler, store, run} = fixture();
  run(props);
  assembler.addDefaultModule({name: 'base', vs: 'float amount;'});
  expect(run(props).vs).toContain('float amount;');
  assembler.addShaderInjectionTarget({stage: 'vertex', name: 'apply', glsl: {parameters: ''}});
  for (const order of [1, -1, 1]) {
    const input = {
      ...props,
      pluginInjections: {
        'vs:apply': [
          {injection: 'amount = 0.;', order: 0},
          {injection: 'amount = 1.;', order}
        ]
      }
    };
    const result = run(input);
    expect(result.vs).toBe(run({...input, cacheGLSL: false}).vs);
    expect(result.vs.indexOf('amount = 0.') < result.vs.indexOf('amount = 1.')).toBe(order > 0);
  }
  expect(store).toHaveBeenCalledTimes(4);
});

it('skips reads and writes for disabled requests, deprecations and non-finite inputs', () => {
  const {assembler, store, run} = fixture();
  const read = vi.spyOn(assembler['_cache'], 'get');
  run(props);
  run({...props, cacheGLSL: false});
  run({
    ...props,
    modules: [{name: 'legacy', deprecations: [{type: 'function', old: 'a', new: 'b'}]}]
  });
  for (const order of [Infinity, -Infinity, NaN]) {
    run({...props, defines: {LIMIT: order}});
    run({...props, inject: {'vs:#decl': {injection: 'float x;', order}}});
  }
  run(props);
  expect(read).toHaveBeenCalledTimes(2);
  expect(store).toHaveBeenCalledTimes(1);
});

it('keeps warnings on a hit and never stores a failed assembly', () => {
  const {store, run} = fixture();
  expect(() => run({...props, inject: {'vs:unknown': 'x();'}})).toThrow();
  expect(store).not.toHaveBeenCalled();
  const input = {...props, vs: '#version 300 es\nuniform Test {float x;} test;\nvoid main() {}'};
  run(input);
  const warn = vi.fn(() => () => {});
  run({...input, log: {warn}});
  expect(warn).toHaveBeenCalledTimes(1);
  expect(store).toHaveBeenCalledTimes(1);
});

it('bounds stored strings, promotes hits and skips oversized pairs', () => {
  const cache = new GLSLAssemblyCache(12);
  const pair = {vs: 'v', fs: 'f'};
  cache.put('a', pair);
  cache.put('b', pair);
  cache.get('a')!.vs = 'changed';
  cache.put('c', pair);
  cache.put('d', {vs: source, fs: source});
  expect(cache.get('b')).toBeUndefined();
  expect(cache.get('d')).toBeUndefined();
  expect(cache.get('a')).toEqual(pair);
  expect(cache.get('c')).toEqual(pair);
});

it('does not hide invalid module metadata on a source match', () => {
  const {run, store} = fixture();
  const input = structuredClone(props);
  const module = input.modules![0];
  module.vs = 'layout(std140) uniform parentUniforms { float value; } parent;';
  module.uniformTypes = {value: 'f32'};
  run(input);
  module.uniformTypes = {other: 'f32'};
  expect(() => run(input)).toThrow();
  expect(() => run({...input, cacheGLSL: false})).toThrow();
  expect(store).toHaveBeenCalledTimes(1);
});

it('does not share entries across assemblers or reuse another language', () => {
  const first = fixture();
  const second = fixture();
  first.run(props);
  second.run(props);
  second.run({...props, platformInfo: {...props.platformInfo, shaderLanguage: 'wgsl'}});
  expect(first.store).toHaveBeenCalledTimes(1);
  expect(second.store).toHaveBeenCalledTimes(1);
});

it('checks the order of defines and dependencies', () => {
  const {run, store} = fixture();
  const input = structuredClone(props);
  const dependencies = [
    {name: 'one', vs: 'float x;'},
    {name: 'two', vs: 'float y;'}
  ];
  input.modules![0].dependencies = dependencies;
  input.defines = {A: 1, B: 2};
  const first = run(input);
  input.defines = {B: 2, A: 1};
  const next = run(input);
  expect(next.vs).not.toBe(first.vs);
  dependencies.reverse();
  const last = run(input);
  expect(last.vs).not.toBe(next.vs);
  expect(run({...input, cacheGLSL: false}).vs).toBe(last.vs);
  expect(store).toHaveBeenCalledTimes(3);
});
