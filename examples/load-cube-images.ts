// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {loadImageBitmap} from '@luma.gl/engine/api';

/** Start every face request together while the host's example path prefix is active. */
export async function loadCubeImages(name: string, extension: string) {
  const [positiveX, negativeX, positiveY, negativeY, positiveZ, negativeZ] = await Promise.all([
    loadImageBitmap(`${name}-posx.${extension}`),
    loadImageBitmap(`${name}-negx.${extension}`),
    loadImageBitmap(`${name}-posy.${extension}`),
    loadImageBitmap(`${name}-negy.${extension}`),
    loadImageBitmap(`${name}-posz.${extension}`),
    loadImageBitmap(`${name}-negz.${extension}`)
  ]);
  return {
    '+X': positiveX,
    '-X': negativeX,
    '+Y': positiveY,
    '-Y': negativeY,
    '+Z': positiveZ,
    '-Z': negativeZ
  };
}
