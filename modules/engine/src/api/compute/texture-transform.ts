// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  Device,
  Framebuffer,
  RenderPassProps,
  Resource,
  type ResourceProps,
  Texture
} from '@luma.gl/core/api';
import {getPassthroughFS} from '@luma.gl/shaders';
import {
  GPUVectorModel,
  type GPUVectorModelProps,
  type GPUVectorModelInputs
} from '../model/gpu-vector-model';
import {uid} from '../utils/uid';

/**
 * Properties for creating a {@link TextureTransform}
 */
export type TextureTransformProps = Omit<GPUVectorModelProps, 'fs'> &
  ResourceProps & {
    /** Borrowed contiguous vectors mapped to vertex-buffer layout names. */
    inputVectors?: GPUVectorModelInputs;
    fs?: GPUVectorModelProps['fs']; // override as optional
    targetTexture: Texture;
    targetTextureChannels: 1 | 2 | 3 | 4;
    targetTextureVarying: string;
  };

const FS_OUTPUT_VARIABLE = 'transform_output';

/**
 * Creates a pipeline for texture→texture transforms.
 * @deprecated
 */
export class TextureTransform extends Resource {
  readonly device: Device;
  readonly model: GPUVectorModel;
  private readonly targetTexture: Texture;
  private readonly framebuffer: Framebuffer;

  constructor(device: Device, props: TextureTransformProps) {
    super();
    this.device = device;
    const {
      owner,
      inputVectors,
      targetTexture,
      targetTextureChannels,
      targetTextureVarying,
      ...modelProps
    } = props;
    this.targetTexture = targetTexture;

    try {
      this.model = this.adopt(
        new GPUVectorModel(this.device, {
          ...modelProps,
          id: modelProps.id || uid('texture-transform-model'),
          fs:
            modelProps.fs ||
            getPassthroughFS({
              input: targetTextureVarying,
              inputChannels: targetTextureChannels,
              output: FS_OUTPUT_VARIABLE
            })
        })
      );

      // The caller reads the output of one draw.
      this.model._canSkipDraws = false;

      if (inputVectors) this.model.setGPUVectors(inputVectors, {count: 'vertex'});
      this.framebuffer = device.createFramebuffer({
        owner: this,
        id: 'transform-framebuffer',
        width: targetTexture.width,
        height: targetTexture.height,
        colorAttachments: [targetTexture]
      });
      this._initializeOwner(owner);
    } catch (error) {
      this.destroy();
      throw error;
    }
    Object.seal(this);
  }

  /** Renders one transform pass and submits it to the device. */
  run(options?: RenderPassProps & {inputVectors?: GPUVectorModelInputs}): void {
    const {inputVectors, ...renderPassProps} = options ?? {};
    if (inputVectors) this.model.setGPUVectors(inputVectors, {count: 'vertex'});
    const renderPass = this.device.beginRenderPass({
      framebuffer: this.framebuffer,
      ...renderPassProps
    });
    try {
      this.model.draw(renderPass);
    } finally {
      renderPass.end();
    }
    this.device.submit();
  }

  /** Returns the borrowed output texture. */
  getTargetTexture(): Texture {
    return this.targetTexture;
  }

  /** Returns the framebuffer owned by this transform. */
  getFramebuffer(): Framebuffer {
    return this.framebuffer;
  }
}
