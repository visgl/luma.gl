// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {
  GPUGraph,
  gpuExpressionFromASTWebGPU,
  type GPUExpressionAST,
  type GPUVector
} from '@luma.gl/graph/api';

/** Keep parser and WebGL code out of WebGPU graphs fed pre-parsed expressions. */
export function evaluateTree(
  device: Device,
  values: GPUVector<'float32'>,
  expression: GPUExpressionAST
) {
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuExpressionFromASTWebGPU, {output: 'result', expression});
  return graph.compile(device).run({inputs: {values}});
}
