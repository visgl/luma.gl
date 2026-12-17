// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {pbrMaterial} from './pbr-material';
import {pbrProjection} from './pbr-projection';

/**
 * PBR for renderers that provide surface and camera inputs directly.
 * Use in place of pbrMaterial so shader inputs omit the unused projection buffer.
 */
export const pbrMaterialExplicitSurface = {
  ...pbrMaterial,
  dependencies: pbrMaterial.dependencies.filter(module => module !== pbrProjection),
  defines: {...pbrMaterial.defines, PBR_USE_EXPLICIT_SURFACE: true}
} as const;
