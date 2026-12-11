// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vs, fs} from './glsl';
import type {NumberArray, VariableShaderType} from '@luma.gl/core/api';
import {Texture, UniformStore} from '@luma.gl/core/api';
import type {AnimationProps} from '@luma.gl/engine/api';
import {AnimationLoopTemplate, Model, CubeGeometry, loadImageBitmap} from '@luma.gl/engine/api';
import {DynamicTexture} from '@luma.gl/graph/api';
import {Matrix4} from '@math.gl/core/matrix';

type AppUniforms = {
  modelViewProjectionMatrix: NumberArray;
};

const app: {uniformTypes: Record<keyof AppUniforms, VariableShaderType>} = {
  uniformTypes: {
    modelViewProjectionMatrix: 'mat4x4<f32>'
  }
};

const eyePosition = [0, 0, 4];

export default class App extends AnimationLoopTemplate {
  readonly modelViewProjectionMatrix = new Matrix4();
  readonly viewMatrix = new Matrix4().lookAt({eye: eyePosition});
  readonly model: Model;
  readonly texture: DynamicTexture;
  readonly uniformStore: UniformStore<{app: AppUniforms}>;

  constructor({device}: AnimationProps) {
    super();
    this.uniformStore = new UniformStore(device, {app});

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
      vs,
      fs,
      geometry: new CubeGeometry({indices: false}),
      bindings: {
        app: this.uniformStore.getManagedUniformBuffer('app'),
        uTexture: this.texture
      },
      parameters: {
        depthWriteEnabled: true,
        depthCompare: 'less-equal'
      }
    });
  }

  override onFinalize() {
    this.model.destroy();
    this.uniformStore.destroy();
    this.texture.destroy();
  }

  override onRender({device, aspect, time}: AnimationProps) {
    this.modelViewProjectionMatrix
      .perspective({fovy: Math.PI / 3, aspect})
      .multiplyRight(this.viewMatrix)
      .rotateX(0.45 + 0.15 * Math.sin(time / 1000))
      .rotateY(0.65 + time * 0.00045);

    this.uniformStore.setUniforms({
      app: {modelViewProjectionMatrix: this.modelViewProjectionMatrix}
    });

    const renderPass = device.beginRenderPass({
      clearColor: [0.035, 0.055, 0.105, 1],
      clearDepth: 1
    });
    this.model.draw(renderPass);
    renderPass.end();
  }
}
