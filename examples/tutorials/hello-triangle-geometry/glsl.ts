// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Transform vertex inputs into clip space. */
export const vertexShader = /* glsl */ `\
#version 300 es

in vec2 position;
in vec3 color;

out vec3 vColor;

void main() {
  vColor = color;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

/** Compute the color written at each fragment. */
export const fragmentShader = /* glsl */ `\
#version 300 es

in vec3 vColor;
out vec4 fragColor;
void main() {
  fragColor = vec4(vColor, 1.0);
}
`;
