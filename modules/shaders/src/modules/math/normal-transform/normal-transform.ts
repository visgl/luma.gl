// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {ShaderModule} from '../../../api/shader-module/shader-module';

/**
 * Provides `normalTransform_direction`, a GLSL and WGSL vertex helper for transforming normals.
 * The result has the inverse-transpose direction for nonsingular transforms, including mirrors.
 * It is unnormalized and uses cofactors so singular transforms do not require division by zero.
 */
export const normalTransform = {
  name: 'normalTransform',
  vs: /* glsl */ `
vec3 normalTransform_direction(mat3 transform, vec3 normal) {
  mat3 cofactors = mat3(
    cross(transform[1], transform[2]),
    cross(transform[2], transform[0]),
    cross(transform[0], transform[1])
  );
  vec3 direction = cofactors * normal;
  return dot(transform[0], cofactors[0]) < 0.0 ? -direction : direction;
}
`,
  source: /* wgsl */ `
fn normalTransform_direction(transform: mat3x3f, normal: vec3f) -> vec3f {
  let cofactors = mat3x3f(
    cross(transform[1], transform[2]),
    cross(transform[2], transform[0]),
    cross(transform[0], transform[1])
  );
  let direction = cofactors * normal;
  return select(direction, -direction, dot(transform[0], cofactors[0]) < 0.0);
}
`
} as const satisfies ShaderModule;
