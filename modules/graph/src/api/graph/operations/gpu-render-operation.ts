// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {GPUGraphOperationLoweringContext} from '../compiler/gpu-graph-lowering';
import type {GPUCommandGraph} from '../commands/gpu-command-graph';
import type {GPUCommandGraphRenderNode} from '../commands/gpu-command-node';

/** Resource declarations shared by WebGPU and WebGL 2 graphs. */
export type GPURenderOperationResources<Parameters = unknown> = Pick<
  GPUCommandGraph<Parameters>,
  | 'device'
  | 'createDataView'
  | 'importBuffer'
  | 'importTexture'
  | 'createTransientTexture'
  | 'createTextureView'
>;

/** Render pass construction and diagnostic identifier for {@link gpuRender}. */
export type GPURenderProps<Parameters = unknown> = {
  id: string;
  createNodes: (
    graph: GPURenderOperationResources<Parameters>
  ) => readonly GPUCommandGraphRenderNode<Parameters>[];
};

/**
 * A reusable render primitive. Each compilation creates fresh logical resources and executables.
 * Declare every buffer and texture access so the containing graph can schedule its passes.
 * Omit the parameter type for passes that do not inspect application parameters.
 */
export class GPURenderOperation<Parameters = unknown> {
  /** @internal Both devices use the graph render pass planner. */
  get backendLowerings() {
    return gpuRender;
  }
  readonly type = 'render-operation';
  readonly id: string;
  private readonly createNodes: (
    graph: GPURenderOperationResources<Parameters>
  ) => readonly GPUCommandGraphRenderNode<Parameters>[];

  /** @deprecated Use `graph.add(gpuRender, props)`. */
  constructor(props: GPURenderProps<Parameters>) {
    this.id = props.id;
    this.createNodes = props.createNodes;
  }

  /** Contributes individual passes to the containing graph; never compiles or submits it. */
  getCommandNodes(
    graph: GPURenderOperationResources<Parameters>
  ): readonly GPUCommandGraphRenderNode<Parameters>[] {
    return this.createNodes(graph);
  }
}

/** Add only the declared render passes to the destination command graph. */
function lowerRender<Parameters>(
  operation: GPURenderOperation<Parameters>,
  context: GPUGraphOperationLoweringContext<Parameters>
) {
  context.recordDecision({
    operationId: operation.id,
    operationType: operation.type,
    lowering: context.capabilities.backend + '-render',
    reason: 'Ordered render passes'
  });
  context.graph.add(operation.getCommandNodes(context.graph));
}

/** Describe render nodes using the resources of the destination graph. */
export const gpuRender = {
  /** Semantic discriminator for this operation in planning and diagnostics. */
  type: 'render-operation',
  /** Emit ordered WebGL 2 render passes. */
  lowerWebGL: lowerRender,
  /** Emit ordered WebGPU render passes. */
  lowerWebGPU: lowerRender,
  /** Creates a semantic render step with its declared resources and render encoding callback. */
  configure<Parameters = unknown>(
    props: GPURenderProps<Parameters>
  ): GPURenderOperation<Parameters> {
    return new GPURenderOperation<Parameters>(props);
  }
} as const;
