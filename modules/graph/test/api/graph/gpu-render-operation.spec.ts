// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {
  addSceneCapturePass,
  gpuModel,
  gpuScenePass,
  Model,
  type GPUModelProps
} from '@luma.gl/engine/api';
import {gpuEffectStack, sepiaEffect} from '@luma.gl/engine/effects';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  GPUCommandGraph,
  type GPUGraphRenderPassAttachments,
  type GPUCommandGraphRenderNode
} from '../../../src/api/graph/commands/gpu-command-graph';
import {
  GPURenderOperation,
  type GPURenderOperationResources
} from '../../../src/api/graph/operations/gpu-render-operation';
import {createTransientView} from '../../../src/api/graph/utils/graph-data-view-utils';
import {GPURenderInputs} from '../../../src/api/graph/execution/gpu-render-inputs';
import {GPUGraph} from '../../../src/api/graph/gpu-graph';
import {GPUGraphCompiler} from '../../../src/api/graph/compiler/gpu-graph-compiler';
import {
  GPUData,
  GPUVector,
  gpuUpload,
  gpuExpression,
  createDrawOperation
} from '@luma.gl/graph/api';

/** Full-screen geometry shared by the light and scene passes. */
const triangle = `@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let positions = array<vec2<f32>, 3>(vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  return vec4(positions[index], 0.5, 1.0);
}`;

