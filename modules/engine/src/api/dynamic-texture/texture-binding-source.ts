// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// Compatibility export; resource conveniences are owned by core/dynamic.
export {
  type _TextureBindingLayout as TextureBindingLayout,
  type _TextureBindingSource as TextureBindingSource,
  _isTextureBindingSource as isTextureBindingSource,
  _isTextureBindingLayout as isTextureBindingLayout,
  _getTextureBindingLayout as getTextureBindingLayout
} from '@luma.gl/graph/api';
