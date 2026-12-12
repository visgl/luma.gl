// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {TextureFormat} from '@luma.gl/core/api';
import type {GPUGraphTextureHandle, GPUGraphTextureView} from '../commands/gpu-command-graph';

import type {
  GPUCommandGraph,
  GPUGraphDataView,
  GPUGraphVectorView
} from '../commands/gpu-command-graph';
import type {GPUScalar} from '../scalars/gpu-scalar';
import type {
  GPUGraphScalar,
  GPUGraphVector,
  GPUGraphVectorFormat,
  GPUGraphTexture,
  GPUGraphTextureViewRef
} from '../gpu-graph-value';
import type {GPUGraphPredicate} from '../operations/gpu-control-flow-operation';
import type {GPUGraphStep, GPUGraphEntry} from '../gpu-operation';
/** Backend features considered when choosing how to lower semantic operations. */
export type GPUGraphBackendCapabilities = {
  /** Execution backend identifier used in diagnostics and lowering. */
  backend: string;
  /** Whether the backend can guard work with a GPU-computed predicate. */
  gpuConditionals: boolean;
  /** Whether the backend can repeat command subgraphs directly on the GPU. */
  nativeLoops: boolean;
  /** Whether the backend supports executing child graphs as graph nodes. */
  childGraphs: boolean;
};
/** One recorded decision explaining which backend implementation was selected. */
export type GPUGraphOperationLoweringDecision = {
  /** ID of the semantic operation being lowered. */
  operationId: string;
  /** Operation discriminator used to select the lowerer. */
  operationType: string;
  /** Name of the selected backend implementation. */
  lowering: string;
  /** Explanation of the capabilities, inputs, or constraints behind the choice. */
  reason: string;
  /** Generated WGSL for this operation, when provided by its lowering. */
  shaderSource?: string;
};
/** Compiler services used to resolve logical values and emit commands for one operation. */
export type GPUGraphOperationLoweringContext<Parameters = void> = {
  /** Unguarded materializations scoped to this command graph. @internal */
  [packedRowInputs]?: Map<GPUGraphVectorView, GPUGraphDataView>;
  /** Transfer enclosing guards to the built-in fragment shader for one draw. @internal */
  [lowerGuardedFullscreen]?: (draw: (predicates: readonly string[]) => void) => void;
  /** Target command graph. Add commands here so their dependencies are recorded. */
  graph: GPUCommandGraph<Parameters>;
  /** Backend features available to this lowering. */
  capabilities: GPUGraphBackendCapabilities;
  /** Lowers a nested semantic step in the current operation scope. */
  lower: (operation: GPUGraphEntry) => void;
  /** Lowers a nested step under the supplied GPU predicate. */
  lowerConditional: (predicate: GPUGraphPredicate, operation: GPUGraphEntry) => void;
  /**
   * Finds the caller's scalar declaration by reference or ID and returns its physical arena
   * location.
   */
  resolveScalar: <T extends 'float32' | 'uint32' | 'sint32'>(
    scalar: GPUGraphScalar<T> | string
  ) => GPUScalar<T>;
  /** Finds the caller's vector by reference or ID and returns its concrete chunked view. */
  resolveVector: <T extends GPUGraphVectorFormat>(
    vector: GPUGraphVector<T> | string
  ) => GPUGraphVectorView<T>;
  /** Finds the physical texture handle for a logical texture reference or ID. */
  resolveTexture: <Format extends TextureFormat>(
    texture: GPUGraphTexture<Format> | string
  ) => GPUGraphTextureHandle<Format>;
  /** Resolves a logical texture or selected subresources to a command-graph view. */
  resolveTextureView: <Format extends TextureFormat>(
    texture: GPUGraphTexture<Format> | GPUGraphTextureViewRef<Format> | string
  ) => GPUGraphTextureView<Format>;
  /** Adds an implementation choice to the lowering report. */
  recordDecision: (decision: GPUGraphOperationLoweringDecision) => void;
};
/** Callback that emits command-graph work for one configured semantic operation. */
export type GPUGraphOperationLowerer<
  Parameters = void,
  Operation extends GPUGraphStep = GPUGraphStep
> = (operation: Operation, context: GPUGraphOperationLoweringContext<Parameters>) => void;
/** Immutable compilation input; compose sets with ordinary array spread. */
export type GPUGraphOperationLowering<
  Parameters = void,
  Operation extends GPUGraphStep = GPUGraphStep
> = Readonly<{
  /** Semantic operation discriminator this lowerer handles. */
  type: string;
  /** Emits the concrete commands for one occurrence using the supplied context. */
  lower(operation: Operation, context: GPUGraphOperationLoweringContext<Parameters>): void;
}>;

/** Compiler-private handshake for shader-side predicates. @internal */
export const lowerGuardedFullscreen = Symbol();

/** Private storage shared by row lowerings in one compilation. @internal */
export const packedRowInputs = Symbol();

/** Built-in implementation accepts aligned fixed-width strided rows. @internal */
export const acceptsStridedRows = Symbol();

/** Physical commands resolve replaceable imports at encode time. @internal */
export const rebindable = Symbol();

/** Mark only the configured step. Object spread must not grant reuse to a custom implementation. @internal */
export function markRebindable<Step extends object>(step: Step): Step {
  return Object.defineProperty(step, rebindable, {value: true});
}
