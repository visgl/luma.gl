// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {ShaderOperation} from './ir';

/** Target-specific names for canonical shader intrinsics. */
const INTRINSIC_NAMES: Record<string, {glsl: string; wgsl: string}> = {
  mix: {glsl: 'mix', wgsl: 'mix'},
  fract: {glsl: 'fract', wgsl: 'fract'},
  'inverse-sqrt': {glsl: 'inversesqrt', wgsl: 'inverseSqrt'},
  'derivative-x': {glsl: 'dFdx', wgsl: 'dpdx'},
  'derivative-y': {glsl: 'dFdy', wgsl: 'dpdy'},
  atan2: {glsl: 'atan', wgsl: 'atan2'}
};

/** Canonical operations retain no source-language spelling in target mappings. */
export function emitIntrinsicName(
  operation: ShaderOperation | undefined,
  target: 'glsl' | 'wgsl'
): string | undefined {
  if (operation === undefined || !Object.hasOwn(INTRINSIC_NAMES, operation)) {
    return undefined;
  }
  const names = INTRINSIC_NAMES[operation];
  if (target === 'wgsl') {
    return names.wgsl;
  }
  return names.glsl;
}
