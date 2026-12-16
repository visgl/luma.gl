// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Identifies a dynamic buffer without loading its implementation in command graphs. @internal */
export const dynamicBufferBrand = Symbol();

/** Identifies a dynamic texture before checking readiness and unwrapping it. @internal */
export const dynamicTextureBrand = Symbol();
