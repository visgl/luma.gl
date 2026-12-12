// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {GPUGraph, gpuExpression, type GPUVector} from '@luma.gl/graph/api';

/** Track what a single expression pulls in, including unused execution modes. */
export function doubleValues(device: Device, values: GPUVector<'float32'>) {
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpression, {output: 'result', expression: 'values * 2'});
  return graph.compile(device).run({inputs: {values}});
}
