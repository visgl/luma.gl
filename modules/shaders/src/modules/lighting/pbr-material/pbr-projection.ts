// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Matrix4} from '@math.gl/core/matrix';
import type {NumberArray3, NumberArray16} from '@math.gl/core/types';

import {ShaderModule} from '../../../api/shader-module/shader-module';

const uniformBlock = /* glsl */ `\
#ifndef PBR_USE_EXPLICIT_SURFACE
layout(std140) uniform pbrProjectionUniforms {
  mat4 modelViewProjectionMatrix;
  mat4 modelMatrix;
  mat4 normalMatrix;
  vec3 camera;
} pbrProjection;
#endif
`;

const wgslUniformBlock = /* wgsl */ `\
#ifndef PBR_USE_EXPLICIT_SURFACE
struct pbrProjectionUniforms {
  modelViewProjectionMatrix: mat4x4<f32>,
  modelMatrix: mat4x4<f32>,
  normalMatrix: mat4x4<f32>,
  camera: vec3<f32>
};

@group(0) @binding(auto) var<uniform> pbrProjection: pbrProjectionUniforms;
#endif
`;

export type PBRProjectionProps = {
  modelViewProjectionMatrix: NumberArray16 | Matrix4;
  modelMatrix: NumberArray16 | Matrix4;
  normalMatrix: NumberArray16 | Matrix4;
  camera: NumberArray3;
};

export const pbrProjection: ShaderModule<PBRProjectionProps> = {
  name: 'pbrProjection',
  bindingLayout: [{name: 'pbrProjection', group: 0}],
  source: wgslUniformBlock,
  vs: uniformBlock,
  fs: uniformBlock,
  // TODO why is this needed?
  getUniforms: props => props,
  uniformTypes: {
    modelViewProjectionMatrix: 'mat4x4<f32>',
    modelMatrix: 'mat4x4<f32>',
    normalMatrix: 'mat4x4<f32>',
    camera: 'vec3<f32>'
  }
};
