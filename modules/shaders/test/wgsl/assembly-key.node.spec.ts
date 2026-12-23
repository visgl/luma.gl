// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {getAssemblyKey} from '../../src/api/shader-assembly/assembly-key';

it('distinguishes adjacent raw strings, marker literals and nested positions', () => {
  const source = '":\n😀'.repeat(100);
  const inputs = [
    [source, source + 'x', source],
    [source, source, 'x' + source],
    ['@raw', source],
    [source, '@raw'],
    [{source}, ''],
    ['', {source}],
    [source, ''],
    ['', source]
  ];
  const keys = inputs.map(getAssemblyKey);
  expect(new Set(keys).size).toBe(inputs.length);
  expect(structuredClone(inputs).map(getAssemblyKey)).toEqual(keys);
  expect(getAssemblyKey([source, {limit: Infinity}])).toBe('');
});
