// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, type Device, NumberArray, UniformStore} from '@luma.gl/core/api';
import {AnimationLoopTemplate, AnimationProps, Model} from '@luma.gl/engine/api';
import {GLSLShaderAssembler} from '@luma.gl/shaders/glsl';
import type {ShaderPlugin} from '@luma.gl/shaders/api';
import {ShaderInjectionInfoHtml} from './app-ui';

// Base vertex and fragment shader code
const vs = `\
#version 300 es

in vec2 position;

void main() {
  gl_Position = vec4(position, 0.0, 1.0);
  OFFSET_POSITION(gl_Position);
}
`;

const fs = `\
#version 300 es

uniform appUniforms {  
  vec3 color;
} app;

out vec4 fragColor;

void main() {
  fragColor = vec4(app.color, 1.0);
}
`;

const offsetLeftPlugin: ShaderPlugin = {
  name: 'offsetLeft',
  injections: [{stage: 'vertex', target: 'OFFSET_POSITION', glsl: 'position.x -= 0.5;'}]
};

const offsetRightPlugin: ShaderPlugin = {
  name: 'offsetRight',
  injections: [{stage: 'vertex', target: 'OFFSET_POSITION', glsl: 'position.x += 0.5;'}]
};

export default class AppAnimationLoopTemplate extends AnimationLoopTemplate {
  static info = ShaderInjectionInfoHtml;

  model1: Model;
  model2: Model;
  positionBuffer: Buffer;
  uniformBuffer1: Buffer;
  uniformBuffer2: Buffer;

  uniformStore: UniformStore<{
    app: {
      color: NumberArray;
    };
  }>;

  constructor({device}: AnimationProps) {
    super();

    if (device.type !== 'webgl') {
      throw new Error('This demo is only implemented for WebGL2');
    }

    const shaderAssembler = new GLSLShaderAssembler();
    shaderAssembler.addShaderInjectionTarget({
      name: 'OFFSET_POSITION',
      stage: 'vertex',
      glsl: {parameters: 'inout vec4 position'}
    });
    this.uniformStore = new UniformStore(device, {
      app: {
        uniformTypes: {
          color: 'vec3<f32>'
        }
      }
    });

    this.positionBuffer = device.createBuffer(new Float32Array([-0.3, -0.5, 0.3, -0.5, 0.0, 0.5]));

    this.uniformBuffer1 = this.uniformStore.createUniformBuffer('app', {
      app: {
        color: [1, 0.36, 0.22]
      }
    });

    this.uniformBuffer2 = this.uniformStore.createUniformBuffer('app', {
      app: {
        color: [0.12, 0.74, 1]
      }
    });

    this.model1 = this.createTriangle(
      device,
      shaderAssembler,
      offsetLeftPlugin,
      this.uniformBuffer1
    );
    this.model2 = this.createTriangle(
      device,
      shaderAssembler,
      offsetRightPlugin,
      this.uniformBuffer2
    );
  }

  /** Share the geometry and injection target while varying the offset plugin and color. */
  private createTriangle(
    device: Device,
    shaderAssembler: GLSLShaderAssembler,
    plugin: ShaderPlugin,
    colorBuffer: Buffer
  ): Model {
    return new Model(device, {
      vs,
      fs,
      shaderAssembler,
      plugins: [plugin],
      bufferLayout: [{name: 'position', format: 'float32x2'}],
      attributes: {position: this.positionBuffer},
      vertexCount: 3,
      bindings: {app: colorBuffer}
    });
  }

  onFinalize() {
    this.model1.destroy();
    this.model2.destroy();
    this.positionBuffer.destroy();
    this.uniformStore.destroy();
    this.uniformBuffer1.destroy();
    this.uniformBuffer2.destroy();
  }

  onRender({device}: AnimationProps) {
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0.014, 0.024, 0.052, 1]});
    this.model1.draw(renderPass);
    this.model2.draw(renderPass);
    renderPass.end();
  }
}
