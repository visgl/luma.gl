// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {GPUGraph, type GPUDrawFullscreenProps, gpuDrawFullscreen} from '@luma.gl/graph/api';

/** Scale the sampled RGB channels, preserving alpha. */
export const colorAdjustment: GPUDrawFullscreenProps = {
  inputs: {imageTexture: 'image'},
  samplers: {imageSampler: {minFilter: 'nearest', magFilter: 'nearest'}},
  parameters: {gain: 'gain'},
  output: 'result',
  outputDescriptor: {type: 'texture', format: 'rgba8unorm', extent: {like: 'image'}},
  fragmentSource: `
fn shade(textureCoordinates: vec2<f32>) -> vec4<f32> {
  let color = textureSample(imageTexture, imageSampler, textureCoordinates);
  return vec4<f32>(color.rgb * parameters.gain, color.a);
}`
};
export function compileColorAdjustment(device: Device) {
  const graph = new GPUGraph().add(gpuDrawFullscreen, colorAdjustment);
  graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
  graph.addInput('gain', {type: 'scalar', format: 'float32'});
  return graph.compile(device, {
    outputs: {result: {type: 'texture', format: 'rgba8unorm'}}
  });
}
