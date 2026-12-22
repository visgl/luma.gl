// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {
  Geometry as MathGeometry,
  CubeGeometry as MathCubeGeometry,
  PrismGeometry,
  RingGeometry
} from '@math.gl/geometry/primitives';
import {NullDevice} from '@luma.gl/core/test-utils';
import {
  Model,
  Geometry,
  IcoSphereGeometry,
  TruncatedConeGeometry,
  CylinderGeometry,
  ConeGeometry,
  CubeGeometry,
  PlaneGeometry,
  SphereGeometry,
  makeInterleavedGeometry
} from '@luma.gl/engine/api';
import {makeGPUGeometry} from '../../../src/api/geometry/gpu-geometry';

test('Model uploads math.gl geometry and preserves CPU semantics at the shader boundary', () => {
  const device = new NullDevice({});
  const geometry = new MathCubeGeometry();
  const model = new Model(device, {
    geometry,
    vs: '#version 300 es\nin vec3 positions; void main() { gl_Position = vec4(positions, 1.0); }',
    fs: '#version 300 es\nprecision highp float; out vec4 color; void main() { color = vec4(1.0); }'
  });
  expect(Object.keys(geometry.attributes)).toEqual(['POSITION', 'NORMAL', 'TEXCOORD_0']);
  expect(model.vertexCount).toBe(36);
  expect(model.bufferLayout[0].attributes?.map(attribute => attribute.attribute)).toEqual([
    'positions',
    'normals',
    'texCoords'
  ]);
  model.destroy();
  device.destroy();
});

test('direct math.gl geometry keeps last-input-wins shader bindings without CPU aliases', () => {
  const geometry = new MathGeometry({
    topology: 'point-list',
    attributes: {
      POSITION: {size: 3, value: new Float32Array([0, 0, 0])},
      positions: {size: 3, value: new Float32Array([1, 2, 3])}
    }
  });
  const interleaved = makeInterleavedGeometry(geometry);
  expect(interleaved.bufferLayout[0].attributes).toEqual([
    {attribute: 'positions', format: 'float32x3', byteOffset: 0}
  ]);
  expect(new Float32Array(interleaved.attributes['geometry'].value.buffer)).toEqual(
    new Float32Array([1, 2, 3])
  );
  expect(Object.keys(geometry.attributes)).toEqual(['POSITION', 'positions']);
});

test('explicit math.gl attribute selection resolves shader aliases in caller order', () => {
  const geometry = new MathGeometry({
    topology: 'point-list',
    attributes: {
      POSITION: {size: 3, value: new Float32Array([0, 0, 0])},
      positions: {size: 3, value: new Float32Array([1, 2, 3])}
    }
  });
  for (const attributes of [
    ['POSITION', 'positions'],
    ['positions', 'POSITION']
  ]) {
    const interleaved = makeInterleavedGeometry(geometry, {attributes});
    expect(interleaved.bufferLayout[0].attributes).toEqual([
      {attribute: 'positions', format: 'float32x3', byteOffset: 0}
    ]);
    expect(new Float32Array(interleaved.attributes['geometry'].value.buffer)).toEqual(
      geometry.attributes[attributes[1]].value
    );
  }
});

test('missing selected shader aliases do not erase existing geometry attributes', () => {
  const geometry = new MathGeometry({
    topology: 'point-list',
    attributes: {POSITION: {size: 3, value: new Float32Array([1, 2, 3])}}
  });
  const interleaved = makeInterleavedGeometry(geometry, {attributes: ['POSITION', 'positions']});
  expect(interleaved.bufferLayout[0].attributes).toEqual([
    {attribute: 'positions', format: 'float32x3', byteOffset: 0}
  ]);
  expect(new Float32Array(interleaved.attributes['geometry'].value.buffer)).toEqual(
    geometry.attributes['POSITION'].value
  );
});

test('Geometry accepts frozen attribute descriptors without modifying them', () => {
  const attribute = Object.freeze({size: 3, value: new Float32Array([0, 0, 0])});
  const geometry = new Geometry({topology: 'point-list', attributes: {POSITION: attribute}});
  expect(geometry.attributes['POSITION'].value).toBe(attribute.value);
  expect(geometry.vertexCount).toBe(1);
  expect(Object.keys(attribute)).toEqual(['size', 'value']);
});

