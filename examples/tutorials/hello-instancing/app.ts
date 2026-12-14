// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vertexShader, fragmentShader} from './glsl';
import {Buffer} from '@luma.gl/core/api';
import {AnimationLoopTemplate, type AnimationProps, Model} from '@luma.gl/engine/api';

/** Draw four triangles with per-instance attributes. */
export default class App extends AnimationLoopTemplate {
  /** The reusable draw configuration. */
  readonly model: Model;
  /** Triangle vertices shared by all instances. */
  readonly positionBuffer: Buffer;
  /** One color per triangle. */
  readonly colorBuffer: Buffer;
  /** One translation per triangle. */
  readonly offsetBuffer: Buffer;

  /** Create persistent GPU resources once. */
  constructor({device}: AnimationProps) {
    super();

    this.positionBuffer = device.createBuffer(new Float32Array([-0.2, -0.2, 0.2, -0.2, 0.0, 0.2]));
    this.colorBuffer = device.createBuffer(
      new Float32Array([1, 0.38, 0.33, 0.19, 0.84, 0.77, 0.4, 0.56, 1, 1, 0.72, 0.25])
    );
    this.offsetBuffer = device.createBuffer(
      new Float32Array([0.5, 0.5, -0.5, 0.5, 0.5, -0.5, -0.5, -0.5])
    );

    this.model = new Model(device, {
      source,
      vs: vertexShader,
      fs: fragmentShader,
      bufferLayout: [
        {name: 'position', format: 'float32x2'},
        {name: 'instanceColor', format: 'float32x3', stepMode: 'instance'},
        {name: 'instanceOffset', format: 'float32x2', stepMode: 'instance'}
      ],
      attributes: {
        position: this.positionBuffer,
        instanceColor: this.colorBuffer,
        instanceOffset: this.offsetBuffer
      },
      vertexCount: 3,
      instanceCount: 4
    });
  }

  /** Release resources owned by this example. */
  override onFinalize() {
    this.model.destroy();
    this.positionBuffer.destroy();
    this.colorBuffer.destroy();
    this.offsetBuffer.destroy();
  }

  /** Encode one frame for the animation loop. */
  override onRender({device}: AnimationProps) {
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0.035, 0.055, 0.105, 1]});
    this.model.draw(renderPass);
    renderPass.end();
  }
}