/** Orthographic light looking along the view axis. A near occluder covers the left half. */
function makeShadowScene(
  graph: GPURenderOperationResources,
  attachments: GPUGraphRenderPassAttachments
): GPUCommandGraphRenderNode<unknown>[] {
  const shadow = graph.createTextureView(
    graph.createTransientTexture({
      id: 'light-depth',
      width: 4,
      height: 4,
      format: 'depth32float',
      usage: Texture.RENDER | Texture.SAMPLE
    })
  );
  const inputs = new GPURenderInputs({textures: {lightDepth: {source: shadow}}});
  return [
    {
      type: 'render',
      id: 'shadow',
      attachments: {colorAttachments: [], depthStencilAttachment: shadow},
      compile: ({device}) => {
        const model = new Model(device, {
          source:
            triangle +
            `
 @fragment fn fragmentMain(@builtin(position) position:vec4f)->@builtin(frag_depth) f32 {
   if (position.x>=2.0) { discard; }
   return 0.25;
 }`,
          vertexCount: 3,
          colorAttachmentFormats: [],
          depthStencilAttachmentFormat: 'depth32float',
          parameters: {depthWriteEnabled: true, depthCompare: 'always'}
        });
        return {
          getRenderPassProps: () => ({clearDepth: 1}),
          encode: ({renderPass}) => {
            model.draw(renderPass);
          },
          destroy: () => model.destroy()
        };
      }
    },
    {
      type: 'render',
      id: 'scene',
      inputs,
      attachments,
      compile: ({device}) => {
        const model = new Model(device, {
          source:
            triangle +
            `
 @group(0) @binding(0) var lightDepth:texture_depth_2d;
 @fragment fn fragmentMain(@builtin(position) position:vec4f)->@location(0) vec4f {
   let occluded=position.z>textureLoad(lightDepth,vec2i(position.xy),0);
   return select(vec4f(0,1,0,1),vec4f(1,0,0,1),occluded);
 }`,
          vertexCount: 3,
          colorAttachmentFormats: ['rgba8unorm'],
          depthStencilAttachmentFormat: 'depth24plus',
          parameters: {depthWriteEnabled: true, depthCompare: 'less', sampleCount: 4},
          shaderLayout: {
            attributes: [],
            bindings: [
              {name: 'lightDepth', type: 'texture', group: 0, location: 0, sampleType: 'depth'}
            ]
          }
        });
        return {
          getRenderPassProps: () => ({clearDepth: 1, clearColor: [0, 0, 1, 1]}),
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

/** Draw directly or resolve a multisampled scene before presentation. */
function makeOperation(
  output: Texture,
  destroy: () => void,
  multisample = false
): GPURenderOperation {
  return new GPURenderOperation({
    id: 'two-passes',
    createNodes: graph => {
      const temporary = graph.createTransientTexture({
        id: 'temporary',
        format: 'rgba8unorm',
        width: 4,
        height: 4,
        usage: Texture.RENDER | Texture.SAMPLE
      });
      const target = graph.importTexture(
        {
          id: 'output',
          format: 'rgba8unorm',
          width: 4,
          height: 4,
          usage: Texture.RENDER | Texture.COPY_SRC
        },
        output
      );
      const temporaryView = graph.createTextureView(temporary);
      const inputs = new GPURenderInputs({textures: {image: {source: temporaryView}}});
      const attachments = multisample
        ? {
            colorAttachments: [
              graph.createTextureView(
                graph.createTransientTexture({
                  id: 'scene-color',
                  width: 4,
                  height: 4,
                  samples: 4,
                  format: 'rgba8unorm',
                  usage: Texture.RENDER
                })
              )
            ],
            depthStencilAttachment: graph.createTextureView(
              graph.createTransientTexture({
                id: 'scene-depth',
                width: 4,
                height: 4,
                samples: 4,
                format: 'depth24plus',
                usage: Texture.RENDER
              })
            )
          }
        : {colorAttachments: [temporaryView]};
      return [
        {
          type: 'render',
          id: 'clear',
          attachments,
          compile: () => ({
            getRenderPassProps: () => ({clearColor: [1, 0, 0, 1]}),
            encode: () => {}
          })
        },
        ...(multisample ? makeShadowScene(graph, attachments) : []),
        ...(multisample
          ? [
              {
                type: 'render' as const,
                id: 'overlay',
                attachments: {...attachments, resolveTargets: [temporaryView]},
                compile: () => ({
                  getRenderPassProps: () => ({
                    clearColor: false as const,
                    clearDepth: false as const
                  }),
                  encode: () => {}
                })
              }
            ]
          : []),
        {
          type: 'render',
          id: 'sample',
          inputs,
          attachments: {colorAttachments: [graph.createTextureView(target)]},
          compile: ({device}) => {
            const model = new Model(device, {
              source: `@group(0) @binding(0) var image: texture_2d<f32>;
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let positions = array<vec2<f32>, 3>(vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  return vec4(positions[index], 0.0, 1.0);
}
@fragment fn fragmentMain(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  return textureLoad(image, vec2<i32>(position.xy), 0);
}`,
              vs: `#version 300 es
void main() {
  vec2 positions[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.));
  gl_Position = vec4(positions[gl_VertexID], 0., 1.);
}`,
              fs: `#version 300 es
precision highp float;
uniform sampler2D image;
out vec4 color;
void main() { color = texelFetch(image, ivec2(gl_FragCoord.xy), 0); }`,
              vertexCount: 3,
              colorAttachmentFormats: ['rgba8unorm'],
              shaderLayout: {
                attributes: [],
                bindings: [
                  {name: 'image', type: 'texture', group: 0, location: 0, sampleType: 'float'}
                ]
              }
            });
            return {
              encode: context => {
                inputs.apply(model, context);
                model.draw(context.renderPass);
              },
              destroy: () => {
                model.destroy();
                destroy();
              }
            };
          }
        }
      ];
    }
  });
}

function makeTarget(device: Device): Texture {
  return device.createTexture({
    format: 'rgba8unorm',
    width: 4,
    height: 4,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
}

/** Read a pixel in the first row, accounting for the padded copy layout. */
async function readFirstPixel(texture: Texture, column = 0): Promise<number[]> {
  const layout = texture.computeMemoryLayout({width: 4, height: 4});
  const buffer = texture.device.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    texture.readBuffer({width: 4, height: 4}, buffer);
    return Array.from(new Uint8Array(await buffer.readAsync()).slice(column * 4, column * 4 + 4));
  } finally {
    buffer.destroy();
  }
}

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  it(`reuses compiled GPUGraph render passes across frames on ${backend}`, async ({skip}) => {
    const device: Device | null | undefined = await getDevice();
    if (!device) return skip();
    const output = makeTarget(device);
    const destroy = vi.fn();
    const operation = makeOperation(output, destroy);
    const program = new GPUGraph();
    program.add(operation);
    const compilation = new GPUGraphCompiler(device).compile(program);
    const compiled = compilation.graph.compile();
    try {
      expect(compilation.lowering.nodes.map(node => node.nodeId)).toEqual(['clear', 'sample']);
      for (let frame = 0; frame < 2; frame++) {
        const encoder = device.createCommandEncoder();
        try {
          compiled.encode(encoder, {parameters: undefined});
          device.submit(encoder.finish());
          expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
          expect(destroy).not.toHaveBeenCalled();
        } finally {
          encoder.destroy();
        }
      }
    } finally {
      compiled.destroy();
      output.destroy();
    }
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it(`runs a compiled render-only GPUGraph on ${backend}`, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const output = makeTarget(device);
    const graph = new GPUGraph();
    graph.add(makeOperation(output, vi.fn()));
    const compiled = graph.compile(device, {outputs: []});
    try {
      await compiled.run({});
      expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
    } finally {
      compiled.destroy();
      output.destroy();
    }
  });
}

it('rejects sampled WebGL subresource views instead of silently sampling the full texture', async ({
  skip
}) => {
  const device = await getWebGLTestDevice();
  if (!device) return skip();
  for (const props of [
    {baseMipLevel: 1, mipLevelCount: 1},
    {baseMipLevel: 0, mipLevelCount: 1}
  ]) {
    const graph = new GPUGraph();
    graph.add(
      new GPURenderOperation({
        id: 'mip',
        createNodes: resources => {
          const texture = resources.createTransientTexture({
            id: 'texture',
            format: 'rgba8unorm',
            width: 4,
            height: 4,
            mipLevels: 2,
            usage: Texture.SAMPLE | Texture.RENDER
          });
          return [
            {
              type: 'render',
              id: 'sample-mip',
              resources: [{texture: resources.createTextureView(texture, props), usage: 'sampled'}],
              compile: () => ({encode: () => {}})
            }
          ];
        }
      })
    );
    expect(() => new GPUGraphCompiler(device).compile(graph)).toThrow(/full-resource view/);
  }
});

const colorShader = {
  source: `struct VertexOutput { @builtin(position) position: vec4<f32>, @location(0) color: f32 };
@vertex fn vertexMain(@builtin(vertex_index) index: u32, @location(0) colorValue: f32) -> VertexOutput {
  let positions = array<vec2<f32>, 3>(vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  var output: VertexOutput;
  output.position = vec4(positions[index], 0.0, 1.0);
  output.color = colorValue;
  return output;
}
@fragment fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> { return vec4(input.color, 0.0, 0.0, 1.0); }`,
  vs: `#version 300 es
in float colorValue;
out float color;
void main() { vec2 positions[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.));
gl_Position = vec4(positions[gl_VertexID], 0., 1.); color = colorValue; }`,
  fs: `#version 300 es
precision highp float;
in float color;
out vec4 result;
void main() { result = vec4(color, 0., 0., 1.); }`,
  shaderLayout: {
    attributes: [{name: 'colorValue', location: 0, type: 'f32'}],
    bindings: []
  }
} satisfies GPUModelProps;
const colorModel = gpuModel(colorShader);

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  it(`draws a computed attribute into a named texture on ${backend}`, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'intensity',
      format: 'float32',
      data: new Float32Array([0.5, 0.5, 0.5])
    });
    graph.add(gpuExpression, {output: 'colors', expression: 'intensity * 2'});
    graph.add(colorModel, {
      id: 'native-color',
      attributes: {colorValue: {source: 'colors'}},
      draw: {vertexCount: 3},
      colors: [{output: 'result', format: 'rgba8unorm', extent: {width: 4, height: 4}}]
    });
    const compiled = graph.compile<{result: Texture}>(device, {outputs: ['result']});
    const output = makeTarget(device);
    try {
      const {report} = await compiled.runWithReport({}, {outputTargets: {result: output}});
      expect(report.cpuReadbackCount).toBe(0);
      expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
    } finally {
      compiled.destroy();
      expect(output.destroyed).toBe(false);
      output.destroy();
    }
  });

  it(`draws from expression results in order on ${backend}`, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const output = makeTarget(device);
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'intensity',
      format: 'float32',
      data: new Float32Array([0.5, 0.5, 0.5])
    });
    graph.add(gpuExpression, {output: 'colors', expression: 'intensity * 2'});
    graph.add(
      new GPURenderOperation({
        id: 'draw-colors',
        vectors: ['colors'],
        createNodes: (resources, vectors) => {
          const colors = vectors['colors'].data[0];
          expect(colors.format).toBe('float32');
          const inputs = new GPURenderInputs({
            attributes: {
              colorValue: {
                source: resources.createDataView(colors.buffer, {...colors, format: 'float32'})
              }
            }
          });
          const texture = resources.importTexture(
            {id: 'target', format: 'rgba8unorm', width: 4, height: 4, usage: Texture.RENDER},
            output
          );
          return [
            {
              type: 'render',
              id: 'draw',
              inputs,
              attachments: {colorAttachments: [resources.createTextureView(texture)]},
              compile: () => {
                return Model.createRenderExecutable(device, inputs, {
                  ...colorShader,
                  vertexCount: 3,
                  colorAttachmentFormats: ['rgba8unorm']
                });
              }
            }
          ];
        }
      })
    );
    const compiled = graph.compile(device, {outputs: []});
    try {
      const {report} = await compiled.runWithReport({});
      expect(report.cpuReadbackCount).toBe(0);
      expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
    } finally {
      compiled.destroy();
      output.destroy();
    }
  });
}

