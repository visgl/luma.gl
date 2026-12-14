// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert, type Texture, type TextureFormat} from '@luma.gl/core/api';
import type {
  GPUGraphFrame,
  GPUGraphFrameHistory,
  GPUCommandGraph,
  GPUTextureHistory,
  GPUGraphTextureView,
  GPUGraphFrameHistoryTexture
} from '@luma.gl/graph/api';

import type {TemporalFrame, TemporalJitter} from '../passes/screen-space/temporal-frame';

/** Snapshot of the rendered view, independent of rotating presentation textures. */
export type TemporalSceneState = {
  /** Render width in pixels. */
  width: number;
  /** Render height in pixels. */
  height: number;
  /** Render target format used to detect incompatible history. */
  format: TextureFormat;
  /** Change when camera continuity or the interpretation of auxiliary attachments changes. */
  revision?: number;
  /** Projection offset in top-left UV units at render resolution. */
  jitter: TemporalJitter;
};

/** Reserve roles and derive jitter from the last submitted frame. Recreate size-dependent
 * history textures and the graph when the render extent changes. History retains
 * the state by reference. Pass an immutable snapshot for each frame.
 */
export function beginTemporalGraphFrame<State extends TemporalSceneState>(
  history: GPUGraphFrameHistory<State>,
  frame: GPUGraphFrame,
  state: Readonly<State>
): {textures: Readonly<Record<string, Texture>>; parameters: TemporalFrame} {
  // A lost device requires fresh histories on the replacement device.
  assert(!frame.device.isLost);
  const {textures, valid, previousState: previous} = history.beginFrame(frame, state);
  const resetHistory =
    !valid ||
    previous.width !== state.width ||
    previous.height !== state.height ||
    previous.format !== state.format ||
    previous.revision !== state.revision;
  return {
    textures,
    parameters: {
      currentJitter: [...state.jitter],
      previousJitter: [...(resetHistory ? state.jitter : previous.jitter)],
      resetHistory
    }
  };
}

/** Stable graph views for the previous and current roles of a borrowed history pair. */
export type TemporalGraphHistory<Format extends TextureFormat = TextureFormat> = {
  /** Sampled before the effect writes the current frame. */
  previous: GPUGraphTextureView<Format>;
  /** Written during this frame and available to later graph passes. */
  current: GPUGraphTextureView<Format>;
  /** Role bindings for submission-scoped history. */
  readonly historyTexture?: GPUGraphFrameHistoryTexture;
  /** Current physical bindings to pass to the compiled graph on each encoding. */
  getBindings(): Record<string, Texture>;
};

/**
 * Adds a borrowed history pair to a command graph. The caller advances the pair after submitting
 * a successful frame. A discarded encoding leaves the roles unchanged.
 */
export function importTemporalGraphHistory<Frame, Format extends TextureFormat>(
  graph: GPUCommandGraph<Frame>,
  id: string,
  history: GPUTextureHistory<Format>
): TemporalGraphHistory<Format> & {readonly historyTexture: GPUGraphFrameHistoryTexture} {
  assert(graph.device === history.device);
  const previousId = id + '/previous';
  const currentId = id + '/current';
  const previousTexture = history.previousTexture;
  const descriptor = {
    format: previousTexture.format as Format,
    width: previousTexture.width,
    height: previousTexture.height,
    depth: previousTexture.depth,
    dimension: previousTexture.dimension,
    mipLevels: previousTexture.mipLevels,
    samples: previousTexture.samples,
    usage: previousTexture.props.usage
  };
  return {
    previous: graph.createTextureView(graph.importTexture({...descriptor, id: previousId})),
    current: graph.createTextureView(graph.importTexture({...descriptor, id: currentId})),
    historyTexture: {history, previous: previousId, current: currentId},
    getBindings: () => history.getBindings(previousId, currentId)
  };
}
