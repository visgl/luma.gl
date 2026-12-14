// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {load} from '@loaders.gl/core';
import {GLTFLoader} from '@loaders.gl/scene/gltf';
import {Buffer, Texture} from '@luma.gl/core/api';
import {getTestDevice, getTestDevices} from '@luma.gl/core/test-utils';
import {Scenegraph} from '@luma.gl/engine/scenegraph';
import {
  createScenegraphAssetFromGLTF,
  GLTFAnimatedCrowd,
  type GLTFPostprocessed,
  postProcessGLTF
} from '@luma.gl/engine/gltf';
import {Model} from '@luma.gl/engine/api';
import {Matrix4} from '@math.gl/core/matrix';
import {it, expect, vi} from 'vitest';

it('renders 100 then 50 placements with one shared primitive model', async () => {
  const source = postProcessGLTF(
    await load('/examples/anari/scenes/public/gltf/SimpleSkin.gltf', GLTFLoader)
  );
  // The animated joint starts at identity in the first clip. Author a half turn instead.
  source.nodes[2].rotation = [0, 0, 1, 0];
  const devices = await getTestDevices(['webgl', 'webgpu']);
  expect(devices.length).toBeGreaterThan(0);
  for (const device of devices) {
    const graph = new Scenegraph();
    const asset = createScenegraphAssetFromGLTF(device, source, {capacity: 100});
    // Allocate the render target before tracking resources owned by the imported batch.
    const framebuffer = device.createFramebuffer({
      width: 32,
      height: 32,
      colorAttachments: [device.preferredColorFormat],
      depthStencilAttachment: 'depth24plus'
    });
    const textures = vi.spyOn(device, 'createTexture');
    const draw = vi.spyOn(Model.prototype, 'draw');
    const addActors = vi.spyOn(GLTFAnimatedCrowd.prototype, 'addActors');
    const buffers = vi.spyOn(device, 'createBuffer');
    try {
      const placements = Array.from({length: 100}, (_, index) => {
        const placement = graph.instantiate(asset);
        placement.setMatrix(new Matrix4().translate([index, 0, 0]));
        return placement;
      });
      const render = () => {
        const pass = device.beginRenderPass({framebuffer});
        try {
          expect(
            graph.draw(pass, {viewProjectionMatrix: new Matrix4(), cameraPosition: [0, 0, 4]})
          ).toBe(1);
        } finally {
          pass.end();
          device.submit();
        }
      };
      render();
      const actor = addActors.mock.results[0].value[0];
      expect(actor.getNode(2)?.matrix[0]).toBeCloseTo(-1);
      expect(source.animations.length).toBeGreaterThan(0);
      const model = draw.mock.contexts[0];
      expect(model.instanceCount).toBe(100);
      for (const placement of placements.slice(0, 50)) placement.destroy();
      placements[50].setMatrix(new Matrix4().translate([0, 1, 0]));
      render();
      expect(draw.mock.contexts[1]).toBe(model);
      expect(model.instanceCount).toBe(50);
      const transformBuffers = () =>
        buffers.mock.results.flatMap(result =>
          result.type === 'return' && result.value.id.includes('instanceModelMatrixCol')
            ? [result.value]
            : []
        );
      const originalBuffers = transformBuffers();
      expect(originalBuffers).toHaveLength(4);
      for (const placement of placements.slice(50)) placement.destroy();
      placements[99].destroy();
      expect(originalBuffers.every(buffer => buffer.destroyed)).toBe(true);
      expect(graph.ownedResources).toEqual([graph.root]);
      const detached = [graph.instantiate(asset), graph.instantiate(asset)];
      graph.root.removeAll();
      expect(detached.every(placement => placement.owner === graph && !placement.destroyed)).toBe(
        true
      );
      for (const placement of detached) placement.destroy();
      expect(graph.ownedResources).toEqual([graph.root]);
      const replacement = graph.instantiate(asset);
      render();
      expect(draw.mock.contexts[2].instanceCount).toBe(1);
      graph.root.remove(replacement);
      expect(replacement.owner).toBe(graph);
      graph.destroy();
      expect(replacement.destroyed).toBe(true);
      graph.destroy();
      expect(transformBuffers()).toHaveLength(12);
      expect(transformBuffers().every(buffer => buffer.destroyed)).toBe(true);
      expect(
        buffers.mock.results.every(result => result.type === 'return' && result.value.destroyed)
      ).toBe(true);
      expect(
        textures.mock.results.every(result => result.type === 'return' && result.value.destroyed)
      ).toBe(true);
      expect(asset.destroyed).toBe(false);
    } finally {
      textures.mockRestore();
      buffers.mockRestore();
      draw.mockRestore();
      addActors.mockRestore();
      graph.destroy();
      asset.destroy();
      framebuffer.destroy();
    }
  }
});