it('binds a graph storage buffer in a WebGPU render pass', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const output = makeTarget(device);
  const storageData = new Float32Array(68);
  storageData.set([1, 0, 0, 1], 64);
  const values = device.createBuffer({data: storageData, usage: Buffer.STORAGE});
  const operation = new GPURenderOperation({
    id: 'storage-render',
    createNodes: graph => {
      const source = graph.importBuffer(
        {id: 'values', byteLength: storageData.byteLength, usage: Buffer.STORAGE},
        values
      );
      const target = graph.importTexture(
        {
          id: 'output',
          width: 4,
          height: 4,
          format: 'rgba8unorm',
          usage: Texture.RENDER | Texture.COPY_SRC
        },
        output
      );
      const inputs = new GPURenderInputs({
        storage: {colors: {source, access: 'read', byteOffset: 256, byteLength: 16}}
      });
      return [
        {
          type: 'render',
          id: 'storage-draw',
          inputs,
          attachments: {colorAttachments: [graph.createTextureView(target)]},
          compile: () => {
            const model = new Model(device, {
              source: `@group(0) @binding(0) var<storage, read> colors: array<vec4<f32>>;
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let positions = array<vec2<f32>, 3>(vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  return vec4(positions[index], 0.0, 1.0);
}
@fragment fn fragmentMain() -> @location(0) vec4<f32> { return colors[0]; }`,
              vertexCount: 3,
              colorAttachmentFormats: ['rgba8unorm'],
              shaderLayout: {
                attributes: [],
                bindings: [{name: 'colors', type: 'read-only-storage', group: 0, location: 0}]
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
  try {
    const program = new GPUGraph();
    program.add(operation);
    const compiled = new GPUGraphCompiler(device).compile(program).graph.compile();
    try {
      const encoder = device.createCommandEncoder();
      compiled.encode(encoder, {parameters: undefined});
      device.submit(encoder.finish());
      expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
    } finally {
      compiled.destroy();
    }
  } finally {
    values.destroy();
    output.destroy();
  }
});

it('renders packed attributes with a two-byte field offset on WebGPU', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const output = makeTarget(device);
  const data = new Uint8Array([
    99, 99, 0, 0, 99, 99, 255, 0, 99, 99, 0, 255, 99, 99, 0, 255, 99, 99, 255, 0, 99, 99, 255, 255
  ]);
  const buffer = device.createBuffer({data, usage: Buffer.VERTEX});
  const graph = new GPUCommandGraph(device);
  const source = graph.importBuffer(
    {id: 'packed', byteLength: data.byteLength, usage: Buffer.VERTEX},
    buffer
  );
  const view = graph.createDataView(source, {
    format: 'unorm8x2',
    length: 6,
    byteOffset: 2,
    byteStride: 4
  });
  const inputs = new GPURenderInputs({attributes: {position: {source: view}}});
  const target = graph.importTexture(
    {
      id: 'packed-output',
      width: 4,
      height: 4,
      format: 'rgba8unorm',
      usage: Texture.RENDER | Texture.COPY_SRC
    },
    output
  );
  graph.addRenderPass({
    id: 'packed-draw',
    inputs,
    attachments: {colorAttachments: [graph.createTextureView(target)]},
    compile: () => {
      const model = new Model(device, {
        source: `@vertex fn vertexMain(@location(0) position: vec2<f32>) -> @builtin(position) vec4<f32> { return vec4(position * 2. - 1., 0., 1.); }
@fragment fn fragmentMain() -> @location(0) vec4<f32> { return vec4(1., 0., 0., 1.); }`,
        vertexCount: 6,
        bufferLayout: inputs.bufferLayout,
        shaderLayout: {
          attributes: [{name: 'position', location: 0, type: 'vec2<f32>'}],
          bindings: []
        },
        colorAttachmentFormats: ['rgba8unorm']
      });
      return {
        encode: context => {
          inputs.apply(model, context);
          model.draw(context.renderPass);
        },
        destroy: () => model.destroy()
      };
    }
  });
  const compiled = graph.compile();
  try {
    const encoder = device.createCommandEncoder();
    compiled.encode(encoder, {parameters: undefined});
    device.submit(encoder.finish());
    expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
  } finally {
    compiled.destroy();
    buffer.destroy();
    output.destroy();
  }
});

it('rejects feedback, duplicate attachments and format mismatches while preserving disjoint layers', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const layers = graph.createTransientTexture({
    id: 'layers',
    format: 'rgba8unorm',
    width: 4,
    height: 4,
    depth: 2,
    dimension: '2d-array',
    usage: Texture.RENDER | Texture.SAMPLE
  });
  const layer = (baseArrayLayer: number) =>
    graph.createTextureView(layers, {dimension: '2d', baseArrayLayer, arrayLayerCount: 1});
  const color = layer(0);
  const depth = graph.createTextureView(
    graph.createTransientTexture({
      id: 'depth',
      width: 4,
      height: 4,
      format: 'depth24plus',
      usage: Texture.RENDER
    })
  );
  const compile = () => ({encode: () => {}});
  expect(() =>
    graph.addRenderPass({
      id: 'feedback',
      attachments: {colorAttachments: [color]},
      inputs: new GPURenderInputs({textures: {previous: {source: layer(0)}}}),
      compile
    })
  ).toThrow(/feedback.*layers.*sampled/);
  expect(() =>
    graph.addRenderPass({
      id: 'duplicate',
      attachments: {colorAttachments: [color, layer(0)]},
      compile
    })
  ).toThrow(/duplicate.*layers/);
  expect(() =>
    graph.addRenderPass({id: 'wrong-color', attachments: {colorAttachments: [depth]}, compile})
  ).toThrow(/color format/);
  expect(() =>
    graph.addRenderPass({
      id: 'wrong-depth',
      attachments: {colorAttachments: [], depthStencilAttachment: color},
      compile
    })
  ).toThrow(/depth\/stencil format/);
  expect(() =>
    graph.addRenderPass({
      id: 'wrong-aspect',
      attachments: {
        colorAttachments: [],
        depthStencilAttachment: graph.createTextureView(depth.texture, {aspect: 'stencil-only'})
      },
      compile
    })
  ).toThrow(/attachment aspects/);
  graph.addRenderPass({
    id: 'separate',
    attachments: {colorAttachments: [color], depthStencilAttachment: depth},
    resources: [{texture: layer(1), usage: 'sampled'}],
    compile
  });
  graph.compile().destroy();
});

it('allows prepare to copy into an attachment before a load pass', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const descriptor = {format: 'rgba8unorm' as const, width: 4, height: 4};
  const source = graph.createTransientTexture({
    ...descriptor,
    id: 'source',
    usage: Texture.COPY_SRC
  });
  const target = graph.createTransientTexture({
    ...descriptor,
    id: 'target',
    usage: Texture.RENDER | Texture.COPY_DST
  });
  graph.addRenderPass({
    id: 'load',
    attachments: {colorAttachments: [graph.createTextureView(target)]},
    resources: [
      {texture: source, usage: 'copy-source'},
      {texture: target, usage: 'copy-destination'}
    ],
    compile: () => ({
      prepare: ({commandEncoder, getTexture}) => {
        commandEncoder.copyTextureToTexture({
          sourceTexture: getTexture(source),
          destinationTexture: getTexture(target),
          width: 4,
          height: 4
        });
      },
      getRenderPassProps: () => ({clearColor: false}),
      encode: () => {}
    })
  });
  const executable = graph.compile();
  const encoder = device.createCommandEncoder();
  try {
    executable.encode(encoder, {parameters: undefined});
    device.submit(encoder.finish());
  } finally {
    encoder.destroy();
    executable.destroy();
  }
});

it('checks sampled depth against the read-only flag on each encoding', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph<boolean>(device);
  const depth = graph.createTextureView(
    graph.createTransientTexture({
      id: 'depth',
      width: 4,
      height: 4,
      format: 'depth32float',
      usage: Texture.RENDER | Texture.SAMPLE
    })
  );
  graph.addRenderPass({
    id: 'sample-depth',
    attachments: {colorAttachments: [], depthStencilAttachment: depth},
    inputs: new GPURenderInputs({textures: {previous: {source: depth}}}),
    compile: () => ({
      getRenderPassProps: ({parameters}) => ({depthReadOnly: parameters}),
      encode: () => {}
    })
  });
  const executable = graph.compile();
  const encoder = device.createCommandEncoder();
  try {
    executable.encode(encoder, {parameters: true});
    expect(() => executable.encode(encoder, {parameters: false})).toThrow(
      /sample-depth.*read-only/
    );
    device.submit(encoder.finish());
  } finally {
    encoder.destroy();
    executable.destroy();
  }
});

it('retires shared framebuffers when the default frame texture changes', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const frame = graph.importFrameTexture({
    id: 'output',
    format: 'rgba8unorm',
    width: 4,
    height: 4,
    usage: Texture.RENDER
  });
  const color = graph.createTextureView(frame);
  for (const id of ['scene', 'overlay']) {
    graph.addRenderPass({
      id,
      attachments: {colorAttachments: [color]},
      compile: () => ({encode: () => {}})
    });
  }
  const executable = graph.compile();
  const targets = [makeTarget(device), makeTarget(device)];
  const active = device.statsManager.getStats('Resource Counts').get('Framebuffers Active');
  const baseline = active.count;
  try {
    for (const [frameId, texture] of targets.entries()) {
      const encoder = device.createCommandEncoder();
      try {
        executable.encode(encoder, {
          parameters: undefined,
          frameTextures: {output: {frameId, texture}}
        });
        device.submit(encoder.finish());
      } finally {
        encoder.destroy();
      }
      expect(active.count).toBe(baseline + 1);
      expect(targets[0].view.destroyed).toBe(false);
    }
  } finally {
    executable.destroy();
    for (const texture of targets) texture.destroy();
  }
  expect(active.count).toBe(baseline);
});

it('samples a shadow map in a multisampled scene, preserves color on load and presents the resolve', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const output = makeTarget(device);
  const program = new GPUGraph();
  program.add(makeOperation(output, () => {}, true));
  const compilation = new GPUGraphCompiler(device).compile(program);
  const executable = compilation.graph.compile();
  const framebuffer = vi.spyOn(device, 'createFramebuffer');
  try {
    for (let frame = 0; frame < 2; frame++) {
      const encoder = device.createCommandEncoder();
      try {
        executable.encode(encoder, {parameters: undefined});
        device.submit(encoder.finish());
        expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
      } finally {
        encoder.destroy();
      }
    }
    expect(await readFirstPixel(output, 3)).toEqual([0, 255, 0, 255]);
    expect(framebuffer).toHaveBeenCalledTimes(3);
  } finally {
    framebuffer.mockRestore();
    executable.destroy();
    output.destroy();
  }
});

it('draws indexed geometry with the second packed graph record', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.add(gpuUpload, {output: 'colors', format: 'float32', data: new Float32Array([1, 1, 1])});
  graph.add(gpuUpload, {output: 'elements', format: 'uint32', data: new Uint32Array([0, 1, 2])});
  graph.add(gpuUpload, {
    output: 'records',
    format: 'uint32',
    data: new Uint32Array([0, 0, 0, 0, 0, 3, 1, 0, 0, 0])
  });
  graph.add(colorModel, {
    id: 'indexed',
    attributes: {colorValue: {source: 'colors'}},
    indices: 'elements',
    indirect: {source: 'records', type: 'draw-indexed', index: 1},
    colors: [{output: 'result', format: 'rgba8unorm', extent: {width: 4, height: 4}}]
  });
  const compiled = graph.compile<{result: Texture}>(device, {outputs: ['result']});
  const output = makeTarget(device);
  try {
    await compiled.run({}, {outputTargets: {result: output}});
    expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
  } finally {
    compiled.destroy();
    output.destroy();
  }
});

it('preserves byte offsets and stride and rejects implicit chunk packing', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUGraph();
  graph.addInput('values', {type: 'vector', format: 'float32'});
  const source = {source: 'values'};
  const draw = {vertexCount: 3};
  graph.add(gpuUpload, {output: 'scale', format: 'float32', data: new Float32Array([0.5])});
  const scaledModel = gpuModel({
    source:
      '@group(0) @binding(0) var<storage, read> factors: array<f32>;\n' +
      colorShader.source.replace(
        'output.color = colorValue;',
        'output.color = colorValue * factors[0];'
      ),
    shaderLayout: {
      attributes: colorShader.shaderLayout.attributes,
      bindings: [{name: 'factors', group: 0, location: 0, type: 'read-only-storage'}]
    }
  });
  graph.add(scaledModel, {
    id: 'draw-strided',
    storage: {factors: {source: 'scale', access: 'read'}},
    attributes: {colorValue: source},
    draw,
    colors: [{output: 'result', format: 'rgba8unorm', extent: {width: 4, height: 4}}]
  });
  source.source = 'changed-after-add';
  draw.vertexCount = 0;
  const compiled = graph.compile<{result: Texture}>(device, {outputs: ['result']});
  const output = makeTarget(device);
  const makeValues = (lengths: number[]) =>
    new GPUVector({
      name: 'values',
      type: 'data',
      format: 'float32',
      ownsData: true,
      data: lengths.map(
        length =>
          new GPUData({
            buffer: device.createBuffer({
              data: new Float32Array([0, 1, 0, 1, 0, 1]),
              usage: Buffer.VERTEX | Buffer.STORAGE
            }),
            format: 'float32',
            byteOffset: 4,
            byteStride: 8,
            length
          })
      )
    });
  const single = makeValues([3]);
  const multiple = makeValues([1, 2]);
  try {
    await compiled.run({inputs: {values: single}, outputTargets: {result: output}});
    expect(await readFirstPixel(output)).toEqual([128, 0, 0, 255]);
    await expect(
      compiled.run({inputs: {values: multiple}, outputTargets: {result: output}})
    ).rejects.toThrow();
  } finally {
    compiled.destroy();
    single.destroy();
    multiple.destroy();
    output.destroy();
  }
});

