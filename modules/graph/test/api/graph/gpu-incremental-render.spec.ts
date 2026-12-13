// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUData, GPUIncrementalExecution, GPURenderInputs} from '@luma.gl/graph/api';
import {Model} from '@luma.gl/engine/api';
import {captureGraphWork} from './graph-performance';

/** Allocate one borrowed intensity per vertex of a full-screen triangle. */
function makeValues(device: Device, value: number) {
  return new GPUData({
    format: 'float32',
    length: 3,
    buffer: device.createBuffer({
      data: new Float32Array([value, value, value]),
      usage: Buffer.COPY_SRC | Buffer.COPY_DST
    })
  });
}

/** Sample the red channel after the ordered draw completes. */
async function readRed(texture: Texture) {
  const buffer = texture.device.createBuffer({
    byteLength: 256,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width: 1, height: 1}, buffer);
    return (await buffer.readAsync())[0];
  } finally {
    buffer.destroy();
  }
}

for (const [backend, getDevice] of [
  ['webgpu', getWebGPUTestDevice],
  ['webgl', getWebGLTestDevice]
] as const) {
  test(
    backend + ' renders cached GPU batches to rotating targets without rerunning unchanged chunks',
    async ({skip}) => {
      const device: Device | null | undefined = await getDevice();
      if (!device) return skip();
      const targets = [0, 1].map(() =>
        device.createTexture({
          format: 'rgba8unorm',
          width: 4,
          height: 4,
          usage: Texture.RENDER | Texture.COPY_SRC
        })
      );
      let target = targets[0];
      const first = {id: 'first', revision: 0, data: makeValues(device, 0)};
      const last = {id: 'last', revision: 0, data: makeValues(device, 1)};
      const execution = new GPUIncrementalExecution<GPUData<'float32'>, GPUData<'float32'>>(
        device,
        {
          createPartial(data, {graph, createData}) {
            const partial = createData('float32', data.length);
            graph.add({
              id: 'cache',
              command: 'copyRows',
              source: graph.importGPUData('input', data),
              destination: graph.importGPUData('partial', partial)
            });
            return partial;
          },
          merge(partials, graph) {
            const view = graph.createTextureView(
              graph.importTexture(
                {id: 'target', width: 4, height: 4, format: 'rgba8unorm', usage: Texture.RENDER},
                target
              )
            );
            for (const [index, partial] of partials.entries()) {
              const inputs = new GPURenderInputs({
                attributes: {intensity: {source: graph.importGPUData('color-' + index, partial)}}
              });
              graph.addRenderPass({
                id: 'draw-' + index,
                inputs,
                attachments: {colorAttachments: [view]},
                compile: () => {
                  const model = new Model(device, {
                    vertexCount: 3,
                    colorAttachmentFormats: ['rgba8unorm'],
                    bufferLayout: inputs.bufferLayout,
                    shaderLayout: {
                      attributes: [{name: 'intensity', location: 0, type: 'f32'}],
                      bindings: []
                    },
                    source: `struct VertexOutput { @builtin(position) position:vec4f, @location(0) value:f32 }
@vertex fn vertexMain(@builtin(vertex_index) index:u32,@location(0) intensity:f32)->VertexOutput {
 let points=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 return VertexOutput(vec4f(points[index],0,1),intensity);
}
@fragment fn fragmentMain(input:VertexOutput)->@location(0) vec4f {return vec4f(input.value,0,0,1);}`,
                    vs: `#version 300 es
in float intensity;
out float value;
void main(){vec2 points[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.)); gl_Position=vec4(points[gl_VertexID],0.,1.);value=intensity;}`,
                    fs: `#version 300 es
precision highp float;
in float value;
out vec4 color;
void main(){color=vec4(value,0.,0.,1.);}`
                  });
                  return {
                    getRenderPassProps: () => ({clearColor: false}),
                    encode: context => {
                      inputs.apply(model, context);
                      model.draw(context.renderPass);
                    },
                    destroy: () => model.destroy()
                  };
                }
              });
            }
          }
        }
      );
      try {
        const batches = [first, last];
        expect(execution.update(batches).computedBatchIds).toEqual(['first', 'last']);
        expect(await readRed(target)).toBe(255);
        target = targets[1];
        const redraw = await captureGraphWork(device, () => execution.update(batches, 0, 1));
        expect(redraw.result).toMatchObject({
          mergeOnly: true,
          computedBatchIds: [],
          batchNodeCount: 0,
          mergeNodeCount: 2,
          cachedByteLength: 24
        });
        expect(redraw.counts.copyCommands).toBe(0);
        expect(redraw.counts.draws).toBe(2);
        expect(await readRed(target)).toBe(255);
        const unchanged = await captureGraphWork(device, () => execution.update(batches, 0, 1));
        expect(unchanged.counts).toMatchObject({
          draws: 0,
          commandCompilations: 0,
          submissions: 0,
          bufferAllocations: 0
        });
        last.data.buffer.write(new Float32Array([0, 0, 0]));
        last.revision++;
        expect(execution.update(batches, 0, 1).computedBatchIds).toEqual(['last']);
        expect(await readRed(target)).toBe(0);
        expect(await readRed(targets[0])).toBe(255);
      } finally {
        execution.destroy();
        for (const texture of targets) texture.destroy();
        first.data.destroy();
        last.data.destroy();
      }
    }
  );
}
