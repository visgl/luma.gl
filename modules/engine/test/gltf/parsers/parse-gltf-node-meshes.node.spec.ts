// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {createScenegraphsFromGLTF, type GLTFPostprocessed} from '@luma.gl/engine/gltf';
import {type GroupNode, ModelNode} from '@luma.gl/engine/scenegraph';
import type {Texture} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {describe, expect, test} from 'vitest';

/** A post-processed glTF mesh, as `parseGLTF` reads it. */
type TestMesh = GLTFPostprocessed['meshes'][number];
/** A post-processed glTF node, as `parseGLTF` reads it. */
type TestNode = GLTFPostprocessed['nodes'][number];

/** Makes a glTF mesh with one triangle in the z = 0 plane. */
function makeTriangleMesh(id: string): TestMesh {
  return {
    id,
    primitives: [
      {
        attributes: {
          POSITION: {
            components: 3,
            value: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
            min: [0, 0, 0],
            max: [1, 1, 0]
          }
        }
      }
    ]
  } as unknown as TestMesh;
}

/** Wraps meshes and nodes in a post-processed glTF document with one scene. */
function makeGLTF(meshes: TestMesh[], nodes: TestNode[], sceneNodes = nodes): GLTFPostprocessed {
  return {
    asset: {version: '2.0'},
    accessors: [],
    animations: [],
    buffers: [],
    bufferViews: [],
    cameras: [],
    images: [],
    materials: [],
    meshes,
    nodes,
    samplers: [],
    scenes: [{id: 'scene', nodes: sceneNodes}],
    skins: [],
    textures: []
  } as unknown as GLTFPostprocessed;
}

/** Makes a document whose triangle mesh is drawn from two nodes. */
function makeSharedMeshGLTF(): GLTFPostprocessed {
  const mesh = makeTriangleMesh('triangle');
  return makeGLTF([mesh], [
    {id: 'left', mesh, translation: [-1, 0, 0]},
    {id: 'right', mesh, translation: [1, 0, 0]}
  ] as TestNode[]);
}

/** Adds one morph target, which moves the triangle along z, to every primitive of a mesh. */
function addMorphTarget(mesh: TestMesh): TestMesh {
  for (const primitive of mesh.primitives) {
    primitive.targets = [
      {POSITION: {components: 3, value: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1])}}
    ] as unknown as typeof primitive.targets;
  }
  return mesh;
}

/**
 * Makes a document that draws a triangle mesh first from a node with `EXT_mesh_gpu_instancing`,
 * which gets its own copy of the mesh, then from an ordinary node.
 */
function makeInstancedThenOrdinaryGLTF(mesh: TestMesh): GLTFPostprocessed {
  const translations = {
    components: 3,
    count: 2,
    type: 'VEC3',
    value: new Float32Array([-1, 0, 0, 1, 0, 0])
  };
  return makeGLTF([mesh], [
    {
      id: 'instanced',
      mesh,
      extensions: {EXT_mesh_gpu_instancing: {attributes: {TRANSLATION: translations}}}
    },
    {id: 'ordinary', mesh, translation: [0, 2, 0]}
  ] as TestNode[]);
}

/** Makes a `NullDevice` that reports WebGPU, so that glTF parsing takes its WebGPU path. */
function createWebGPUNullDevice(): NullDevice {
  const device = new NullDevice({});
  Object.defineProperties(device, {
    type: {value: 'webgpu'},
    info: {value: {...device.info, type: 'webgpu', shadingLanguage: 'wgsl'}}
  });
  return device;
}

/** Returns the model of every model node under a scenegraph node, in traversal order. */
function getModelNodes(root: GroupNode): ModelNode[] {
  const nodes: ModelNode[] = [];
  root.traverse(node => {
    if (node instanceof ModelNode) {
      nodes.push(node);
    }
  });
  return nodes;
}

/** Returns the number of buffers that the device has created and not yet destroyed. */
function getActiveBufferCount(device: NullDevice): number {
  return device.statsManager.getStats('Resource Counts').get('Buffers Active').count;
}

