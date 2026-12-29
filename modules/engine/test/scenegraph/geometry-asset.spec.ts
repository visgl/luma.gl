// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Matrix4} from '@math.gl/core/matrix';
import {SphereGeometry} from '@math.gl/geometry/primitives';
import {Geometry} from '@luma.gl/engine/api';
import {createPrefilteredEnvironment, type PBRLightingEnvironment} from '@luma.gl/engine/lighting';
import {createPBRMaterial} from '@luma.gl/engine/materials';
import {
  Scenegraph,
  GroupNode,
  GeometryNode,
  createScenegraphAssetFromGeometry
} from '@luma.gl/engine/scenegraph';
import {expect, test, vi} from 'vitest';

const size = 128;

/** One lamp from the upper left, in front of the parts. */
const getShaderInputs = () => ({
  lighting: {
    enabled: true,
    lights: [
      {type: 'ambient' as const, color: [255, 255, 255], intensity: 0.2},
      {
        type: 'directional' as const,
        color: [255, 255, 255],
        intensity: 2,
        direction: [0.5, -0.4, -0.8]
      }
    ]
  }
});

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
  const material = createPBRMaterial(device, {
    uniforms: {baseColorFactor: [0.8, 0.6, 0.4, 1], metallicRoughnessValues: [0, 0.5]}
  });
  const asset = createScenegraphAssetFromGeometry(device, root, {
    capacity: 1,
    strategy,
    getMaterial: () => ({material}),
    getShaderInputs
  });
  root.destroy();
  const graph = new Scenegraph();
  graph.instantiate(asset);
  return {
    graph,
    destroy() {
      graph.destroy();
      asset.destroy();
      material.destroy();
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
    draw(graph: Scenegraph, x: number, encoder = device.commandEncoder, draws = 1) {
      const pass = encoder.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0]});
      try {
        expect(
          graph.draw(pass, {
            // The camera looks along -Z, so counterclockwise triangles face it.
            viewProjectionMatrix: new Matrix4().translate([x, 0, 0.5]).scale([1, 1, -0.5]),
            cameraPosition: [0, 0, 4]
          })
        ).toBe(draws);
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
      // A new draw also allocates uniform buffers. Count the instance buffers only.
      const instanceBuffers = create.mock.calls.filter(
        ([props]) => 'usage' in props && (props.usage ?? 0) & Buffer.VERTEX
      );
      expect(instanceBuffers).toHaveLength(1);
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

/** A square pyramid without its base, open toward -Z. `side` mirrors it by hand in X. */
function pyramid(side: 1 | -1): Geometry {
  const corners = [
    [0.1, -0.5],
    [0.8, -0.3],
    [0.7, 0.6],
    [0.2, 0.3]
  ];
  const apex = [0.4, 0, 0.4];
  const positions: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i], corners[(i + 1) % 4]].map(([x, y]) => [x * side, y, -0.2]);
    const top = [apex[0] * side, apex[1], apex[2]];
    // The outside faces +Z, toward the camera.
    const triangle = side > 0 ? [top, a, b] : [top, b, a];
    const [u, v] = [1, 2].map(k => triangle[k].map((value, axis) => value - triangle[0][axis]));
    const normal = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0]
    ];
    const length = Math.hypot(...normal);
    for (const point of triangle) {
      positions.push(...point);
      normals.push(...normal.map(value => value / length));
    }
  }
  return new Geometry({
    topology: 'triangle-list',
    attributes: {
      POSITION: {size: 3, value: new Float32Array(positions)},
      NORMAL: {size: 3, value: new Float32Array(normals)}
    }
  });
}