it('bounds direct draws by the declared attribute views even with a larger buffer', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const buffer = graph.createTransientBuffer({id: 'values', usage: Buffer.VERTEX, byteLength: 64});
  const source = graph.createDataView(buffer, {format: 'float32', length: 2, byteOffset: 4});
  const output = graph.createTextureView(
    graph.createTransientTexture({
      id: 'color',
      format: 'rgba8unorm',
      width: 4,
      height: 4,
      usage: Texture.RENDER
    })
  );
  for (const stepMode of ['vertex', 'instance'] as const) {
    expect(() =>
      graph.add(colorModel, {
        id: stepMode,
        attributes: {colorValue: {source, stepMode}},
        colors: [{output}],
        draw: stepMode === 'vertex' ? {vertexCount: 3} : {vertexCount: 1, instanceCount: 3}
      })
    ).toThrow();
  }
});

it('rejects invalid count and indirect record layouts before encoding', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const output = graph.createTextureView(
    graph.createTransientTexture({
      id: 'color',
      format: 'rgba8unorm',
      width: 4,
      height: 4,
      usage: Texture.RENDER
    })
  );
  const buffer = graph.createTransientBuffer({
    id: 'indirect',
    usage: Buffer.INDIRECT,
    byteLength: 16
  });
  const instanceCount = graph.createDataView(buffer, {format: 'uint32', length: 1, byteOffset: 4});
  const props = {id: 'invalid', colors: [{output}]};
  try {
    expect(() => graph.add(colorModel, {...props, draw: {vertexCount: -1}})).toThrow();
    expect(() => graph.add(colorModel, {...props, draw: {indexCount: 3}})).toThrow();
    expect(() =>
      graph.add(colorModel, {
        ...props,
        indirect: {type: 'draw', buffer, byteOffset: 4, instanceCount}
      })
    ).toThrow();
  } finally {
    graph.destroy();
  }
});