test('remaining primitive adapters preserve dimensions, subdivisions, caps, and overrides', () => {
  const sphere = new IcoSphereGeometry({radius: 2, iterations: 1});
  expect(sphere.vertexCount).toBe(240);
  const spherePositions = sphere.attributes['POSITION'].value;
  for (let index = 0; index < spherePositions.length; index += 3) {
    expect(Math.hypot(...spherePositions.slice(index, index + 3))).toBeCloseTo(2);
  }
  for (const verticalAxis of ['x', 'y', 'z'] as const) {
    for (const Primitive of [TruncatedConeGeometry, CylinderGeometry, ConeGeometry]) {
      const uncapped = new Primitive({
        radius: 2,
        bottomRadius: 2,
        topRadius: 1,
        height: 4,
        nradial: 8,
        nvertical: 2,
        verticalAxis,
        cap: false
      });
      const capped = new Primitive({
        radius: 2,
        bottomRadius: 2,
        topRadius: 1,
        height: 4,
        nradial: 8,
        nvertical: 2,
        verticalAxis,
        cap: true,
        topCap: true,
        bottomCap: true
      });
      // math.gl 5.0.7 omits the zero-area triangles at a cone's tip ring.
      expect(uncapped.vertexCount).toBe(Primitive === ConeGeometry ? 72 : 96);
      expect(capped.vertexCount).toBeGreaterThan(uncapped.vertexCount);
      const axisIndex = {x: 0, y: 1, z: 2}[verticalAxis];
      const positions = uncapped.attributes['POSITION'].value;
      const heights = Array.from(positions).filter((value, index) => index % 3 === axisIndex);
      expect(Math.min(...heights)).toBe(-2);
      expect(Math.max(...heights)).toBe(2);
      const radii = Array.from({length: positions.length / 3}, (value, vertexIndex) =>
        Math.hypot(
          ...Array.from(positions.slice(vertexIndex * 3, vertexIndex * 3 + 3)).filter(
            (coordinate, index) => index !== axisIndex
          )
        )
      );
      expect(Math.max(...radii)).toBeCloseTo(2);
    }
  }
  for (const Primitive of [
    IcoSphereGeometry,
    TruncatedConeGeometry,
    CylinderGeometry,
    ConeGeometry
  ]) {
    const source = new Primitive();
    const attribute = {
      size: 3,
      value: new Float32Array(source.attributes['POSITION'].value.length).fill(7)
    };
    const overridden = new Primitive({attributes: {POSITION: attribute}});
    expect(overridden.attributes['POSITION'].value).toBe(attribute.value);
  }
});

test('compatibility cubes retain size, semantic face ids, and indexed or expanded uploads', () => {
  const device = new NullDevice({});
  for (const indices of [true, false]) {
    const geometry = new CubeGeometry({indices});
    const normals = geometry.attributes['NORMAL'].value;
    const faces = geometry.attributes['faceIndex'].value;
    const positions = geometry.attributes['POSITION'].value;
    expect(Math.max(...positions)).toBe(1);
    expect(Math.min(...positions)).toBe(-1);
    for (let vertexIndex = 0; vertexIndex < faces.length; vertexIndex++) {
      const normal = Array.from(normals.slice(vertexIndex * 3, vertexIndex * 3 + 3));
      expect(normal).toEqual(
        [
          [0, 0, 1],
          [0, 0, -1],
          [0, 1, 0],
          [0, -1, 0],
          [1, 0, 0],
          [-1, 0, 0]
        ][faces[vertexIndex]]
      );
    }
    const gpuGeometry = makeGPUGeometry(device, geometry);
    expect(gpuGeometry.vertexCount).toBe(36);
    expect(Boolean(gpuGeometry.indices)).toBe(indices);
    gpuGeometry.destroy();
  }
  device.destroy();
});

