// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vs, fs} from './glsl';
import {AnimationLoopTemplate, type AnimationProps, Model} from '@luma.gl/engine/api';

export default class App extends AnimationLoopTemplate {
  readonly model: Model;

  constructor({device}: AnimationProps) {
    super();

    this.model = new Model(device, {
      source,
      vs,
      fs,
      vertexCount: 3
    });
  }

  override onRender({device}: AnimationProps): void {
    const renderPass = device.beginRenderPass({
      clearColor: [0.961, 0.961, 0.961, 1]
    });

    this.model.draw(renderPass);

    renderPass.end();
  }

  override onFinalize(): void {
    this.model.destroy();
  }
}