it('keeps an imperative model and borrowed resources usable after graph destruction', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const values = device.createBuffer({data: new Float32Array([1, 1, 1]), usage: Buffer.VERTEX});
  const output = makeTarget(device);
  const framebuffer = device.createFramebuffer({width: 4, height: 4, colorAttachments: [output]});
  const model = new Model(device, {
    ...colorShader,
    vertexCount: 3,
    colorAttachmentFormats: ['rgba8unorm'],
    bufferLayout: [{name: 'colorValue', format: 'float32'}],
    attributes: {colorValue: values}
  });
  const graph = new GPUCommandGraph(device);
  const source = graph.importBuffer({id: 'values', usage: Buffer.VERTEX, byteLength: 12}, values);
  const target = graph.createTextureView(
    graph.importTexture(
      {id: 'color', format: 'rgba8unorm', width: 4, height: 4, usage: Texture.RENDER},
      output
    )
  );
  graph.add(colorModel, {
    id: 'native',
    attributes: {
      colorValue: {source: graph.createDataView(source, {format: 'float32', length: 3})}
    },
    draw: {vertexCount: 3},
    colors: [{output: target}]
  });
  addSceneCapturePass(
    graph,
    {
      name: 'imperative',
      target: 'color',
      pass: {clearColor: false},
      prepare: encoder => model.predraw(encoder),
      draw: pass => model.draw(pass)
    },
    {targets: {color: {colorAttachments: [target]}}, resources: [{buffer: source, usage: 'vertex'}]}
  );
  const compiled = graph.compile();
  try {
    try {
      compiled.encode(device.commandEncoder, {parameters: undefined});
      device.submit();
      expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
    } finally {
      compiled.destroy();
    }
    expect(values.destroyed).toBe(false);
    expect(output.destroyed).toBe(false);
    model.predraw(device.commandEncoder);
    const pass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 1]});
    try {
      expect(model.draw(pass)).toBe(true);
    } finally {
      pass.end();
    }
    device.submit();
    expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
  } finally {
    model.destroy();
    framebuffer.destroy();
    output.destroy();
    values.destroy();
  }
});

