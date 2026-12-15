// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Texture, type Device} from '@luma.gl/core/api';
import {Model} from '@luma.gl/engine';
import type {GPUVector} from '@luma.gl/graph/api';

/** Map each physical partition back into the same projected grid. */
function makeSource(side: number, offset: number, columns: boolean) {
  return `
@group(0) @binding(0) var<storage,read> heights:array<f32>;
struct Vertex {
 @builtin(position) position:vec4f,
 @location(0) color:vec3f,
 @location(1) local:vec2f
};
@vertex fn vertexMain(@builtin(vertex_index) corner:u32,@builtin(instance_index) index:u32)->Vertex{
 let corners=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1));
 let local=corners[corner];
 let globalIndex=index+${offset}u;
 let grid=vec2f(f32(globalIndex%${side}u),f32(globalIndex/${side}u))*2.0/${side - 1}.0-1.0;
 let amplitude=clamp(heights[index],-1.5,1.5);
 let size=${Math.max(0.002, 0.68 / side)};
 let center=vec2f((grid.x-grid.y)*0.47,-(grid.x+grid.y)*0.27);
 let elevation=${columns ? 'mix(-0.3,amplitude*0.32,local.y*0.5+0.5)' : 'amplitude*0.32+local.y*size*1.7'};
 let position=center+vec2f(size*local.x,elevation);
 let hue=mix(vec3f(0.45,0.29,1),vec3f(0.02,0.79,0.93),smoothstep(-1.,0.3,amplitude));
 let color=mix(hue,vec3f(0.80,1,0.68),smoothstep(0.1,1.,amplitude));
 return Vertex(vec4f(position,0.,1.),color,local);
}
@fragment fn fragmentMain(input:Vertex)->@location(0) vec4f{
 return ${columns ? 'vec4f(input.color*(0.28+0.72*pow(input.local.y*0.5+0.5,4.)),1.)' : 'vec4f(input.color,1.-smoothstep(0.6,1.,length(input.local)))'};
}`;
}

/** Display the original texture directly. */
const IMAGE_SOURCE = `
@group(0) @binding(0) var image:texture_2d<f32>;
@vertex fn vertexMain(@builtin(vertex_index) index:u32)->@builtin(position) vec4f{
 return vec4f(array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3))[index],0,1);
}
@fragment fn fragmentMain(@builtin(position) point:vec4f)->@location(0) vec4f{
 let pixel=vec2i(point.xy/vec2f(1100,660)*vec2f(textureDimensions(image)));
 return textureLoad(image,pixel,0);
}`;

/** Submit presentation separately from the reported execution. */
export function renderField(
  device: Device,
  value: GPUVector | Texture,
  side: number,
  columns: boolean,
  framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer()
) {
  if (!framebuffer) return;
  const encoder = device.createCommandEncoder();
  const models: Model[] = [];
  try {
    const pass = encoder.beginRenderPass({
      framebuffer,
      clearColor: [0.029, 0.049, 0.087, 1],
      clearDepth: 1
    });
    if (value instanceof Texture) {
      models.push(
        new Model(device, {
          source: IMAGE_SOURCE,
          vertexCount: 3,
          topology: 'triangle-list',
          shaderLayout: {
            attributes: [],
            bindings: [
              {
                name: 'image',
                location: 0,
                group: 0,
                type: 'texture',
                viewDimension: '2d',
                sampleType: 'float'
              }
            ]
          },
          graphOutputs: {bindings: {image: value}}
        })
      );
    } else {
      let offset = 0;
      for (const chunk of value.data) {
        models.push(
          new Model(device, {
            source: makeSource(side, offset, columns),
            vertexCount: 6,
            instanceCount: chunk.length,
            isInstanced: true,
            topology: 'triangle-list',
            shaderLayout: {
              attributes: [],
              bindings: [{name: 'heights', type: 'read-only-storage', location: 0, group: 0}]
            },
            graphOutputs: {bindings: {heights: chunk}},
            parameters: {
              depthCompare: 'always',
              depthWriteEnabled: false,
              blend: true,
              blendColorSrcFactor: 'src-alpha',
              blendColorDstFactor: 'one-minus-src-alpha',
              blendAlphaSrcFactor: 'one',
              blendAlphaDstFactor: 'one-minus-src-alpha'
            }
          })
        );
        offset += chunk.length;
      }
    }
    for (const model of models) model.draw(pass);
    pass.end();
    device.submit(encoder.finish());
  } finally {
    encoder.destroy();
    for (const model of models) model.destroy();
  }
}
