// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer, RenderPass, RenderPipelineParameters} from '@luma.gl/core/api';
import {Matrix4} from '@math.gl/core/matrix';
import type {NumericArray} from '@math.gl/core/types';
import {Model} from '@luma.gl/engine/api';
import type {ScenegraphNode} from '@luma.gl/engine/scenegraph';

/** Resolves glTF winding for built-in and application-owned scenegraph draw loops. */
export class GLTFPrimitiveModel extends Model {
  windingPath?: readonly ScenegraphNode[];
  instanceMirrored = false;
  useDrawMatrix = false;
  private mirrored = false;
  private baseline?: RenderPipelineParameters;
  private reflectedParameters?: RenderPipelineParameters;

  get usesSkin(): boolean {
    return Boolean(this.props.defines['HAS_SKIN']);
  }

  override draw(pass: RenderPass, options?: Parameters<Model['draw']>[1]): boolean {
    this.updateWinding();
    return super.draw(pass, options);
  }

  override drawIndirect(pass: RenderPass, buffer: Buffer, byteOffset = 0): boolean {
    this.updateWinding();
    return super.drawIndirect(pass, buffer, byteOffset);
  }

  protected override _getDrawParameters(): RenderPipelineParameters {
    if (!this.mirrored) return this.parameters;
    if (this.baseline !== this.parameters || !this.reflectedParameters) {
      this.baseline = this.parameters;
      this.reflectedParameters = {
        ...this.parameters,
        frontFace: this.parameters.frontFace === 'cw' ? 'ccw' : 'cw'
      };
    }
    return this.reflectedParameters;
  }

  private updateWinding(): void {
    if (!this.windingPath) return;
    let mirrored = this.instanceMirrored;
    if (this.useDrawMatrix) {
      const matrix = this.shaderInputs.getUniformValues()['pbrProjection']?.['modelMatrix'];
      if (matrix && typeof matrix === 'object' && 'length' in matrix && matrix.length === 16) {
        mirrored = mirrored !== new Matrix4(matrix as NumericArray).determinant() < 0;
      }
    } else {
      for (const node of this.windingPath) {
        if (node.matrix.determinant() < 0) mirrored = !mirrored;
      }
    }
    if (this.mirrored !== mirrored) {
      this.mirrored = mirrored;
      if (this.device.type !== 'webgl') this._setPipelineNeedsUpdate('front face');
    }
  }
}
