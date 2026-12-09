// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// NOTE: `@luma.gl/engine/gltf` intentionally keeps this as a local enum subset so it
// does not need to depend on `@luma.gl/core/webgl` for a handful of stable WebGL values.
/** WebGL enums referenced by glTF sampler and primitive definitions. */
// eslint-disable-next-line no-shadow
export enum GLEnum {
  /** glTF numeric value for points. */
  POINTS = 0x0,
  /** glTF numeric value for lines. */
  LINES = 0x1,
  /** glTF numeric value for line loop. */
  LINE_LOOP = 0x2,
  /** glTF numeric value for line strip. */
  LINE_STRIP = 0x3,
  /** glTF numeric value for triangles. */
  TRIANGLES = 0x4,
  /** glTF numeric value for triangle strip. */
  TRIANGLE_STRIP = 0x5,
  /** glTF numeric value for triangle fan. */
  TRIANGLE_FAN = 0x6,

  /** glTF numeric value for one. */
  ONE = 1,
  /** glTF numeric value for src alpha. */
  SRC_ALPHA = 0x0302,
  /** glTF numeric value for one minus src alpha. */
  ONE_MINUS_SRC_ALPHA = 0x0303,
  /** glTF numeric value for func add. */
  FUNC_ADD = 0x8006,

  /** glTF numeric value for linear. */
  LINEAR = 0x2601,
  /** glTF numeric value for nearest. */
  NEAREST = 0x2600,
  /** glTF numeric value for nearest mipmap nearest. */
  NEAREST_MIPMAP_NEAREST = 0x2700,
  /** glTF numeric value for linear mipmap nearest. */
  LINEAR_MIPMAP_NEAREST = 0x2701,
  /** glTF numeric value for nearest mipmap linear. */
  NEAREST_MIPMAP_LINEAR = 0x2702,
  /** glTF numeric value for linear mipmap linear. */
  LINEAR_MIPMAP_LINEAR = 0x2703,
  /** glTF numeric value for texture mag filter. */
  TEXTURE_MAG_FILTER = 0x2800,
  /** glTF numeric value for texture min filter. */
  TEXTURE_MIN_FILTER = 0x2801,
  /** glTF numeric value for texture wrap s. */
  TEXTURE_WRAP_S = 0x2802,
  /** glTF numeric value for texture wrap t. */
  TEXTURE_WRAP_T = 0x2803,
  /** glTF numeric value for repeat. */
  REPEAT = 0x2901,
  /** glTF numeric value for clamp to edge. */
  CLAMP_TO_EDGE = 0x812f,
  /** glTF numeric value for mirrored repeat. */
  MIRRORED_REPEAT = 0x8370,
  /** glTF numeric value for unpack flip y WebGL. */
  UNPACK_FLIP_Y_WEBGL = 0x9240
}
