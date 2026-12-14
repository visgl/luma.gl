// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// Keep command graphs independent of the resource implementations they unwrap.
export const dynamicBufferBrand = Symbol();
export const dynamicTextureBrand = Symbol();
