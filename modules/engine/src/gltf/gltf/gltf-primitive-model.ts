// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer, RenderPass, RenderPipelineParameters} from '@luma.gl/core/api';
import {Matrix4} from '@math.gl/core/matrix';
import type {NumericArray} from '@math.gl/core/types';
import {Model} from '@luma.gl/engine/api';
import type {ScenegraphBounds, ScenegraphNode} from '@luma.gl/engine/scenegraph';

/** Resolves glTF winding for built-in and application-owned scenegraph draw loops. */
export class GLTFPrimitiveModel extends Model {
  /** Live path to the mesh node for rigid triangles or to the skeleton root for skinned triangles. */
  windingPath?: readonly ScenegraphNode[];
  /** Orientation of the local instance matrices. Every row in this draw has the same sign. */
  instanceMirrored = false;
  /** A shared rigid model gets its current world transform from the caller’s projection uniforms. */
  useDrawMatrix = false;
  /** Local bounds of the source batch, shared by all draws split for winding. */
  windingBatchBounds?: ScenegraphBounds;

  private mirrored = false;
  private baseline?: RenderPipelineParameters;
  private reflectedParameters?: RenderPipelineParameters;

  /** Whether this primitive uses a joint palette to deform its vertices. */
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

  /** Reverse the caller’s front-face convention while preserving its other pipeline parameters. */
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
        const drawMirrored = new Matrix4(matrix as NumericArray).determinant() < 0;
        mirrored = mirrored !== drawMirrored;
      }
    } else {
      // Determinant signs compose without multiplying matrices. Two reflections cancel.
      for (const node of this.windingPath) {
        if (node.matrix.determinant() < 0) mirrored = !mirrored;
      }
    }
    if (this.mirrored !== mirrored) {
      this.mirrored = mirrored;
      // WebGL applies frontFace per draw. WebGPU includes it in the cached pipeline state.
      if (this.device.type !== 'webgl') this._setPipelineNeedsUpdate('front face');
    }
  }
}