it('binds the requested uint16 index range and checks replacement index types', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const indices = device.createBuffer({
    data: new Uint16Array([0, 0, 0, 0, 1, 2]),
    usage: Buffer.INDEX
  });
  const wrong = device.createBuffer({data: new Uint32Array([0, 1, 2]), usage: Buffer.INDEX});
  const values = device.createBuffer({data: new Float32Array([1, 1, 1]), usage: Buffer.VERTEX});
  const output = makeTarget(device);
  const target = graph.importTexture(
    {id: 'pixels', width: 4, height: 4, format: 'rgba8unorm', usage: Texture.RENDER},
    output
  );
  const elements = graph.importBuffer(
    {id: 'elements', byteLength: 12, usage: Buffer.INDEX},
    indices
  );
  const colors = graph.importBuffer({id: 'values', byteLength: 12, usage: Buffer.VERTEX}, values);
  graph.add(colorModel, {
    id: 'indexed-range',
    attributes: {
      colorValue: {source: graph.createDataView(colors, {format: 'float32', length: 3})}
    },
    indices: graph.createDataView(elements, {format: 'uint16', length: 3, byteOffset: 6}),
    draw: {indexCount: 3},
    colors: [{output: graph.createTextureView(target)}]
  });
  const compiled = graph.compile();
  try {
    compiled.encode(device.commandEncoder, {parameters: undefined});
    device.submit();
    expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
    const discarded = device.createCommandEncoder();
    try {
      expect(() =>
        compiled.encode(discarded, {parameters: undefined, buffers: {elements: wrong}})
      ).toThrow();
    } finally {
      discarded.destroy();
    }
  } finally {
    compiled.destroy();
    indices.destroy();
    wrong.destroy();
    values.destroy();
    output.destroy();
  }
});

