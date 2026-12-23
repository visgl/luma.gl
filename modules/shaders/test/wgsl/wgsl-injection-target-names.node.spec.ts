// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import * as shaders from '@luma.gl/shaders';
import type {ShaderModule} from '@luma.gl/shaders';
import {maskWGSLComments} from '../../src/wgsl/wgsl-binding-scan';
import {
  getLumaIdentifiers,
  getWGSLCalls,
  getWGSLInjectionTargetNames,
  resolveWGSLInjectionTargetNames
} from '../../src/wgsl/wgsl-injection-target-names';

/** The WGSL shader modules that @luma.gl/shaders exports. */
const WGSL_MODULES = Object.values(shaders).filter(
  (value): value is ShaderModule =>
    Boolean(value) &&
    typeof value === 'object' &&
    typeof (value as ShaderModule).name === 'string' &&
    typeof (value as ShaderModule).source === 'string'
);

it('reads declarations only when a target needs a private name', () => {
  const readHeader = vi.fn(() => 'let _luma_vertex_target_shared = 0;');
  const target = {
    signature: 'shared()',
    parameters: '',
    get header() {
      return readHeader();
    }
  };
  const vertex = {'vs:shared': target};
  expect(getWGSLInjectionTargetNames({vertex, fragment: {}}).size).toBe(0);
  expect(readHeader).not.toHaveBeenCalled();

  const fragment = {'fs:shared': {signature: 'shared()', parameters: ''}};
  const names = getWGSLInjectionTargetNames(
    {vertex, fragment},
    'let _luma_fragment_target_shared = 1;'
  );
  expect(names.get('shared')).toEqual({
    vertex: '_luma_vertex_target_shared_1',
    fragment: '_luma_fragment_target_shared_1'
  });
});

it('finds the same calls and _luma_ names as the full identifier regexes', () => {
  expect(WGSL_MODULES.length).toBeGreaterThan(20);
  const samples = [
    ...WGSL_MODULES.map(module => maskWGSLComments(module.source!)),
    'abc(1) abc (2) abc\n\t(3) abc[0] abc',
    '9_luma_x a_luma_y __luma_z _luma_w _luma__luma_v _luma_t(0)',
    '\u00e9_luma_a \u1e9e(1) _luma_b\u0303 c\u{1d538}_luma_d \u{1d538}(2) 0x_luma_e',
    `${'a'.repeat(5000)} ${'b'.repeat(5000)}(1)`
  ];
  for (const sample of samples) {
    const expectedCalls = Array.from(
      sample.matchAll(/([_\p{XID_Start}][\p{XID_Continue}]*)\s*\(/gu),
      call => ({name: call[1], index: call.index})
    );
    expect(getWGSLCalls(sample)).toEqual(expectedCalls);
    const expectedNames = new Set(
      (sample.match(/[_\p{XID_Start}][\p{XID_Continue}]*/gu) || []).filter(name =>
        name.startsWith('_luma_')
      )
    );
    expect(getLumaIdentifiers(sample)).toEqual(expectedNames);
  }
});

it('scans long identifiers that are not calls in linear time', () => {
  // The earlier call regex backtracked through each identifier that was not a call. It took more
  // than 40 s for this source in Node 24. The scan now takes milliseconds.
  const longName = `value_${'a'.repeat(50000)}`;
  const source = /* wgsl */ `\
fn shade(color: vec4<f32>) -> vec4<f32> {
  var ${longName} = color;
  FILTER_COLOR(&${longName});
  return ${longName};
}
@vertex fn vertexMain() -> @builtin(position) vec4<f32> { return shade(vec4<f32>(0.0)); }
@fragment fn fragmentMain() -> @location(0) vec4<f32> { return shade(vec4<f32>(1.0)); }
fn _luma_vertex_target_FILTER_COLOR(color: ptr<function, vec4<f32>>) {}
fn _luma_fragment_target_FILTER_COLOR(color: ptr<function, vec4<f32>>) {}
`;
  const target = {
    signature: 'FILTER_COLOR(color: ptr<function, vec4<f32>>)',
    parameters: ''
  };
  const targets = {
    vertex: {'vs:FILTER_COLOR': target},
    fragment: {'fs:FILTER_COLOR': target}
  };
  const targetNames = new Map([
    [
      'FILTER_COLOR',
      {
        vertex: '_luma_vertex_target_FILTER_COLOR',
        fragment: '_luma_fragment_target_FILTER_COLOR'
      }
    ]
  ]);

  const start = performance.now();
  const resolved = resolveWGSLInjectionTargetNames(source, targets, targetNames);
  expect(performance.now() - start).toBeLessThan(500);
  expect(resolved).toContain(
    `fn _luma_vertex_helper_shade(color: vec4<f32>) -> vec4<f32> {\n  var ${longName} = color;\n  _luma_vertex_target_FILTER_COLOR(&${longName});`
  );
  expect(resolved).toContain(`_luma_fragment_target_FILTER_COLOR(&${longName});`);
  expect(resolved).toContain('return _luma_vertex_helper_shade(vec4<f32>(0.0));');
  expect(resolved).toContain('return _luma_fragment_helper_shade(vec4<f32>(1.0));');
  expect(resolved).not.toMatch(/\bshade\(/);
});
