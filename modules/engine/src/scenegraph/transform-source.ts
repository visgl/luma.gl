// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer} from '@luma.gl/core/api';
import type {NumericArray} from '@math.gl/core/types';
import type {ScenegraphNode} from './scenegraph-node';

/** One visual node relative to a producer-owned world matrix. */
export type ScenegraphTransformBinding = {
  /** Index of the matrix. */
  matrixIndex: number;
  /** Local matrix. */
  localMatrix: Readonly<NumericArray>;
  /** Optional producer visibility mask; authored display is evaluated live by traversal. */
  visible?: boolean;
};

/** An accepted GPU publication. Buffers are borrowed, never owned by a renderer. */
export type ScenegraphTransformFrame = {
  /** Column-major float32 mat4 array, with STORAGE usage. */
  matrices: Buffer;
  /** Number of matrix entries. */
  matrixCount: number;
  /** Changes when the producer replaces its buffers or index mapping. */
  revision: number;
  /** Bindings. */
  bindings: ReadonlyMap<ScenegraphNode, ScenegraphTransformBinding>;
};

/** Generic GPU transform producer. Returning null selects authored scene transforms. */
export interface ScenegraphTransformSource {
  /** Returns frame. */
  getFrame(): ScenegraphTransformFrame | null;
}
