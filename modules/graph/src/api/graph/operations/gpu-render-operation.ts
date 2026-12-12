// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {rebindable} from '../compiler/gpu-graph-lowering';
import type {GPUGraphOperationLoweringContext} from '../compiler/gpu-graph-lowering';
import {Buffer} from '@luma.gl/core/api';
import type {GPUCommandGraph, GPUGraphVectorView} from '../commands/gpu-command-graph';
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
  /** Named graph vectors read as vertex attributes by these passes. */
  vectors?: readonly string[];
  /** Opt in to reusing compiled nodes. Captured resources must remain valid until cache eviction or executable destruction. */
  reusable?: boolean;
  createNodes: (
    graph: GPURenderOperationResources<Parameters>,
    vectors: Readonly<Record<string, GPUGraphVectorView>>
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
  /** @internal */
  readonly [rebindable]: boolean;
  readonly id: string;
  /** Names of the graph vectors consumed by these passes. */
  readonly vectors: readonly string[];
  /** Declare reads so the graph retains computed values through the draw. */
  get contract() {
    return {
      values: this.vectors.map(value => ({
        value,
        access: 'read' as const,
        bufferUsage: Buffer.VERTEX
      }))
    };
  }
  private readonly createNodes: (
    graph: GPURenderOperationResources<Parameters>,
    vectors: Readonly<Record<string, GPUGraphVectorView>>
  ) => readonly GPUCommandGraphRenderNode<Parameters>[];

  /** @deprecated Use `graph.add(gpuRender, props)`. */
  constructor(props: GPURenderProps<Parameters>) {
    this.id = props.id;
    this[rebindable] = props.reusable === true;
    this.vectors = props.vectors?.slice() ?? [];
    this.createNodes = props.createNodes;
  }

  /** Contributes individual passes to the containing graph; never compiles or submits it. */
  getCommandNodes(
    graph: GPURenderOperationResources<Parameters>,
    vectors: Readonly<Record<string, GPUGraphVectorView>> = {}
  ): readonly GPUCommandGraphRenderNode<Parameters>[] {
    return this.createNodes(graph, vectors);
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
  const vectors = Object.fromEntries(
    operation.vectors.map(name => [name, context.resolveVector(name)])
  );
  context.graph.add(operation.getCommandNodes(context.graph, vectors));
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
