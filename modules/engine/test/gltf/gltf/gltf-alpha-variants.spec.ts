// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Matrix4} from '@math.gl/core/matrix';
import {Buffer, Texture} from '@luma.gl/core/api';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {createScenegraphsFromGLTF, type GLTFPostprocessed} from '@luma.gl/engine/gltf';
import {ModelNode} from '@luma.gl/engine/scenegraph';

const variants = [
  {name: 'Opaque', alphaMode: 'OPAQUE', expectedAlpha: 255},
  {name: 'Hole', alphaMode: 'MASK', alphaCutoff: 0.5, expectedAlpha: 128},
  {name: 'Solid', alphaMode: 'MASK', alphaCutoff: 0.25, expectedAlpha: 255},
  {name: 'Blend', alphaMode: 'BLEND', expectedAlpha: 160}
];

/** A full-target triangle with the same base alpha across every material. */
function makeScene(defaultIndex: number): GLTFPostprocessed {
  const materials = variants.map(({name, alphaMode, alphaCutoff}) => ({
    id: name,
    alphaMode,
    alphaCutoff,
    extensions: {KHR_materials_unlit: {}},
    pbrMetallicRoughness: {baseColorFactor: [1, 1, 1, 0.25]}
  }));
  const mesh = {
    id: 'mesh',
    primitives: [
      {
        material: materials[defaultIndex],
        attributes: {
          POSITION: {
            components: 3,
            value: new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]),
            min: [-1, -1, 0],
            max: [3, 3, 0]
          },
          NORMAL: {components: 3, value: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1])}
        },
        extensions: {
          KHR_materials_variants: {
            mappings: materials.map((_, index) => ({material: index, variants: [index]}))
          }
        }
      }
    ]
  };
  const node = {id: 'node', mesh};
  return {
    asset: {version: '2.0'},
    materials,
    meshes: [mesh],
    nodes: [node],
    scenes: [{id: 'scene', nodes: [node]}],
    extensions: {KHR_materials_variants: {variants: variants.map(({name}) => ({name}))}},
    extensionsUsed: ['KHR_materials_variants', 'KHR_materials_unlit'],
    accessors: [],
    animations: [],
    buffers: [],
    bufferViews: [],
    cameras: [],
    images: [],
    samplers: [],
    skins: [],
    textures: []
  } as unknown as GLTFPostprocessed;
}

for (const backend of ['webgl', 'webgpu'] as const) {
  it(`glTF switches and resets variant alpha coverage on ${backend}`, async context => {
    const device = await getTestDevice(backend);
    if (!device) return context.skip(`${backend} unavailable`);
    using target = device.createTexture({
      width: 1,
      height: 1,
      format: 'rgba8unorm',
      usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
    });
    using framebuffer = device.createFramebuffer({
      colorAttachments: [target],
      depthStencilAttachment: 'depth24plus',
      width: 1,
      height: 1
    });
    using readback = device.createBuffer({
      byteLength: 256,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    for (const [defaultIndex, original] of variants.entries()) {
      const scene = createScenegraphsFromGLTF(device, makeScene(defaultIndex), {
        modelOptions: {colorAttachmentFormats: ['rgba8unorm']}
      });
      try {
        const nodes: ModelNode[] = [];
        scene.scenes[0].traverse(node => {
          if (node instanceof ModelNode) nodes.push(node);
        });
        const model = nodes[0].model;
        model.shaderInputs.setProps({
          pbrProjection: {
            modelMatrix: new Matrix4(),
            modelViewProjectionMatrix: new Matrix4(),
            normalMatrix: new Matrix4(),
            camera: [0, 0, 3]
          }
        });
        const checkPixel = async (active: typeof original) => {
          // Alpha 0.25 over 0.5 gives 0.625 for BLEND. A discarded pixel retains 0.5.
          const pass = device.beginRenderPass({
            framebuffer,
            clearColor: [0, 0, 0, 0.5],
            clearDepth: 1,
            parameters: {viewport: [0, 0, 1, 1]}
          });
          try {
            expect(model.draw(pass)).toBe(true);
          } finally {
            pass.end();
          }
          device.submit();
          target.readBuffer({width: 1, height: 1}, readback);
          const alpha = (await readback.readAsync())[3];
          const label = `${original.name} default, ${scene.variants.activeVariant ?? 'default'} active, alpha ${alpha}`;
          expect.soft(Math.abs(alpha - active.expectedAlpha), label).toBeLessThanOrEqual(1);
          expect.soft(Boolean(model.parameters.blend), label).toBe(active.alphaMode === 'BLEND');
          expect.soft(model.parameters.depthWriteEnabled, label).toBe(active.alphaMode !== 'BLEND');
        };
        await checkPixel(original);
        for (const variant of variants) {
          scene.variants.selectVariant(variant.name);
          await checkPixel(variant);
        }
        // Reset from a different mode even when the authored default is BLEND.
        if (original.alphaMode === 'BLEND') {
          scene.variants.selectVariant('Hole');
          await checkPixel(variants[1]);
        }
        scene.variants.resetVariant();
        await checkPixel(original);
      } finally {
        scene.destroy();
      }
    }
  });
}