it('loads existing WebGPU colors alongside cleared attachments', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const targets = [makeTarget(device), makeTarget(device)];
  const [first, second] = targets.map((texture, index) =>
    graph.createTextureView(
      graph.importTexture(
        {id: 'target-' + index, width: 4, height: 4, format: 'rgba8unorm', usage: Texture.RENDER},
        texture
      )
    )
  );
  const model = gpuModel({
    source:
      triangle +
      `
struct Colors { @location(0) first: vec4f, @location(1) second: vec4f }
@fragment fn fragmentMain() -> Colors { return Colors(vec4f(0), vec4f(0)); }`,
    topology: 'triangle-list'
  });
  graph.add(model, {
    id: 'initialize',
    draw: {vertexCount: 0},
    colors: [
      {output: first, clear: [1, 0, 0, 1]},
      {output: second, clear: [0, 0, 1, 1]}
    ]
  });
  graph.add(model, {
    id: 'mixed',
    draw: {vertexCount: 0},
    colors: [
      {output: first, clear: false},
      {output: second, clear: [0, 1, 0, 1]}
    ]
  });
  graph.add(model, {
    id: 'load',
    draw: {vertexCount: 0},
    colors: [
      {output: first, clear: false},
      {output: second, clear: false}
    ]
  });
  const compiled = graph.compile();
  try {
    compiled.encode(device.commandEncoder, {parameters: undefined});
    device.submit();
    expect(await readFirstPixel(targets[0])).toEqual([255, 0, 0, 255]);
    expect(await readFirstPixel(targets[1])).toEqual([0, 255, 0, 255]);
  } finally {
    compiled.destroy();
    for (const target of targets) target.destroy();
  }
});

for (const indices of ['elements', 'computed']) {
  it(`checks WebGL indexed draws with ${indices} as the index stream`, async ({skip}) => {
    const device = await getWebGLTestDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {output: 'colors', format: 'float32', data: new Float32Array([1, 1, 1])});
    graph.add(gpuUpload, {output: 'elements', format: 'uint32', data: new Uint32Array([0, 1, 2])});
    if (indices === 'computed')
      graph.add(gpuExpression, {output: 'computed', expression: 'elements'});
    graph.add(colorModel, {
      id: 'indexed',
      attributes: {colorValue: {source: 'colors'}},
      indices,
      draw: {indexCount: 3},
      colors: [{output: 'result', format: 'rgba8unorm', extent: {width: 4, height: 4}}]
    });
    const compiled = graph.compile<{result: Texture}>(device, {outputs: ['result']});
    const output = makeTarget(device);
    try {
      const result = compiled.run({}, {outputTargets: {result: output}});
      if (indices === 'computed') {
        await expect(result).rejects.toThrow();
      } else {
        await result;
        expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
      }
    } finally {
      compiled.destroy();
      output.destroy();
    }
  });
}

it('retains uint16 index width for transient element streams', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const indices = createTransientView(graph, 'indices', 'uint16', 4, Buffer.INDEX | Buffer.STORAGE);
  expect(indices.buffer.indexType).toBe('uint16');
  expect(new GPURenderInputs({indices}).indices).toBe(indices);
});

