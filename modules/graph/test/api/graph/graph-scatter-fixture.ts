// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Model} from '@luma.gl/engine/api';
import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {
  GPUGraph,
  GPUData,
  GPUVector,
  GPURenderInputs,
  gpuRender,
  gpuExpression
} from '@luma.gl/graph/api';

export const ROW_COUNT = 4096;
export const USAGE = Buffer.STORAGE | Buffer.VERTEX | Buffer.COPY_SRC | Buffer.COPY_DST;

export function makeColumn(device: Device, partitions = 1) {
  return new GPUVector({
    name: 'column',
    type: 'data',
    format: 'float32',
    ownsData: true,
    data: Array.from(
      {length: partitions},
      (_, index) =>
        new GPUData({
          length: ROW_COUNT / partitions,
          format: 'float32',
          buffer: device.createBuffer({
            usage: USAGE,
            data: new Float32Array(ROW_COUNT / partitions).fill(index + 1)
          })
        })
    )
  });
}

export async function firstPixel(texture: Texture) {
  const buffer = texture.device.createBuffer({
    byteLength: 256,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width: 1, height: 1, depthOrArrayLayers: 1}, buffer);
    return Array.from((await buffer.readAsync()).subarray(0, 4));
  } finally {
    buffer.destroy();
  }
}

export function makeScatter(device: Device) {
  const graph = new GPUGraph({inputs: {values: {type: 'vector', format: 'float32'}}});
  const values = makeColumn(device);
  const output = device.createTexture({
    width: 64,
    height: 64,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  graph.add(gpuExpression, {output: 'colors', expression: 'values * 0.5'});
  graph.add(gpuRender, {
    id: 'points',
    reusable: true,
    vectors: ['colors'],
    createNodes: (resources, vectors) => {
      const colors = vectors['colors'].data[0];
      const source = resources.createDataView(colors.buffer, {
        format: 'float32',
        length: colors.length,
        byteOffset: colors.byteOffset,
        byteStride: colors.byteStride
      });
      const inputs = new GPURenderInputs({attributes: {colorValue: {source}}});
      const target = resources.importTexture(
        {id: 'scatter', width: 64, height: 64, format: 'rgba8unorm', usage: Texture.RENDER},
        output
      );
      return [
        {
          type: 'render',
          id: 'scatterplot',
          inputs,
          attachments: {colorAttachments: [resources.createTextureView(target)]},
          compile: () => {
            const model = new Model(device, {
              source: `struct VertexOutput { @builtin(position) position: vec4f, @location(0) color: f32 };
@vertex fn vertexMain(@builtin(vertex_index) index: u32, @location(0) colorValue: f32) -> VertexOutput {
  let point = vec2f(f32(index % 64u), f32(index / 64u));
  return VertexOutput(vec4f((point + 0.5) / 32.0 - 1.0, 0.0, 1.0), colorValue);
}
@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4f { return vec4f(input.color, 0.0, 0.0, 1.0); }`,
              vs: `#version 300 es
in float colorValue;
out float color;
void main() {
  vec2 point = vec2(gl_VertexID % 64, gl_VertexID / 64);
  gl_Position = vec4((point + 0.5) / 32.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  color = colorValue;
}`,
              fs: `#version 300 es
precision highp float;
in float color;
out vec4 result;
void main() { result = vec4(color,0.,0.,1.); }`,
              topology: 'point-list',
              vertexCount: ROW_COUNT,
              colorAttachmentFormats: ['rgba8unorm'],
              bufferLayout: inputs.bufferLayout,
              shaderLayout: {
                attributes: [{name: 'colorValue', location: 0, type: 'f32'}],
                bindings: []
              }
            });
            return {
              encode: context => {
                inputs.apply(model, context);
                model.draw(context.renderPass);
              },
              destroy: () => model.destroy()
            };
          }
        }
      ];
    }
  });
  return {graph, values, output};
}