describe('parseGLTF meshes drawn from several nodes', () => {
  // gltf-node-meshes-render.spec.ts checks that each node draws at its own transform on WebGPU.
  test('borrows scene-owned geometry, material and texture for independent WebGPU node models', () => {
    const device = createWebGPUNullDevice();
    const initialBufferCount = getActiveBufferCount(device);
    const source = makeSharedMeshGLTF();
    const material = {
      id: 'textured',
      pbrMetallicRoughness: {
        baseColorTexture: {
          texture: {
            source: {
              image: {
                compressed: true,
                mipmaps: true,
                data: [
                  {data: new Uint8Array(16), width: 4, height: 4, textureFormat: 'bc7-rgba-unorm'}
                ]
              }
            },
            sampler: {parameters: {}}
          }
        }
      }
    } as unknown as GLTFPostprocessed['materials'][number];
    source.materials = [material];
    const primitive = source.meshes[0].primitives[0];
    primitive.material = material;
    primitive.attributes['TEXCOORD_0'] = {
      components: 2,
      value: new Float32Array([0, 0, 1, 0, 0, 1])
    } as (typeof primitive.attributes)['TEXCOORD_0'];
    const initialTextureCount = device.statsManager
      .getStats('Resource Counts')
      .get('Textures Active').count;
    const scenegraphs = createScenegraphsFromGLTF(device, source, {lights: false});
    const sharedMaterial = scenegraphs.materials[0];
    const texture = sharedMaterial.getBindings().pbr_baseColorSampler as Texture;
    try {
      const models = getModelNodes(scenegraphs.scenes[0]);
      expect(models).toHaveLength(2);
      const [left, right] = models;
      expect(left).not.toBe(right);
      expect(left.model).not.toBe(right.model);
      expect(left.model.owner).toBe(left);
      expect(right.model.owner).toBe(right);
      expect(scenegraphs.scenes[0].findNode(`/left/triangle/${left.id}`)).toBe(left);
      expect(scenegraphs.scenes[0].findNode(`/right/triangle/${right.id}`)).toBe(right);
      const geometry = left.model._gpuGeometry!;
      expect(geometry.owner).toBe(scenegraphs);
      expect(right.model._gpuGeometry).toBe(geometry);
      expect(left.model.material).toBe(sharedMaterial);
      expect(right.model.material).toBe(sharedMaterial);
      expect(sharedMaterial.owner).toBe(scenegraphs);
      expect(texture.owner).toBe(scenegraphs);
      left.destroy();
      expect(left.model.destroyed).toBe(true);
      expect(right.model.destroyed).toBe(false);
      expect(geometry.destroyed).toBe(false);
      expect(sharedMaterial.destroyed).toBe(false);
      expect(texture.destroyed).toBe(false);
      const pass = device.getDefaultRenderPass();
      try {
        expect(right.draw(pass)).toBe(true);
      } finally {
        pass.destroy();
      }
    } finally {
      scenegraphs.destroy();
    }
    expect(texture.destroyed).toBe(true);
    expect(device.statsManager.getStats('Resource Counts').get('Textures Active').count).toBe(
      initialTextureCount
    );
    expect(getActiveBufferCount(device)).toBe(initialBufferCount);
    device.destroy();
  });

  test('keeps one model for the mesh on other devices', () => {
    const device = new NullDevice({});
    const scenegraphs = createScenegraphsFromGLTF(device, makeSharedMeshGLTF(), {lights: false});
    try {
      const models = getModelNodes(scenegraphs.scenes[0]);
      expect(models).toHaveLength(2);
      expect(models[0].model).toBe(models[1].model);
    } finally {
      scenegraphs.destroy();
      device.destroy();
    }
  });

  test.each([
    {name: 'on WebGPU', createDevice: createWebGPUNullDevice, mesh: makeTriangleMesh('triangle')},
    {
      name: 'with morph targets',
      createDevice: () => new NullDevice({}),
      mesh: addMorphTarget(makeTriangleMesh('triangle'))
    }
  ])('draws the prebuilt mesh from an ordinary node after an instanced one $name', ({
    createDevice,
    mesh
  }) => {
    const device = createDevice();
    const initialBufferCount = getActiveBufferCount(device);
    const scenegraphs = createScenegraphsFromGLTF(device, makeInstancedThenOrdinaryGLTF(mesh), {
      lights: false
    });
    try {
      const drawnModels = getModelNodes(scenegraphs.scenes[0]);
      expect(drawnModels).toHaveLength(2);
      // The instanced node draws its own copy, so the ordinary node takes the prebuilt mesh
      // instead of leaving it allocated and undrawn.
      for (const prebuiltModel of getModelNodes(scenegraphs.gltfMeshIdToNodeMap.get('triangle')!)) {
        expect(drawnModels).toContain(prebuiltModel);
      }
    } finally {
      scenegraphs.destroy();
    }
    expect(getActiveBufferCount(device)).toBe(initialBufferCount);
    device.destroy();
  });
});