// A second model covers only the right half. Both draws must share their attachment.
const rightModel = gpuModel({
  ...colorShader,
  source: colorShader.source.replace(
    'return vec4(input.color',
    'if (input.position.x < 2.0) { discard; } return vec4(input.color'
  ),
  fs: colorShader.fs.replace('result = vec4', 'if (gl_FragCoord.x < 2.0) discard; result = vec4')
});

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  it(`composes a computed scene with a native effect stack on ${backend}`, async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph();
    graph.add(gpuUpload, {
      output: 'values',
      format: 'float32',
      data: new Float32Array([0.5, 0.5, 0.5])
    });
    graph.add(gpuExpression, {output: 'bright', expression: 'values * 2'});
    const stream = {source: 'bright'};
    graph.add(gpuScenePass, {
      id: 'scene',
      draws: [
        {model: colorModel, draw: {vertexCount: 3}, attributes: {colorValue: stream}},
        {model: rightModel, draw: {vertexCount: 3}, attributes: {colorValue: {source: 'values'}}}
      ],
      colors: [{output: 'color', format: 'rgba8unorm', extent: {width: 4, height: 4}}],
      depth: {output: 'depth', format: 'depth24plus', extent: {width: 4, height: 4}}
    });
    stream.source = 'mutated';
    const uniforms = {sepia: {amount: 1}};
    const finish = gpuEffectStack([{effect: sepiaEffect, uniforms}]);
    uniforms.sepia.amount = 0;
    graph.add(finish, {id: 'finish', input: 'color', output: 'image', format: 'rgba8unorm'});
    expect(graph.operationTree.slice(-2).map(step => step.type)).toEqual(['scene', 'effects']);
    const compiled = graph.compile<{image: Texture}>(device, {outputs: ['image']});
    const output = makeTarget(device);
    try {
      const {report} = await compiled.runWithReport({}, {outputTargets: {image: output}});
      expect(report.cpuReadbackCount).toBe(0);
      expect((await readFirstPixel(output))[0]).toBeCloseTo(100, -1);
      expect((await readFirstPixel(output, 3))[0]).toBeCloseTo(50, -1);
    } finally {
      compiled.destroy();
      expect(output.destroyed).toBe(false);
      output.destroy();
    }
  });
}

it('uses one command pass for multiple ordered draws and borrows imported resources', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const data = device.createBuffer({
    data: new Float32Array([1, 1, 1, 0.5, 0.5, 0.5]),
    usage: Buffer.VERTEX | Buffer.STORAGE
  });
  const buffer = graph.importBuffer(
    {id: 'values', byteLength: 24, usage: Buffer.VERTEX | Buffer.STORAGE},
    data
  );
  const descriptor = {
    width: 4,
    height: 4,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.SAMPLE
  } as const;
  const color = graph.createTextureView(graph.createTransientTexture({...descriptor, id: 'color'}));
  const output = makeTarget(device);
  const target = graph.createTextureView(
    graph.importTexture({...descriptor, id: 'image', usage: Texture.RENDER}, output)
  );
  const draws = [colorModel, rightModel].map((model, index) => ({
    model,
    draw: {vertexCount: 3},
    attributes: {
      colorValue: {
        source: graph.createDataView(buffer, {format: 'float32', byteOffset: index * 12, length: 3})
      }
    }
  }));
  expect(() =>
    graph.add(gpuScenePass, {
      id: 'mixed-storage',
      colors: [{output: color}],
      draws: [draws[0], {...draws[1], storage: {result: {source: buffer, access: 'read-write'}}}]
    })
  ).toThrow();
  graph.add(gpuScenePass, {id: 'scene', colors: [{output: color}], draws});
  const finish = gpuEffectStack([]);
  graph.add(finish, {id: 'finish', input: color, output: target});
  const compiled = graph.compile();
  const encoder = device.createCommandEncoder();
  const passes = vi.spyOn(encoder, 'beginRenderPass');
  try {
    compiled.encode(encoder, {parameters: undefined});
    device.submit(encoder.finish());
    expect(passes.mock.calls.filter(([props]) => props?.id === 'scene')).toHaveLength(1);
    expect(await readFirstPixel(output)).toEqual([255, 0, 0, 255]);
    expect(await readFirstPixel(output, 3)).toEqual([128, 0, 0, 255]);
  } finally {
    passes.mockRestore();
    compiled.destroy();
    encoder.destroy();
    expect(data.destroyed).toBe(false);
    data.destroy();
    output.destroy();
  }
});

it('releases previously compiled scene models when a later pipeline fails', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = new GPUCommandGraph(device);
  const destroy = vi.fn();
  const first = createDrawOperation(() => ({encode: () => {}, destroy}));
  const second = createDrawOperation(() => {
    throw new Error('failed scene pipeline');
  });
  const texture = graph.createTransientTexture({
    id: 'color',
    width: 4,
    height: 4,
    format: 'rgba8unorm',
    usage: Texture.RENDER
  });
  graph.add(gpuScenePass, {
    id: 'scene',
    colors: [{output: graph.createTextureView(texture)}],
    draws: [first, second].map(model => ({model, draw: {vertexCount: 3}}))
  });
  expect(() => graph.compile()).toThrow(/failed scene pipeline/);
  expect(destroy).toHaveBeenCalledTimes(1);
});
