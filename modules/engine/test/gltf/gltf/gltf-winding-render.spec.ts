// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {CreateGLTFScenegraphsOptions, GLTFPostprocessed} from '@luma.gl/engine/gltf';
import {Buffer, type Device, Texture} from '@luma.gl/core/api';
import {ModelNode} from '@luma.gl/engine/scenegraph';
import {pbrMaterial, skin} from '@luma.gl/shaders/modules';
import {Matrix4} from '@math.gl/core/matrix';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {expect, test, vi} from 'vitest';
import {GLTFSceneRenderer} from '../../../src/gltf/gltf/gltf-scene-renderer';
import {createScenegraphsFromGLTF} from '../../../src/gltf/gltf/create-scenegraph-from-gltf';

const WIDTH = 64;
const HEIGHT = 32;
/** With an identity view and projection, x = -0.5 lands on this pixel column. */
const LEFT_COLUMN = 16;
/** With an identity view and projection, x = 0.5 lands on this pixel column. */
const RIGHT_COLUMN = 48;

/** Makes a counter-clockwise square, a quarter of the clip-space height across, at the origin. */
function makeSquarePrimitive(attributes: Record<string, unknown> = {}) {
  return {
    attributes: {
      POSITION: {
        components: 3,
        value: new Float32Array([
          -0.25, -0.25, 0, 0.25, -0.25, 0, 0.25, 0.25, 0, -0.25, -0.25, 0, 0.25, 0.25, 0, -0.25,
          0.25, 0
        ]),
        min: [-0.25, -0.25, 0],
        max: [0.25, 0.25, 0]
      },
      ...attributes
    }
  };
}

/** Wraps meshes, nodes and skins in a post-processed glTF document whose scene draws `nodes`. */
function makeGLTF(meshes: object[], nodes: object[], skins: object[] = []): GLTFPostprocessed {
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
    scenes: [{id: 'scene', nodes}],
    skins,
    textures: []
  } as unknown as GLTFPostprocessed;
}

/** Makes a document whose square mesh is drawn on the left, and mirrored by a scale on the right. */
function makeMirroredSiblingsGLTF(shared = false): GLTFPostprocessed {
  const mesh = {id: 'square', primitives: [makeSquarePrimitive()]};
  const mirroredMesh = shared ? mesh : {...mesh, id: 'mirrored-square'};
  return makeGLTF(shared ? [mesh] : [mesh, mirroredMesh], [
    {id: 'ordinary', mesh, translation: [-0.5, 0, 0]},
    {id: 'mirrored', mesh: mirroredMesh, translation: [0.5, 0, 0], scale: [-1, 1, 1]}
  ]);
}

/**
 * Makes a document with a joint on the left and a mesh node on the right that the joint skins and
 * a negative scale mirrors. The first square of the mesh is fully weighted to the joint, whose
 * inverse bind matrix is the identity, so it is drawn at the joint without a reflection. The
 * second square has no skin attributes, so it is drawn mirrored at the mesh node.
 */
function makeSkinnedMirroredMeshGLTF(): GLTFPostprocessed {
  const skinnedPrimitive = makeSquarePrimitive({
    JOINTS_0: {components: 4, value: new Uint8Array(24)},
    WEIGHTS_0: {
      components: 4,
      value: new Float32Array(Array.from({length: 6}, () => [1, 0, 0, 0]).flat())
    }
  });
  const mesh = {id: 'skinned-mesh', primitives: [skinnedPrimitive, makeSquarePrimitive()]};
  return makeGLTF(
    [mesh],
    [
      {id: 'joint', translation: [-0.5, 0, 0]},
      {id: 'mesh-node', mesh, skin: 0, translation: [0.5, 0, 0], scale: [-1, 1, 1]}
    ],
    [
      {
        id: 'skin',
        joints: [0],
        inverseBindMatrices: {value: new Float32Array(new Matrix4())}
      }
    ]
  );
}

/**
 * Draws every model node of a document in one render pass, setting the transform of each draw just
 * before it as a renderer does, and returns the alpha at a pixel column of the middle row.
 */
