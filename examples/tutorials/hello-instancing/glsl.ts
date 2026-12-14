// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Transform vertex inputs into clip space. */
export const vertexShader = /* glsl */ `\
#version 300 es
in vec2 position;
in vec3 instanceColor;
in vec2 instanceOffset;
out vec3 color;

void main() {
  color = instanceColor;
  gl_Position = vec4(position + instanceOffset, 0.0, 1.0);
}
`;

/** Compute the color written at each fragment. */
export const fragmentShader = /* glsl */ `\
#version 300 es
precision highp float;
in vec3 color;
out vec4 fragColor;
void main() {
  fragColor = vec4(color, 1.0);
}
`;