test('compatibility planes retain orientation and winding for every axis pair', () => {
  for (const type of ['x,y', 'x,z', 'y,z'] as const) {
    for (const flipCull of [false, true]) {
      const geometry = new PlaneGeometry({type, flipCull, offset: 2, unpack: true});
      const positions = geometry.attributes['POSITION'].value;
      const normal = geometry.attributes['NORMAL'].value;
      const firstEdge = [0, 1, 2].map(component => positions[3 + component] - positions[component]);
      const secondEdge = [0, 1, 2].map(
        component => positions[6 + component] - positions[component]
      );
      const cross = [
        firstEdge[1] * secondEdge[2] - firstEdge[2] * secondEdge[1],
        firstEdge[2] * secondEdge[0] - firstEdge[0] * secondEdge[2],
        firstEdge[0] * secondEdge[1] - firstEdge[1] * secondEdge[0]
      ];
      expect(cross.reduce((sum, value, index) => sum + value * normal[index], 0)).toBeGreaterThan(
        0
      );
      expect(geometry.indices).toBeUndefined();
      expect(geometry.vertexCount).toBe(6);
    }
  }
});

test('compatibility spheres preserve longitude texture coordinates', () => {
  const geometry = new SphereGeometry();
  const positions = geometry.attributes['POSITION'].value;
  const texCoords = geometry.attributes['TEXCOORD_0'].value;
  for (let vertexIndex = 0; vertexIndex < positions.length / 3; vertexIndex++) {
    const longitude = texCoords[vertexIndex * 2] * Math.PI * 2;
    const latitude = (1 - texCoords[vertexIndex * 2 + 1]) * Math.PI;
    expect(positions[vertexIndex * 3]).toBeCloseTo(Math.cos(longitude) * Math.sin(latitude));
    expect(positions[vertexIndex * 3 + 1]).toBeCloseTo(Math.cos(latitude));
    expect(positions[vertexIndex * 3 + 2]).toBeCloseTo(Math.sin(longitude) * Math.sin(latitude));
  }
});

test('new math.gl prism and ring meshes upload through the shared geometry boundary', () => {
  const device = new NullDevice({});
  for (const geometry of [new PrismGeometry({sides: 5}), new RingGeometry({sweepAngle: Math.PI})]) {
    const gpuGeometry = makeGPUGeometry(device, geometry);
    expect(gpuGeometry.vertexCount).toBe(geometry.indices!.value.length);
    expect(Object.keys(geometry.attributes)).toEqual(['POSITION', 'NORMAL', 'TEXCOORD_0']);
    expect(
      gpuGeometry.bufferLayout.flatMap(
        layout => layout.attributes?.map(attribute => attribute.attribute) ?? []
      )
    ).toContain('positions');
    gpuGeometry.destroy();
  }
  device.destroy();
});

