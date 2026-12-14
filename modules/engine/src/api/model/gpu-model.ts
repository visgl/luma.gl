// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {createDrawOperation, type GPUDrawOperation, type GPUDrawPipeline} from '@luma.gl/graph/api';
import {Model, type ModelProps} from './model';

/** Reusable shader and pipeline state. Each draw supplies its own graph resources and counts. */
export type GPUModelProps = Pick<
  ModelProps,
  | 'id'
  | 'source'
  | 'sourceLanguage'
  | 'vs'
  | 'fs'
  | 'topology'
  | 'shaderLayout'
  | 'modules'
  | 'defines'
  | 'plugins'
  | 'parameters'
  | 'shaderAssembler'
  | 'debugShaders'
>;

/** Define a graph draw without constructing a device resource. */
export function gpuModel(props: GPUModelProps): GPUDrawOperation {
  const definition = Object.freeze({
    ...props,
    modules: props.modules?.slice(),
    plugins: props.plugins?.slice(),
    defines: {...props.defines},
    parameters: {...props.parameters},
    shaderLayout: props.shaderLayout && structuredClone(props.shaderLayout)
  });
  return createDrawOperation(<Frame>(device: Device, pipeline: GPUDrawPipeline) => {
    const {id, inputs, draw, indices, colorAttachmentFormats, depthStencilAttachmentFormat} =
      pipeline;
    return Model.createRenderExecutable<Frame>(
      device,
      inputs,
      {
        ...definition,
        id,
        colorAttachmentFormats,
        depthStencilAttachmentFormat,
        vertexCount: draw?.vertexCount ?? 0,
        indexCount: draw?.indexCount,
        firstVertex: indices?.byteOffset ?? 0,
        firstIndex: indices ? indices.byteOffset / indices.byteStride : 0,
        isInstanced: draw?.instanceCount !== undefined,
        instanceCount: draw?.instanceCount ?? 1
      },
      indices
    );
  });
}
