// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {GPUGraph, type GPUDrawFullscreenProps, gpuDrawFullscreen} from '@luma.gl/graph/api';
import {GPUSimpleGraph} from '@luma.gl/graph/api/simple-graph';

/** The same color-adjustment operation runs through either WebGPU graph executor. */
export function compileColorAdjustment(device: Device, useSimpleGraph = false) {
  const configuration: GPUDrawFullscreenProps = {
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
  const graph = useSimpleGraph
    ? new GPUSimpleGraph().add(gpuDrawFullscreen, configuration)
    : new GPUGraph().add(gpuDrawFullscreen, configuration);
  graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
  graph.addInput('gain', {type: 'scalar', format: 'float32'});
  return graph.compile(device, {
    outputs: {result: {type: 'texture', format: 'rgba8unorm'}}
  });
}
