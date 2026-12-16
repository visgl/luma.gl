// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** WebGPU vertex and fragment entry points. */
export const source = /* wgsl */ `\
struct Uniforms {
  modelViewProjectionMatrix : array<mat4x4<f32>, 16>,
};

@group(0) @binding(auto) var<uniform> app : Uniforms;

struct VertexInputs {
  @builtin(instance_index) instanceIndex : u32,
  @location(0) positions : vec4<f32>,
}

struct FragmentInputs {
  @builtin(position) Position : vec4<f32>,
  @location(0) fragPosition: vec4<f32>,
}

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  var outputs : FragmentInputs;
  outputs.Position = app.modelViewProjectionMatrix[inputs.instanceIndex] * inputs.positions;
  outputs.fragPosition = 0.5 * (inputs.positions + vec4<f32>(1.0, 1.0, 1.0, 1.0));
  return outputs;
}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  return inputs.fragPosition;
}
`;
