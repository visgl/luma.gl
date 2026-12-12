// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {GPUGraph, gpuCopy, type GPUVector} from '@luma.gl/graph/api';

/** Guard against retaining unused kernels through shared compiler imports. */
export function copyValues(device: Device, values: GPUVector<'float32'>) {
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  graph.add(gpuCopy, {output: 'result', input: 'values'});
  return graph.compile(device).run({inputs: {values}});
}
