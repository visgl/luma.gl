// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** WebGPU vertex and fragment entry points. */
export const source = /* wgsl */ `\
struct VertexOutput {
  @builtin(position) Position : vec4<f32>,
  @location(0) fragColor : vec3<f32>
};

@vertex
fn vertexMain(@location(0) position : vec2<f32>, @location(1) color : vec3<f32>) -> VertexOutput {
  var output : VertexOutput;
  output.Position = vec4<f32>(position.x, position.y, 0.0, 1.0);
  output.fragColor = color;
  return output;
}

@fragment
fn fragmentMain(@location(0) fragColor: vec3<f32>) -> @location(0) vec4<f32> {
  return vec4<f32>(fragColor, 1.0);
}
`;
