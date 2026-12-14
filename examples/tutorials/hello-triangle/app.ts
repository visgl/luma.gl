// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vertexShader, fragmentShader} from './glsl';
import {AnimationLoopTemplate, type AnimationProps, Model} from '@luma.gl/engine/api';

/** Draw a triangle from its vertex indices. */
export default class App extends AnimationLoopTemplate {
  /** The reusable draw configuration. */
  readonly model: Model;

  /** Create persistent GPU resources once. */
  constructor({device}: AnimationProps) {
    super();

    this.model = new Model(device, {
      source,
      vs: vertexShader,
      fs: fragmentShader,
      vertexCount: 3
    });
  }

  /** Encode one frame for the animation loop. */
  override onRender({device}: AnimationProps): void {
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0.961, 0.961, 0.961, 1]});

    this.model.draw(renderPass);

    renderPass.end();
  }

  /** Release resources owned by this example. */
  override onFinalize(): void {
    this.model.destroy();
  }
}
