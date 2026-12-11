// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Matrix4} from '@math.gl/core/matrix';

/** Compose PBR uniforms locally until the published engine exports getPBRProjectionProps. */
export function getPBRProjectionProps(
  modelMatrix: Matrix4,
  viewProjectionMatrix: Matrix4,
  camera: [number, number, number]
) {
  return {
    camera,
    modelMatrix,
    normalMatrix: new Matrix4(modelMatrix).invert().transpose(),
    modelViewProjectionMatrix: new Matrix4(viewProjectionMatrix).multiplyRight(modelMatrix)
  };
}
