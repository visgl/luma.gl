// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {UniformValue} from '@luma.gl/core/api';

export function isUniformValue(value: unknown): value is UniformValue {
  // math.gl beta.1 exposes its numeric-array guards as types only.
  const isNumericArray = Array.isArray(value)
    ? value.length === 0 || typeof value[0] === 'number'
    : ArrayBuffer.isView(value) && !(value instanceof DataView);
  return isNumericArray || typeof value === 'number' || typeof value === 'boolean';
}
