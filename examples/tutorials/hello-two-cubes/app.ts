// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {source} from './wgsl';
import {vertexShader, fragmentShader} from './glsl';
import {Buffer} from '@luma.gl/core/api';
import {AnimationLoopTemplate, type AnimationProps, Model, CubeGeometry} from '@luma.gl/engine/api';
import {Matrix4} from '@math.gl/core/matrix';

/** Storage required for the matrix uniforms. */
const UNIFORM_BUFFER_SIZE = 4 * 16; // 4x4 matrix

/** Draw one model twice with distinct transforms. */
export default class App extends AnimationLoopTemplate {
  /** Cube geometry shared by all instances. */
  readonly cubeModel: Model;
  /** Transform for the left draw. */
  readonly leftBuffer: Buffer;
  /** Transform for the right draw. */
  readonly rightBuffer: Buffer;

  /** Create persistent GPU resources once. */
  constructor({device}: AnimationProps) {
    super();

    this.leftBuffer = device.createBuffer({
      id: 'uniforms-1',
      usage: Buffer.UNIFORM | Buffer.COPY_DST,
      byteLength: UNIFORM_BUFFER_SIZE
    });

    this.rightBuffer = device.createBuffer({
      id: 'uniforms-2',
      usage: Buffer.UNIFORM | Buffer.COPY_DST,
      byteLength: UNIFORM_BUFFER_SIZE
    });

    this.cubeModel = new Model(device, {
      id: 'cube',
      source,
      vs: vertexShader,
      fs: fragmentShader,
      geometry: new CubeGeometry({indices: false}),
      parameters: {
        depthWriteEnabled: true, // Fragment closest to the camera is rendered in front.
        depthCompare: 'less',
        depthFormat: 'depth24plus',
        cullMode: 'back' // Faces pointing away will be occluded by faces pointing toward the camera.
      },
      bindings: {
        app: this.leftBuffer
      }
    });
  }

  /** Release resources owned by this example. */
  override onFinalize() {
    this.cubeModel.destroy();
    this.leftBuffer.destroy();
    this.rightBuffer.destroy();
  }

  /** Encode one frame for the animation loop. */
  override onRender({device, aspect, time}: AnimationProps): void {
    const projectionMatrix = new Matrix4();
    const viewMatrix = new Matrix4();
    const modelViewProjectionMatrix = new Matrix4();

    const seconds = time / 1000;

    projectionMatrix.perspective({fovy: (2 * Math.PI) / 5, aspect, near: 1, far: 100.0});

    viewMatrix
      .identity()
      .translate([-2, 0, -7 / Math.min(aspect, 1)])
      .rotateAxis(1, [Math.sin(seconds), Math.cos(seconds), 0]);
    modelViewProjectionMatrix.copy(viewMatrix).multiplyLeft(projectionMatrix);
    this.leftBuffer.write(new Float32Array(modelViewProjectionMatrix));

    viewMatrix
      .identity()
      .translate([2, 0, -7 / Math.min(aspect, 1)])
      .rotateAxis(1, [Math.cos(seconds), Math.sin(seconds), 0]);
    modelViewProjectionMatrix.copy(viewMatrix).multiplyLeft(projectionMatrix);
    this.rightBuffer.write(new Float32Array(modelViewProjectionMatrix));

    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0.035, 0.055, 0.105, 1]});
    this.cubeModel.setBindings({app: this.leftBuffer});
    this.cubeModel.draw(renderPass);

    this.cubeModel.setBindings({app: this.rightBuffer});
    this.cubeModel.draw(renderPass);
    renderPass.end();
  }
}
