// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {isUniformValue} from '../../../src/api/model/split-uniforms-and-bindings';
import {expect, it} from 'vitest';

export function registerSplitUniformsAndBindingsTests(): void {
  it('isUniformValue accepts numbers, booleans and numeric arrays only', () => {
    const uniforms = [1, true, [], [1, 2, 3, 4], new Float32Array([1, 2]), new Uint16Array([4])];
    for (const value of uniforms) {
      expect(isUniformValue(value)).toBe(true);
    }
    const others = [new DataView(new ArrayBuffer(8)), ['texture'], {texture: true}, undefined];
    for (const value of others) {
      expect(isUniformValue(value)).toBe(false);
    }
  });
}