test('interleaving packs normalized three-component 8- and 16-bit attributes as WebGPU formats', () => {
  // KHR_mesh_quantization normals as in Khronos MeshoptCubeTest (#4254), plus a unorm16 color
  const geometry = new MathGeometry({
    topology: 'point-list',
    attributes: {
      POSITION: {size: 3, value: new Float32Array([1, 2, 3, 4, 5, 6])},
      NORMAL: {size: 3, value: new Int8Array([0, 127, 0, -127, 0, 0]), normalized: true},
      COLOR_0: {size: 3, value: new Uint16Array([1, 2, 3, 4, 5, 6]), normalized: true}
    }
  });

  const original = makeInterleavedGeometry(geometry);
  expect(original.bufferLayout[0].attributes?.map(attribute => attribute.format)).toEqual([
    'float32x3',
    'snorm8x3-webgl',
    'unorm16x3-webgl'
  ]);
  const originalBytes = original.attributes.geometry.value as Uint8Array;
  expect(originalBytes[15]).toBe(0);
  expect(new DataView(originalBytes.buffer, originalBytes.byteOffset).getUint16(22, true)).toBe(0);

  const interleaved = makeInterleavedGeometry(geometry, {padThreeComponentVertexFormats: true});
  const bufferLayout = interleaved.bufferLayout[0];
  expect(bufferLayout.byteStride).toBe(24);
  expect(bufferLayout.attributes).toEqual([
    {attribute: 'positions', format: 'float32x3', byteOffset: 0},
    {attribute: 'normals', format: 'snorm8x4', byteOffset: 12},
    {attribute: 'colors', format: 'unorm16x4', byteOffset: 16}
  ]);

  // W is one in each source encoding, as WebGL supplies for a three-component attribute
  const bytes = interleaved.attributes['geometry'].value as Uint8Array;
  const dataView = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let vertexIndex = 0; vertexIndex < 2; vertexIndex++) {
    const rowOffset = vertexIndex * 24;
    expect(dataView.getInt8(rowOffset + 15)).toBe(127);
    expect(dataView.getUint16(rowOffset + 22, true)).toBe(65535);
  }
  expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset + 24, 3))).toEqual([4, 5, 6]);
  expect(Array.from(new Int8Array(bytes.buffer, bytes.byteOffset + 36, 3))).toEqual([-127, 0, 0]);
  expect(Array.from(new Uint16Array(bytes.buffer, bytes.byteOffset + 40, 3))).toEqual([4, 5, 6]);

  const device = new NullDevice({});
  const gpuGeometry = makeGPUGeometry(device, interleaved);
  const formats = gpuGeometry.bufferLayout[0].attributes?.map(attribute => attribute.format);
  expect(formats?.filter(format => format.endsWith('-webgl'))).toEqual([]);
  gpuGeometry.destroy();
  device.destroy();
});

test.each([
  {ArrayType: Uint8Array, format: 'uint8x4'},
  {ArrayType: Int8Array, format: 'sint8x4'},
  {ArrayType: Uint16Array, format: 'uint16x4'},
  {ArrayType: Int16Array, format: 'sint16x4'}
] as const)('interleaving pads integer three-component attributes to $format', ({
  ArrayType,
  format
}) => {
  const geometry = new MathGeometry({
    topology: 'point-list',
    attributes: {
      POSITION: {size: 3, value: new Float32Array([0, 0, 0, 0, 0, 0])},
      TEXCOORD_0: {size: 3, value: new ArrayType([1, 2, 3, 4, 5, 6])}
    }
  });

  const interleaved = makeInterleavedGeometry(geometry, {padThreeComponentVertexFormats: true});
  const layout = interleaved.bufferLayout[0];
  const textureCoordinates = layout.attributes?.find(
    attribute => attribute.attribute === 'texCoords'
  );
  expect(textureCoordinates).toEqual({attribute: 'texCoords', format, byteOffset: 12});

  const bytes = interleaved.attributes.geometry.value as Uint8Array;
  const values = new ArrayType(
    bytes.buffer,
    bytes.byteOffset,
    bytes.byteLength / ArrayType.BYTES_PER_ELEMENT
  );
  const firstRow = 12 / ArrayType.BYTES_PER_ELEMENT;
  const secondRow = (layout.byteStride! + 12) / ArrayType.BYTES_PER_ELEMENT;
  expect(Array.from(values.slice(firstRow, firstRow + 4))).toEqual([1, 2, 3, 1]);
  expect(Array.from(values.slice(secondRow, secondRow + 4))).toEqual([4, 5, 6, 1]);
});

test('explicit padding aligns x4 attributes and the vertex stride to four bytes', () => {
  const geometry = new MathGeometry({
    topology: 'point-list',
    attributes: {
      POSITION: {size: 3, value: new Float32Array([0, 0, 0])},
      TEXCOORD_0: {size: 2, value: new Uint8Array([0, 255]), normalized: true},
      NORMAL: {size: 3, value: new Int8Array([0, 127, 0]), normalized: true}
    }
  });

  const bufferLayout = makeInterleavedGeometry(geometry, {
    minAttributeAlignment: 1,
    padThreeComponentVertexFormats: true
  }).bufferLayout[0];
  expect(bufferLayout.byteStride).toBe(20);
  expect(bufferLayout.attributes?.map(attribute => attribute.byteOffset)).toEqual([0, 12, 16]);
});
