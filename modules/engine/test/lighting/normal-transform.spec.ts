// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Model} from '@luma.gl/engine/api';
import {normalTransform} from '@luma.gl/shaders/modules';

/** Generates the same numeric assertions in both shader languages. */
function checkNormalTransforms(matrix: string, vector: string): string {
  return `
    length(normalTransform_direction(${matrix}(
      ${vector}(2, 0, 0), ${vector}(0, 3, 0), ${vector}(0, 0, 4)
    ), ${vector}(1, 1, 1)) - ${vector}(12, 8, 6)) < 0.001 &&
    length(normalTransform_direction(${matrix}(
      ${vector}(-2, 0, 0), ${vector}(1, 3, 0), ${vector}(0, 0, 4)
    ), ${vector}(1, 1, 1)) - ${vector}(-12, 12, 6)) < 0.001 &&
    length(normalTransform_direction(${matrix}(
      ${vector}(2, 0, 0), ${vector}(0, 3, 0), ${vector}(0, 0, 0)
    ), ${vector}(1, 1, 1)) - ${vector}(0, 0, 6)) < 0.001`;
}

for (const getDevice of [getWebGLTestDevice, getWebGPUTestDevice]) {
  test(`normalTransform handles scale, mirrored shear and singular matrices (${getDevice.name})`, async context => {
    const device = await getDevice();
    if (!device) return context.skip('No rendering device');
    const texture = device.createTexture({
      width: 1,
      height: 1,
      format: 'rgba8unorm',
      usage: Texture.RENDER | Texture.COPY_SRC
    });
    const framebuffer = device.createFramebuffer({colorAttachments: [texture]});
    const readback = device.createBuffer({
      byteLength: 256,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    const model = new Model(device, {
      modules: [normalTransform],
      vertexCount: 3,
      colorAttachmentFormats: ['rgba8unorm'],
      source: /* wgsl */ `
        struct VertexOutput {
          @builtin(position) position: vec4f,
          @location(0) passed: f32,
        };
        @vertex fn vertexMain(@builtin(vertex_index) index: u32) -> VertexOutput {
          let positions = array<vec2f, 3>(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
          return VertexOutput(vec4f(positions[index], 0, 1),
            select(0.0, 1.0, ${checkNormalTransforms('mat3x3f', 'vec3f')}));
        }
        @fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f {
          return vec4f(0, input.passed, 0, 1);
        }`,
      vs: /* glsl */ `#version 300 es
        out float passed;
        void main() {
          vec2 positions[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
          gl_Position = vec4(positions[gl_VertexID], 0, 1);
          passed = ${checkNormalTransforms('mat3', 'vec3')} ? 1.0 : 0.0;
        }`,
      fs: /* glsl */ `#version 300 es
        precision highp float;
        in float passed;
        out vec4 color;
        void main() { color = vec4(0, passed, 0, 1); }`
    });
    try {
      const pass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0]});
      pass.setParameters({viewport: [0, 0, 1, 1]});
      expect(model.draw(pass)).toBe(true);
      pass.end();
      device.submit();
      texture.readBuffer({width: 1, height: 1}, readback);
      device.submit();
      expect(Array.from((await readback.readAsync()).slice(0, 4))).toEqual([0, 255, 0, 255]);
    } finally {
      model.destroy();
      readback.destroy();
      framebuffer.destroy();
      texture.destroy();
    }
  });
}
