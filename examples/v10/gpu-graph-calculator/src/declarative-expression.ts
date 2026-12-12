// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {GPUGraph, type GPUExpressionProps, gpuExpression} from '@luma.gl/graph/api';

/** Compile once, then call run({inputs: {positions, scale, offset}}) for each batch of GPUVectors. */
export function compilePositionExpression(device: Device) {
  const configuration: GPUExpressionProps = {
    output: 'transformed',
    expression: 'positions * scale + offset'
  };
  const graph = new GPUGraph().add(gpuExpression, configuration);
  graph.addInput('positions', {type: 'vector', format: 'float32'});
  graph.addInput('scale', {type: 'scalar', format: 'float32'});
  graph.addInput('offset', {type: 'vector', format: 'float32'});
  return graph.compile(device, {outputs: {transformed: {type: 'vector', format: 'float32'}}});
}
