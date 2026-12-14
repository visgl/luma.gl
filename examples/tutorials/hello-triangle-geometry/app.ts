// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vertexShader, fragmentShader} from './glsl';
import {Buffer} from '@luma.gl/core/api';
import {AnimationLoopTemplate, type AnimationProps, Model} from '@luma.gl/engine/api';

/** Interpolate colors from an interleaved vertex buffer. */
export default class App extends AnimationLoopTemplate {
  /** The reusable draw configuration. */
  readonly model: Model;
  /** Positions and colors stored in vertex order. */
  readonly interleavedBuffer: Buffer;

  /** Create persistent GPU resources once. */
  constructor({device}: AnimationProps) {
    super();

    // biome-ignore format: preserve layout
    const interleavedData = new Float32Array([
      // vertex 1: 2D positions XY,  colors RGB
      -0.5, -0.5,  1, 0, 0,
      // vertex 2: 2D positions XY,  colors RGB
      0.5, -0.5,  0, 1, 0,
      // vertex 3: 2D positions XY,  colors RGB
      0.0, 0.5,  0, 0, 1
    ]);
    this.interleavedBuffer = device.createBuffer(interleavedData);

    this.model = new Model(device, {
      id: 'triangle',
      source,
      vs: vertexShader,
      fs: fragmentShader,
      bufferLayout: [
        {
          name: 'vertexData',
          byteStride: 20,
          attributes: [
            {attribute: 'position', format: 'float32x2', byteOffset: 0},
            {attribute: 'color', format: 'float32x3', byteOffset: 8}
          ]
        }
      ],
      attributes: {
        vertexData: this.interleavedBuffer
      },
      vertexCount: 3
    });
  }

  /** Release resources owned by this example. */
  override onFinalize() {
    this.model.destroy();
    this.interleavedBuffer.destroy();
  }

  /** Encode one frame for the animation loop. */
  override onRender({device}: AnimationProps): void {
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0.961, 0.961, 0.961, 1]});
    this.model.draw(renderPass);
    renderPass.end();
  }
}
