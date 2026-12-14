// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vertexShader, fragmentShader} from './glsl';
import {Texture} from '@luma.gl/core/api';
import type {AnimationProps} from '@luma.gl/engine/api';
import {
  AnimationLoopTemplate,
  Model,
  CubeGeometry,
  ShaderInputs,
  loadImageBitmap
} from '@luma.gl/engine/api';
import {DynamicTexture} from '@luma.gl/graph/api';
import {Matrix4} from '@math.gl/core/matrix';

/** Camera position in world space. */
const eyePosition = [0, 0, 4];

/** Animate a textured cube with a matrix uniform. */
export default class App extends AnimationLoopTemplate {
  /** Transform from cube coordinates to clip space. */
  readonly modelViewProjectionMatrix = new Matrix4();
  /** World-to-camera transform. */
  readonly viewMatrix = new Matrix4().lookAt({eye: eyePosition});
  /** The reusable draw configuration. */
  readonly model: Model;
  /** Image sampled on each face. */
  readonly texture: DynamicTexture;
  /** Model-managed uniforms keyed by the shader block name. */
  readonly shaderInputs = new ShaderInputs<{app: {modelViewProjectionMatrix: Matrix4}}>({
    app: {name: 'app', uniformTypes: {modelViewProjectionMatrix: 'mat4x4<f32>'}}
  });

  /** Create persistent GPU resources once. */
  constructor({device}: AnimationProps) {
    super();

    this.texture = new DynamicTexture(device, {
      usage: Texture.TEXTURE | Texture.RENDER_ATTACHMENT | Texture.COPY_DST,
      data: loadImageBitmap('vis-logo.png'),
      mipmaps: true,
      sampler: {
        minFilter: 'linear',
        magFilter: 'linear',
        mipmapFilter: 'linear'
      }
    });

    this.model = new Model(device, {
      id: 'rotating-cube',
      source,
      vs: vertexShader,
      fs: fragmentShader,
      geometry: new CubeGeometry({indices: false}),
      shaderInputs: this.shaderInputs,
      bindings: {
        uTexture: this.texture
      },
      parameters: {
        depthWriteEnabled: true,
        depthCompare: 'less-equal'
      }
    });
  }

  /** Release resources owned by this example. */
  override onFinalize() {
    this.model.destroy();
    this.texture.destroy();
  }

  /** Encode one frame for the animation loop. */
  override onRender({device, aspect, time}: AnimationProps) {
    this.modelViewProjectionMatrix
      .perspective({fovy: Math.PI / 3, aspect})
      .multiplyRight(this.viewMatrix)
      .rotateX(0.45 + 0.15 * Math.sin(time / 1000))
      .rotateY(0.65 + time * 0.00045);

    this.shaderInputs.setProps({
      app: {modelViewProjectionMatrix: this.modelViewProjectionMatrix}
    });

    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({
      framebuffer,
      clearColor: [0.035, 0.055, 0.105, 1],
      clearDepth: 1
    });
    this.model.draw(renderPass);
    renderPass.end();
  }
}
