// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Transform vertex inputs into clip space. */
export const vertexShader = /* glsl */ `\
#version 300 es
#define SHADER_NAME cube-vs

uniform appUniforms {
  mat4 modelViewProjectionMatrix[16];
} app;

layout(location=0) in vec3 positions;

out vec4 fragPosition;

void main() {
  gl_Position = app.modelViewProjectionMatrix[gl_InstanceID] * vec4(positions, 1.0);
  fragPosition = vec4(0.5 * positions + 0.5, 1.0);
}
`;

/** Compute the color written at each fragment. */
export const fragmentShader = /* glsl */ `\
#version 300 es
#define SHADER_NAME cube-fs
precision highp float;
in vec4 fragPosition;

layout (location=0) out vec4 fragColor;

void main() {
  fragColor = fragPosition;
}
`;
