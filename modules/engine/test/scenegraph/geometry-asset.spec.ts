// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Matrix4} from '@math.gl/core/matrix';
import {SphereGeometry} from '@math.gl/geometry/primitives';
import {Geometry} from '@luma.gl/engine/api';
import {
  Scenegraph,
  GroupNode,
  GeometryNode,
  createScenegraphAssetFromGeometry
} from '@luma.gl/engine/scenegraph';
import {expect, test, vi} from 'vitest';

const size = 128;

/** Render a sphere with smooth normals and unequal axis scales. */
function sphere(device: Device, strategy: 'instance' | 'merge-static') {
  const root = new GroupNode({
    children: [
      new GeometryNode({
        geometry: new Geometry(new SphereGeometry({nlat: 6, nlong: 8})),
        scale: [0.8, 1.6, 0.3]
      })
    ]
  });
  const asset = createScenegraphAssetFromGeometry(device, root, {
    capacity: 1,
    strategy,
    getMaterial: () => ({color: [0.8, 0.6, 0.4], metallic: 0, roughness: 0.5})
  });
  root.destroy();
  const graph = new Scenegraph();
  graph.instantiate(asset);
  return {
    graph,
    destroy() {
      graph.destroy();
      asset.destroy();
    }
  };
}

/** Record a view. Read the pixels only after the caller submits both passes. */
function target(device: Device) {
  const extent = {width: size, height: size};
  const color = device.createTexture({
    ...extent,
    format: device.preferredColorFormat,
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  const framebuffer = device.createFramebuffer({
    ...extent,
    colorAttachments: [color],
    depthStencilAttachment: device.preferredDepthFormat
  });
  const {byteLength} = color.computeMemoryLayout(extent);
  const buffer = device.createBuffer({byteLength, usage: Buffer.COPY_DST | Buffer.MAP_READ});
  return {
    draw(graph: Scenegraph, x: number, encoder = device.commandEncoder) {
      const pass = encoder.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0]});
      try {
        expect(
          graph.draw(pass, {
            viewProjectionMatrix: new Matrix4().translate([x, 0, 0.5]),
            cameraPosition: [0, 0, 4]
          })
        ).toBe(1);
      } finally {
        pass.end();
      }
    },
    async read() {
      color.readBuffer(extent, buffer);
      return new Uint8Array(await buffer.readAsync(0, byteLength));
    },
    destroy() {
      buffer.destroy();
      framebuffer.destroy();
      color.destroy();
    }
  };
}

test('WebGPU preserves both views of one graph in one submission', async context => {
  const device = await getWebGPUTestDevice();
  if (!device) return context.skip();
  const scene = sphere(device, 'instance');
  const left = target(device);
  const right = target(device);
  try {
    left.draw(scene.graph, -0.5);
    right.draw(scene.graph, 0.5);
    device.submit();
    const alpha = (pixels: Uint8Array) => [32, 96].map(x => pixels[(64 * size + x) * 4 + 3]);
    expect(alpha(await left.read())).toEqual([255, 0]);
    expect(alpha(await right.read())).toEqual([0, 255]);
  } finally {
    left.destroy();
    right.destroy();
    scene.destroy();
  }
});

test('WebGPU reuses placement buffers after submission and discard', async context => {
  const device = await getWebGPUTestDevice();
  if (!device) return context.skip();
  const scene = sphere(device, 'instance');
  const output = target(device);
  const create = vi.spyOn(device, 'createBuffer');
  try {
    const encoder = device.createCommandEncoder({});
    output.draw(scene.graph, -0.5, encoder);
    const pending = encoder.finish();
    try {
      output.draw(scene.graph, 0.5);
      device.submit();
      expect(create).toHaveBeenCalledTimes(1);
    } finally {
      pending.destroy();
    }
    create.mockClear();
    output.draw(scene.graph, 0);
    output.draw(scene.graph, 0.5);
    device.submit();
    expect(create).not.toHaveBeenCalled();
  } finally {
    create.mockRestore();
    output.destroy();
    scene.destroy();
  }
});

for (const getDevice of [getWebGLTestDevice, getWebGPUTestDevice]) {
  test(
    getDevice.name + ' lights a scaled sphere equally with both geometry strategies',
    async context => {
      const device = await getDevice();
      if (!device) return context.skip();
      const instance = sphere(device, 'instance');
      const merged = sphere(device, 'merge-static');
      const a = target(device);
      const b = target(device);
      try {
        a.draw(instance.graph, 0);
        b.draw(merged.graph, 0);
        device.submit();
        const first = await a.read();
        const second = await b.read();
        expect(first[(64 * size + 64) * 4 + 3]).toBe(255);
        const difference = first.reduce(
          (max, value, i) => Math.max(max, Math.abs(value - second[i])),
          0
        );
        expect(difference).toBeLessThanOrEqual(1);
      } finally {
        a.destroy();
        b.destroy();
        instance.destroy();
        merged.destroy();
      }
    }
  );
}