/** Render target width and height in pixels. */
const TARGET_SIZE = 160;
/** Source node offsets along x inside the asset, in clip space. */
const SOURCE_NODE_OFFSETS = [-0.1, 0.1];
/** Placement offsets along x in the scene, in clip space. */
const PLACEMENT_OFFSETS = [-0.6, 0, 0.6];

/** Makes a document whose small square mesh is drawn from two translated source nodes. */
function makeSharedMeshGLTF(): GLTFPostprocessed {
  const halfSide = 0.04;
  // Two counterclockwise triangles that cover the square.
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1]
  ];
  const mesh = {
    id: 'square',
    primitives: [
      {
        attributes: {
          POSITION: {
            components: 3,
            value: new Float32Array(
              corners.flatMap(([horizontal, vertical]) => [
                horizontal * halfSide,
                vertical * halfSide,
                0
              ])
            ),
            min: [-halfSide, -halfSide, 0],
            max: [halfSide, halfSide, 0]
          }
        }
      }
    ]
  };
  const nodes = SOURCE_NODE_OFFSETS.map((offset, index) => ({
    id: `node-${index}`,
    mesh,
    translation: [offset, 0, 0]
  }));
  return {
    asset: {version: '2.0'},
    accessors: [],
    animations: [],
    buffers: [],
    bufferViews: [],
    cameras: [],
    images: [],
    materials: [],
    meshes: [mesh],
    nodes,
    samplers: [],
    scenes: [{id: 'scene', nodes}],
    skins: [],
    textures: []
  } as unknown as GLTFPostprocessed;
}

for (const deviceType of ['webgl', 'webgpu'] as const) {
  it(`draws both source nodes for every placement of a shared mesh on ${deviceType}`, async context => {
    const device = await getTestDevice(deviceType);
    if (!device) return context.skip(`${deviceType} unavailable`);
    const graph = new Scenegraph();
    const asset = createScenegraphAssetFromGLTF(device, makeSharedMeshGLTF(), {
      capacity: PLACEMENT_OFFSETS.length
    });
    const texture = device.createTexture({
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      format: 'rgba8unorm',
      usage: Texture.RENDER | Texture.COPY_SRC
    });
    const depthTexture = device.createTexture({
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      format: 'depth24plus',
      usage: Texture.RENDER
    });
    const framebuffer = device.createFramebuffer({
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      colorAttachments: [texture],
      depthStencilAttachment: depthTexture
    });
    const layout = texture.computeMemoryLayout({width: TARGET_SIZE, height: TARGET_SIZE});
    const readback = device.createBuffer({
      byteLength: layout.byteLength,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    try {
      for (const offset of PLACEMENT_OFFSETS) {
        graph.instantiate(asset).setMatrix(new Matrix4().translate([offset, 0, 0]));
      }
      const pass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0], clearDepth: 1});
      graph.draw(pass, {viewProjectionMatrix: new Matrix4(), cameraPosition: [0, 0, 4]});
      pass.end();
      device.submit();
      texture.readBuffer({width: TARGET_SIZE, height: TARGET_SIZE}, readback);
      const pixels = await readback.readAsync(0, layout.byteLength);

      // Scan the middle row and record the clip-space x center of each covered run of pixels.
      const row = (TARGET_SIZE / 2) * layout.bytesPerRow;
      const centers: number[] = [];
      let runStart = -1;
      for (let column = 0; column <= TARGET_SIZE; column++) {
        const covered = column < TARGET_SIZE && pixels[row + column * layout.bytesPerPixel + 3] > 0;
        if (covered && runStart < 0) runStart = column;
        if (!covered && runStart >= 0) {
          centers.push(Number(((runStart + column) / TARGET_SIZE - 1).toFixed(2)));
          runStart = -1;
        }
      }
      // Each placement draws the square at both source nodes. A center is a placement offset plus
      // a node offset.
      expect(centers, `${deviceType} square centers`).toEqual([-0.7, -0.5, -0.1, 0.1, 0.5, 0.7]);
    } finally {
      readback.destroy();
      framebuffer.destroy();
      texture.destroy();
      depthTexture.destroy();
      graph.destroy();
      asset.destroy();
    }
  });
}
