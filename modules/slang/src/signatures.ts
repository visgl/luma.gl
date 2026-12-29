// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {ShaderFunction, SlangType} from './ast';

export function getSlangTypeSignature(type: SlangType): string {
  return type.name === 'array'
    ? `${getSlangTypeSignature(type.element!)}[${type.length}]`
    : type.element
      ? `${type.name}<${getSlangTypeSignature(type.element)}>`
      : type.name;
}
/** Resolve parameter direction from Slang modifiers. */
export function getSlangParameterDirection(parameter: ShaderFunction['parameters'][number]) {
  if (parameter.modifiers.includes('inout')) {
    return 'inout';
  }
  if (parameter.modifiers.includes('out')) {
    return 'out';
  }
  return 'in';
}
