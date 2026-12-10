// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Shared camera and display values for the WebGL2 receiver shaders. */
const SCENE_UNIFORMS = /* glsl */ `
uniform shadowMapSceneUniforms {
  mat4 viewProjectionMatrix;
  mat4 viewMatrix;
  vec3 sunDirection;
  float debugMode;
  float cascadeDividerPixel;
} shadowMapScene;
`;

/** WebGL2 receiver vertex shader for the shared instanced scene. */
export const SCENE_VERTEX_GLSL = /* glsl */ `#version 300 es
${SCENE_UNIFORMS}
in vec3 positions;
in vec3 normals;
in vec3 instancePositions;
in vec3 instanceScales;
in vec4 instanceColors;
out vec3 worldPosition;
out vec3 worldNormal;
out vec3 viewPosition;
out vec3 color;

void main(void) {
  worldPosition = positions * instanceScales + instancePositions;
  worldNormal = normalize(normals);
  viewPosition = (shadowMapScene.viewMatrix * vec4(worldPosition, 1.0)).xyz;
  color = instanceColors.rgb;
  gl_Position = shadowMapScene.viewProjectionMatrix * vec4(worldPosition, 1.0);
}
`;

/** WebGL2 receiver fragment shader including the synchronized cascade comparison. */
export const SCENE_FRAGMENT_GLSL = /* glsl */ `#version 300 es
precision highp float;
${SCENE_UNIFORMS}
in vec3 worldPosition;
in vec3 worldNormal;
in vec3 viewPosition;
in vec3 color;
out vec4 fragColor;

void main(void) {
  vec3 normal = normalize(worldNormal);
  float viewDepth = -viewPosition.z;
  float visibility = shadow_getDirectionalFactor(worldPosition, normal, viewDepth);
  if (shadowMapScene.debugMode == 1.0) {
    fragColor = vec4(vec3(visibility), 1.0);
    return;
  }
  float divider = shadowMapScene.cascadeDividerPixel;
  if (shadowMapScene.debugMode > 1.5 || (divider >= 0.0 && gl_FragCoord.x >= divider)) {
    vec3 colors[4] = vec3[4](
      vec3(0.16, 0.54, 1.0), vec3(0.18, 0.86, 0.42),
      vec3(1.0, 0.67, 0.12), vec3(1.0, 0.22, 0.33)
    );
    int cascadeIndex = clamp(shadow_getDirectionalCascadeIndex(viewDepth), 0, 3);
    fragColor = vec4(colors[cascadeIndex] * (0.32 + visibility * 0.68), 1.0);
    return;
  }
  float diffuse = max(dot(normal, normalize(shadowMapScene.sunDirection)), 0.0);
  float up = max(normal.y, 0.0);
  vec3 ambient = color * (0.07 + 0.09 * up) + vec3(0.08, 0.11, 0.16) * up;
  vec3 direct = color * (diffuse * visibility * 1.4);
  fragColor = vec4(pow(ambient + direct, vec3(1.0 / 2.2)), 1.0);
}
`;

/** WebGL2 caster vertex shader. The light camera supplies zero-to-one clip depth. */
export const SHADOW_CASTER_VERTEX_GLSL = /* glsl */ `#version 300 es
uniform shadowMapCasterUniforms {
  mat4 viewProjectionMatrix;
} shadowMapCaster;
in vec3 positions;
in vec3 instancePositions;
in vec3 instanceScales;

void main(void) {
  vec3 worldPosition = positions * instanceScales + instancePositions;
  vec4 clip = shadowMapCaster.viewProjectionMatrix * vec4(worldPosition, 1.0);
  clip.z = clip.z * 2.0 - clip.w;
  gl_Position = clip;
}
`;

/** WebGL2 caster only writes to the depth attachment. */
export const SHADOW_CASTER_FRAGMENT_GLSL = '#version 300 es\nvoid main(void) {}';
