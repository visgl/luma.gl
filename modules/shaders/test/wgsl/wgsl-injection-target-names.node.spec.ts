// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {getWGSLInjectionTargetNames} from '../../src/wgsl/wgsl-injection-target-names';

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
