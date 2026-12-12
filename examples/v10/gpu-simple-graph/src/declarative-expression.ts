// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {GPUGraph, type GPUExpressionProps, gpuExpression} from '@luma.gl/graph/api';
import {GPUSimpleGraph} from '@luma.gl/graph/api/simple-graph';

/** Compile once, then call run({inputs: {positions, scale, offset}}) for each batch of GPUVectors. */
export function compilePositionExpression(device: Device, useSimpleGraph = true) {
  const configuration: GPUExpressionProps = {
    output: 'transformed',
    expression: 'positions * scale + offset'
  };
  const graph = useSimpleGraph
    ? new GPUSimpleGraph().add(gpuExpression, configuration)
    : new GPUGraph().add(gpuExpression, configuration);
  graph.addInput('positions', {type: 'vector', format: 'float32'});
  graph.addInput('scale', {type: 'scalar', format: 'float32'});
  graph.addInput('offset', {type: 'vector', format: 'float32'});
  return graph.compile(device, {outputs: {transformed: {type: 'vector', format: 'float32'}}});
}
