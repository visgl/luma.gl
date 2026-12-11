// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vs, fs} from './glsl';
import {Buffer} from '@luma.gl/core/api';
import {AnimationLoopTemplate, type AnimationProps, Model, CubeGeometry} from '@luma.gl/engine/api';
import {Matrix4} from '@math.gl/core/matrix';

const X_COUNT = 4;
const Y_COUNT = 4;
const NUMBER_OF_INSTANCES = X_COUNT * Y_COUNT;
const MATRIX_SIZE = 4 * 4 * 4; // 4x4 (x4 bytes) matrix
const UNIFORM_BUFFER_SIZE = NUMBER_OF_INSTANCES * MATRIX_SIZE; // 4x4 (x4 bytes) matrix

export default class App extends AnimationLoopTemplate {
  readonly matrices = new Float32Array(NUMBER_OF_INSTANCES * 16);
  readonly cubeModel: Model;
  readonly uniformBuffer: Buffer;

  constructor({device}: AnimationProps) {
    super();

    this.uniformBuffer = device.createBuffer({
      id: 'uniforms',
      usage: Buffer.UNIFORM | Buffer.COPY_DST,
      byteLength: UNIFORM_BUFFER_SIZE
    });

    this.cubeModel = new Model(device, {
      id: 'cube',
      source,
      vs,
      fs,
      geometry: new CubeGeometry({indices: false}),
      instanceCount: NUMBER_OF_INSTANCES,
      parameters: {
        depthWriteEnabled: true, // Fragment closest to the camera is rendered in front.
        depthCompare: 'less',
        depthFormat: 'depth24plus',
        cullMode: 'back' // Faces pointing away will be occluded by faces pointing toward the camera.
      },
      bindings: {
        app: this.uniformBuffer
      }
    });
  }

  override onFinalize(): void {
    this.uniformBuffer.destroy();
    this.cubeModel.destroy();
  }

  override onRender({device, aspect, time}: AnimationProps) {
    const projection = new Matrix4().perspective({fovy: Math.PI / 3, aspect});
    const transform = new Matrix4();
    for (let index = 0; index < NUMBER_OF_INSTANCES; index++) {
      const column = index % X_COUNT;
      const row = Math.floor(index / X_COUNT);
      const phase = time / 1000 + (column + row) * 0.65;
      transform
        .copy(projection)
        .translate([(column - 1.5) * 3.4, (row - 1.5) * 3.4, -14 / Math.min(aspect, 1)])
        .rotateX(0.45 + Math.sin(phase) * 0.4)
        .rotateY(phase);
      this.matrices.set(transform, index * 16);
    }
    this.uniformBuffer.write(this.matrices);

    const renderPass = device.beginRenderPass({clearColor: [0.035, 0.055, 0.105, 1]});
    this.cubeModel.draw(renderPass);
    renderPass.end();
  }
}