async function drawGLTF(
  device: Device,
  gltf: GLTFPostprocessed,
  options: {
    viewProjection?: Matrix4;
    modelOptions?: CreateGLTFScenegraphsOptions['modelOptions'];
    times?: number[];
    sceneMatrix?: Matrix4;
  }
): Promise<(column: number, frame?: number) => number> {
  const {viewProjection = new Matrix4(), modelOptions = {}} = options;
  const scenegraphs = createScenegraphsFromGLTF(device, gltf, {lights: false, modelOptions});
  if (options.sceneMatrix) scenegraphs.scenes[0].setMatrix(options.sceneMatrix);
  const texture = device.createTexture({
    width: WIDTH,
    height: HEIGHT,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const depthTexture = device.createTexture({
    width: WIDTH,
    height: HEIGHT,
    format: 'depth24plus',
    usage: Texture.RENDER
  });
  const framebuffer = device.createFramebuffer({
    width: WIDTH,
    height: HEIGHT,
    colorAttachments: [texture],
    depthStencilAttachment: depthTexture
  });
  const layout = texture.computeMemoryLayout({width: WIDTH, height: HEIGHT});
  const readback = device.createBuffer({
    byteLength: layout.byteLength,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  try {
    const frames: Uint8Array[] = [];
    for (const time of options.times ?? [0]) {
      scenegraphs.animator.setTime(time);
      const pass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0], clearDepth: 1});
      scenegraphs.scenes[0].traverse((node, {worldMatrix}) => {
        if (!(node instanceof ModelNode)) return;
        const modelMatrix = new Matrix4(worldMatrix).multiplyRight(node.matrix);
        node.model.shaderInputs.setProps({
          lighting: {lights: []},
          pbrProjection: {
            modelMatrix,
            modelViewProjectionMatrix: new Matrix4(viewProjection).multiplyRight(modelMatrix),
            normalMatrix: new Matrix4(),
            camera: [0, 0, 2]
          }
        });
        node.model.draw(pass);
      });
      pass.end();
      device.submit();
      texture.readBuffer({width: WIDTH, height: HEIGHT}, readback);
      const pixels = await readback.readAsync(0, layout.byteLength);
      frames.push(new Uint8Array(pixels));
    }
    return (column, frame = 0) =>
      frames[frame][(HEIGHT / 2) * layout.bytesPerRow + column * layout.bytesPerPixel + 3];
  } finally {
    readback.destroy();
    framebuffer.destroy();
    texture.destroy();
    depthTexture.destroy();
    scenegraphs.destroy();
  }
}

for (const deviceType of ['webgl', 'webgpu'] as const) {
  test(`follows an animated parent's scale through both winding changes on ${deviceType}`, async context => {
    const device = await getTestDevice(deviceType);
    if (!device) return context.skip();
    const asset = makeMirroredSiblingsGLTF(deviceType === 'webgl');
    asset.nodes[1].scale = [1, 1, 1];
    const child = asset.nodes[1];
    const parent: typeof child = {
      ...asset.nodes[0],
      id: 'animated-parent',
      children: [child],
      mesh: undefined,
      translation: undefined
    };
    asset.nodes.push(parent);
    asset.scenes[0].nodes = [asset.nodes[0], parent];
    asset.accessors = [
      {components: 1, value: new Float32Array([0, 1, 2, 3])},
      {components: 3, value: new Float32Array([1, 1, 1, -1, 1, 1, 1, 1, 1, 1, 1, 1])}
    ] as GLTFPostprocessed['accessors'];
    asset.animations = [
      {
        channels: [{sampler: 0, target: {node: 2, path: 'scale'}}],
        samplers: [{input: 0, output: 1, interpolation: 'STEP'}]
      }
    ] as GLTFPostprocessed['animations'];
    // The two sample columns trade places only if the animator actually reflects the parent.
    child.translation = [0.2, 0, 0];
    parent.translation = [0.5, 0, 0];
    const alpha = await drawGLTF(device, asset, {times: [0, 1000, 2000]});
    for (const frame of [0, 1, 2]) {
      expect(alpha(LEFT_COLUMN, frame)).toBeGreaterThan(0);
      expect(alpha(frame === 1 ? 42 : 54, frame)).toBeGreaterThan(0);
      expect(alpha(frame === 1 ? 54 : 42, frame)).toBe(0);
    }
  });

  test(`renders opposite EXT_mesh_gpu_instancing windings in one node on ${deviceType}`, async context => {
    const device = await getTestDevice(deviceType);
    if (!device) return context.skip();
    const mesh = {id: 'square', primitives: [makeSquarePrimitive()]};
    const asset = makeGLTF(
      [mesh],
      [
        {
          id: 'instances',
          mesh,
          extensions: {
            EXT_mesh_gpu_instancing: {
              attributes: {
                TRANSLATION: {
                  components: 3,
                  count: 2,
                  value: new Float32Array([-0.5, 0, 0, 0.5, 0, 0])
                },
                SCALE: {components: 3, count: 2, value: new Float32Array([1, 1, 1, -1, 1, 1])}
              }
            }
          }
        }
      ]
    );
    const alpha = await drawGLTF(device, asset, {modelOptions: {modules: [pbrMaterial, skin]}});
    expect(alpha(LEFT_COLUMN)).toBeGreaterThan(0);
    expect(alpha(RIGHT_COLUMN)).toBeGreaterThan(0);
  });

  for (const explicitSkeleton of [true, false]) {
    test(`uses the ${explicitSkeleton ? 'authored skeleton' : 'common joint ancestor'} winding on ${deviceType}`, async context => {
      const device = await getTestDevice(deviceType);
      if (!device) return context.skip();
      const asset = makeSkinnedMirroredMeshGLTF();
      const joint = asset.nodes[0];
      const secondJoint = {...joint, id: 'other-joint'};
      const parent = {
        ...joint,
        id: 'skeleton-root',
        translation: [-0.5, 0, 0],
        scale: [-1, 1, 1],
        children: [joint, secondJoint]
      } as typeof joint;
      joint.translation = [0, 0, 0];
      asset.nodes[1].scale = [1, 1, 1];
      asset.nodes.push(secondJoint, parent);
      asset.scenes[0].nodes = [parent, asset.nodes[1]];
      delete asset.skins[0].inverseBindMatrices;
      asset.skins[0].joints = [0, 2];
      if (explicitSkeleton) {
        asset.skins[0].skeleton = 3;
        // Reflect the only joint again: the joint LCA and explicit skeleton now disagree.
        joint.scale = [-1, 1, 1];
        asset.skins[0].joints = [0];
      }
      const alpha = await drawGLTF(device, asset, {});
      if (explicitSkeleton) expect(alpha(LEFT_COLUMN)).toBe(0);
      else expect(alpha(LEFT_COLUMN)).toBeGreaterThan(0);
      expect(alpha(RIGHT_COLUMN)).toBeGreaterThan(0);
    });
  }

  test(`keeps the outside of a mirrored node under back-face culling on ${deviceType}`, async context => {
    const device = await getTestDevice(deviceType);
    if (!device) return context.skip(`${deviceType} unavailable`);
    const getAlpha = await drawGLTF(device, makeMirroredSiblingsGLTF(deviceType === 'webgl'), {});
    expect(getAlpha(LEFT_COLUMN), `${deviceType} draws the ordinary node`).toBeGreaterThan(0);
    expect(getAlpha(RIGHT_COLUMN), `${deviceType} draws the mirrored node`).toBeGreaterThan(0);
  });

  test(`flips a 'cw' caller front face for a mirrored node on ${deviceType}`, async context => {
    const device = await getTestDevice(deviceType);
    if (!device) return context.skip(`${deviceType} unavailable`);
    // The caller reflects the scene and compensates with a 'cw' front face. The reflection moves
    // the ordinary node to the right and the mirrored node, reflected twice, to the left.
    const getAlpha = await drawGLTF(device, makeMirroredSiblingsGLTF(deviceType === 'webgl'), {
      viewProjection: new Matrix4().scale([-1, 1, 1]),
      modelOptions: {parameters: {frontFace: 'cw'}}
    });
    expect(getAlpha(RIGHT_COLUMN), `${deviceType} draws the ordinary node`).toBeGreaterThan(0);
    expect(getAlpha(LEFT_COLUMN), `${deviceType} draws the mirrored node`).toBeGreaterThan(0);
  });

  test(`keeps the front face of a skinned primitive under a mirrored mesh node on ${deviceType}`, async context => {
    const device = await getTestDevice(deviceType);
    if (!device) return context.skip(`${deviceType} unavailable`);
    const getAlpha = await drawGLTF(device, makeSkinnedMirroredMeshGLTF(), {});
    expect(getAlpha(LEFT_COLUMN), `${deviceType} draws the skinned square`).toBeGreaterThan(0);
    expect(getAlpha(RIGHT_COLUMN), `${deviceType} draws the rigid square`).toBeGreaterThan(0);
  });
}

test('applies a scene-root reflection consistently to shared and independent rigid draws', async context => {
  const device = await getTestDevice('webgl');
  if (!device) return context.skip();
  for (const shared of [false, true]) {
    const alpha = await drawGLTF(device, makeMirroredSiblingsGLTF(shared), {
      sceneMatrix: new Matrix4().scale([-1, 1, 1])
    });
    expect(alpha(LEFT_COLUMN)).toBeGreaterThan(0);
    expect(alpha(RIGHT_COLUMN)).toBeGreaterThan(0);
  }
});

test('keeps blended winding runs in source order while sorting other primitives by depth', async context => {
  const device = await getTestDevice('webgl');
  if (!device) return context.skip();
  const mesh = {id: 'square', primitives: [makeSquarePrimitive()]};
  const asset = makeGLTF(
    [mesh],
    [
      {
        id: 'instances',
        mesh,
        extensions: {
          EXT_mesh_gpu_instancing: {
            attributes: {
              TRANSLATION: {components: 3, count: 2, value: new Float32Array([0, 0, -1, 0, 0, -5])},
              SCALE: {components: 3, count: 2, value: new Float32Array([1, 1, 1, -1, 1, 1])}
            }
          }
        }
      },
      {id: 'farther-primitive', mesh, translation: [0, 0, -4]}
    ]
  );
  const renderer = new GLTFSceneRenderer(device, asset, {
    modelOptions: {parameters: {blend: true}}
  });
  const order: number[] = [];
  try {
    renderer.scenegraphs.scenes[0].traverse((node, {worldMatrix}) => {
      if (!(node instanceof ModelNode)) return;
      const depth = node.instanceMatrices?.[0][14] ?? worldMatrix[14];
      vi.spyOn(node.model, 'draw').mockImplementation(() => {
        order.push(depth);
        return true;
      });
    });
    renderer.render({
      viewMatrix: new Matrix4(),
      projectionMatrix: new Matrix4(),
      camera: [0, 0, 0],
      clearColor: [0, 0, 0, 0],
      lighting: {lights: []}
    });
    expect(order).toEqual([-4, -1, -5]);
  } finally {
    vi.restoreAllMocks();
    renderer.destroy();
  }
});