/** Draw a pair of pyramids, one of them mirrored by the caller or by its node transform. */
async function drawPair(
  device: Device,
  reflect: 'by-hand' | 'by-node',
  options: {
    strategy: 'instance' | 'merge-static';
    doubleSided: boolean;
    metallic?: number;
    environment?: PBRLightingEnvironment;
    turned?: boolean;
  }
): Promise<Uint8Array> {
  const right = pyramid(1);
  // Half a turn about Y shows the inside of each open pyramid.
  const pose = new Matrix4().rotateY(options.turned ? Math.PI : 0);
  const root = new GroupNode({
    matrix: pose,
    children: [
      new GeometryNode({id: 'right', geometry: right}),
      reflect === 'by-hand'
        ? new GeometryNode({id: 'left', geometry: pyramid(-1)})
        : new GeometryNode({id: 'left', geometry: right, scale: [-1, 1, 1]})
    ]
  });
  const material = createPBRMaterial(device, {
    uniforms: {
      baseColorFactor: [0.8, 0.6, 0.4, 1],
      metallicRoughnessValues: [options.metallic ?? 0, 0.4],
      IBLenabled: Boolean(options.environment)
    }
  });
  const asset = createScenegraphAssetFromGeometry(device, root, {
    capacity: 1,
    strategy: options.strategy,
    getMaterial: () => ({material, doubleSided: options.doubleSided}),
    // An environment replaces the lamps in this test.
    ...(options.environment ? {environment: options.environment} : {getShaderInputs})
  });
  root.destroy();
  const graph = new Scenegraph();
  graph.instantiate(asset);
  const output = target(device);
  try {
    output.draw(graph, 0, undefined, asset.groups.length);
    device.submit();
    return await output.read();
  } finally {
    output.destroy();
    graph.destroy();
    asset.destroy();
    material.destroy();
  }
}

/** Largest channel difference, and the number of lit pixels in the first image. */
function compare(first: Uint8Array, second: Uint8Array) {
  let difference = 0;
  let lit = 0;
  for (let i = 0; i < first.length; i++) {
    difference = Math.max(difference, Math.abs(first[i] - second[i]));
    if (i % 4 === 0 && first[i] > 10) lit++;
  }
  return {difference, lit};
}

for (const getDevice of [getWebGLTestDevice, getWebGPUTestDevice]) {
  for (const strategy of ['instance', 'merge-static'] as const) {
    for (const doubleSided of [false, true]) {
      for (const turned of [false, true]) {
        const label = [getDevice.name, strategy, doubleSided ? 'two-sided' : 'one-sided'];
        test(
          label.join(' ') + ' mirrored part, ' + (turned ? 'inside' : 'outside'),
          async context => {
            const device = await getDevice();
            if (!device) return context.skip();
            const options = {strategy, doubleSided, turned};
            const expected = await drawPair(device, 'by-hand', options);
            const actual = await drawPair(device, 'by-node', options);
            const {difference, lit} = compare(expected, actual);
            // A one-sided part shows nothing from the inside.
            expect(lit > 500).toBe(doubleSided || !turned);
            expect(difference).toBeLessThanOrEqual(1);
          }
        );
      }
    }
  }
  test(getDevice.name + ' uses the material of the caller', async context => {
    const device = await getDevice();
    if (!device) return context.skip();
    const options = {strategy: 'instance', doubleSided: false} as const;
    const plastic = await drawPair(device, 'by-node', options);
    const metal = await drawPair(device, 'by-node', {...options, metallic: 1});
    expect(compare(plastic, metal).difference).toBeGreaterThan(20);
  });
  test(getDevice.name + ' lights the parts from an environment only', async context => {
    const device = await getDevice();
    if (!device) return context.skip();
    const source = device.createTexture({
      width: 2,
      height: 1,
      format: 'rgba8unorm',
      data: new Uint8Array([255, 0, 0, 255, 255, 0, 0, 255])
    });
    const environment = createPrefilteredEnvironment(device, {
      source,
      format: 'rgba8unorm',
      size: 2,
      irradianceSize: 2,
      brdfLUTSize: 2,
      sampleCount: 8
    });
    try {
      const pixels = await drawPair(device, 'by-node', {
        strategy: 'instance',
        doubleSided: false,
        environment: environment.textures
      });
      const center = (64 * size + 88) * 4;
      const channels = Array.from(pixels.slice(center, center + 3)).sort((a, b) => a - b);
      expect(channels[2]).toBeGreaterThan(50);
      expect(channels[1]).toBeLessThan(channels[2] / 4);
    } finally {
      environment.destroy();
      source.destroy();
    }
  });
}
