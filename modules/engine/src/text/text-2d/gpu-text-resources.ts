// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Resource, type Device, type ResourceProps} from '@luma.gl/core/api';
import {DynamicTexture} from '@luma.gl/graph/api';
import type {FontAtlas} from '../fonts/atlas/font-atlas';
import type {GPUTextData} from './gpu-text-data';

/** Construction properties for shared GPU text resources. */
export type GPUTextResourcesProps = ResourceProps & {
  /** Normalized font atlas shared by every prepared text batch. */
  fontAtlas: FontAtlas;
  /** Debug label used for shared GPU resources. */
  id?: string;
};

/**
 * Caller-owned GPU resources that may be shared by multiple text batches and renderers.
 *
 * @remarks
 * Destroy every borrowing {@link GPUTextData} and `TextRenderer` before destroying these
 * resources. A single instance uploads the atlas pages only once.
 */
export class GPUTextResources extends Resource {
  /** Device that owns the uploaded resources. */
  readonly device: Device;
  /** Renderer-independent atlas metrics and image pages. */
  readonly fontAtlas: FontAtlas;
  /** Shared GPU texture array containing every atlas page. */
  readonly atlasTexture: DynamicTexture;

  constructor(device: Device, props: GPUTextResourcesProps) {
    super();
    this.device = device;
    this.fontAtlas = props.fontAtlas;
    this.atlasTexture = new DynamicTexture(device, {
      owner: this,
      id: `${props.id || 'text'}-atlas`,
      dimension: '2d-array',
      // Interpolate distance fields between texels when glyphs are scaled or projected.
      sampler: {minFilter: 'linear', magFilter: 'linear'},
      data: [...props.fontAtlas.pages]
    });
    this._initializeOwner(props.owner);
  }
}
