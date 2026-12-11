// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Texture} from '@luma.gl/core/api';
import {prepareWebGPUVertexUpload} from '@luma.gl/core/webgpu/vertex-upload';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Geometry, makeInterleavedGeometry, Model} from '@luma.gl/engine/api';
import {expect, test} from 'vitest';

test.for([
  'standalone attribute',
  'interleaved geometry'
] as const)('WebGPU renders widened normalized RGB from %s with opaque alpha', async (uploadType, context) => {
  const device = await getWebGPUTestDevice();
  if (!device) return context.skip('WebGPU unavailable');

  const color = new Uint8Array([255, 0, 0, 255, 0, 0, 255, 0, 0]);
  const upload =
    uploadType === 'standalone attribute'
      ? prepareWebGPUVertexUpload(color, {format: 'unorm8x3-webgl', byteStride: 3, byteOffset: 0})
      : undefined;
  using colorBuffer = upload && device.createBuffer({data: upload.data, usage: Buffer.VERTEX});
  const vertexInput = upload
    ? {
        attributes: {color: colorBuffer!},
        bufferLayout: [
          {name: 'color', byteStride: upload.layout.byteStride, format: upload.layout.format}
        ]
      }
    : {
        geometry: makeInterleavedGeometry(
          new Geometry({
            topology: 'triangle-list',
            vertexCount: 3,
            attributes: {color: {value: color, size: 3, normalized: true}}
          }),
          {padThreeComponentVertexFormats: true}
        )
      };
  using target = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
  });
  using framebuffer = device.createFramebuffer({colorAttachments: [target]});
  using readback = device.createBuffer({byteLength: 256, usage: Buffer.COPY_DST | Buffer.MAP_READ});
  using model = new Model(device, {
    vertexCount: 3,
    vertexEntryPoint: 'vertexMain',
    fragmentEntryPoint: 'fragmentMain',
    colorAttachmentFormats: ['rgba8unorm'],
    parameters: {depthWriteEnabled: false},
    ...vertexInput,
    source: `
struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) color: vec4f
}

@vertex fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @location(0) color: vec4f
) -> VertexOutput {
  let positions = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  return VertexOutput(vec4f(positions[vertexIndex], 0.0, 1.0), color);
}

@fragment fn fragmentMain(inputs: VertexOutput) -> @location(0) vec4f {
  return inputs.color;
}`
  });
  const pass = device.beginRenderPass({
    framebuffer,
    clearColor: [0, 0, 0, 0],
    parameters: {viewport: [0, 0, 1, 1]}
  });
  try {
    expect(model.draw(pass)).toBe(true);
  } finally {
    pass.end();
  }
  device.submit();
  target.readBuffer({width: 1, height: 1}, readback);
  expect(Array.from((await readback.readAsync()).slice(0, 4))).toEqual([255, 0, 0, 255]);
});
