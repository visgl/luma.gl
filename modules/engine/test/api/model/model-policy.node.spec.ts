// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {Buffer, Resource, assert, type ShaderLayout} from '@luma.gl/core/api';
import {GPUData, GPUVector} from '@luma.gl/graph/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {
  Geometry,
  CubeGeometry,
  makeGPUVectorGeometry,
  GPUGeometry,
  GPUVectorGeometry,
  GPUVectorModel,
  Model,
  ShaderInputs
} from '../../../src/api/index';
import {makeGPUGeometry} from '../../../src/api/geometry/gpu-geometry';
import {MaterialFactory} from '@luma.gl/engine/materials';
import type {ShaderModule} from '@luma.gl/shaders';

const VERTEX_SHADER =
  '#version 300 es\nin vec3 positions;\nvoid main() {gl_Position = vec4(positions, 1.0);}';
const FRAGMENT_SHADER =
  '#version 300 es\nprecision highp float;\nout vec4 color;\nvoid main() {color = vec4(1.0);}';
const SHADER_LAYOUT = {
  attributes: [{name: 'positions', location: 0, type: 'vec3<f32>'}],
  bindings: []
} satisfies ShaderLayout;

it.each([
  false,
  true
])('Model adapts geometry before pipeline initialization (async: %s)', async asynchronous => {
  const device = new NullDevice({});
  const geometry = new Geometry({
    topology: 'triangle-list',
    attributes: {POSITION: {size: 3, value: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])}}
  });
  const props = {vs: VERTEX_SHADER, fs: FRAGMENT_SHADER, shaderLayout: SHADER_LAYOUT, geometry};
  const model = asynchronous ? await Model.createAsync(device, props) : new Model(device, props);
  expect(model.vertexCount).toBe(3);
  expect(model.bufferLayout.some(layout => layout.name === 'geometry')).toBe(true);
  const gpuGeometry = model._gpuGeometry!;
  const geometryBuffer = Object.values(gpuGeometry.attributes)[0]!;
  const destroyGeometry = vi.spyOn(gpuGeometry, 'destroy');
  expect(gpuGeometry.owner).toBe(model);
  expect(geometryBuffer.owner).toBe(gpuGeometry);
  model.setGeometry(gpuGeometry);
  expect(geometryBuffer.destroyed).toBe(false);
  model.setBufferLayout([{name: 'extra', format: 'float32'}]);
  expect(model.bufferLayout.some(layout => layout.name === 'geometry')).toBe(true);
  expect(model.vertexArray.attributes).toContain(geometryBuffer);
  model.destroy();
  model.destroy();
  expect(destroyGeometry).toHaveBeenCalledTimes(1);
  expect(geometryBuffer.destroyed).toBe(true);
  device.destroy();
});

const materialModule: ShaderModule<{value: number}> = {
  name: 'surface',
  uniformTypes: {value: 'f32'},
  defaultUniforms: {value: 1},
  bindingLayout: [{name: 'surface', group: 3}],
  getUniforms: props => props || {}
};

it('Model preserves material uniform ownership, binding precedence, uploads, and borrowing', () => {
  const device = new NullDevice({});
  const factory = new MaterialFactory(device, {modules: [materialModule]});
  const material = factory.createMaterial();
  const conflictingBuffer = device.createBuffer({byteLength: 16, usage: Buffer.UNIFORM});
  const shaderInputs = new ShaderInputs({surface: materialModule});
  shaderInputs.setProps({surface: {value: 7}});
  const model = new Model(device, {
    vs: VERTEX_SHADER,
    fs: FRAGMENT_SHADER,
    shaderInputs,
    material,
    bindings: {surfaceUniforms: conflictingBuffer},
    shaderLayout: {
      ...SHADER_LAYOUT,
      bindings: [{name: 'surfaceUniforms', type: 'uniform', group: 3, location: 0}]
    }
  });
  const materialBuffer = material.getBindings()['surfaceUniforms'];
  assert(materialBuffer instanceof Buffer);
  const uploadMaterial = vi.spyOn(material, 'updateShaderInputs');
  model.predraw(device.commandEncoder);
  expect(uploadMaterial).toHaveBeenCalledWith(device.commandEncoder);
  expect(model._getBindGroups()[3]?.surfaceUniforms).toBe(materialBuffer);
  expect(model._getBindGroupCacheKeys()[3]).toBe(material.getBindGroupCacheKey(3));
  expect(new Float32Array(materialBuffer.debugData, 0, 1)[0]).toBe(1);
  model.setMaterial(null);
  expect(model._getBindGroupCacheKeys()).toEqual({});
  model.setMaterial(material);
  const destroyMaterial = vi.spyOn(material, 'destroy');
  model.destroy();
  expect(destroyMaterial).not.toHaveBeenCalled();
  expect(conflictingBuffer.destroyed).toBe(false);
  material.destroy();
  conflictingBuffer.destroy();
  device.destroy();
});

it('GPUVectorModel manages module uniforms without geometry or material policy', () => {
  const device = new NullDevice({});
  const shaderInputs = new ShaderInputs({surface: materialModule});
  const model = new GPUVectorModel(device, {vs: VERTEX_SHADER, fs: FRAGMENT_SHADER, shaderInputs});
  shaderInputs.setProps({surface: {value: 4}});
  model.predraw(device.commandEncoder);
  const uniformBuffer = model.bindings['surfaceUniforms'] as Buffer;
  expect(new Float32Array(uniformBuffer.debugData, 0, 1)[0]).toBe(4);
  expect('setGeometryVectors' in model).toBe(true);
  expect('setMaterial' in model).toBe(false);
  model.destroy();
  expect(uniformBuffer.destroyed).toBe(true);
  device.destroy();
});

it.each([
  undefined,
  2,
  0
])('Model preserves legacy indexed draw counts with vertexCount %s', vertexCount => {
  const device = new NullDevice({});
  const positions = device.createBuffer({data: new Float32Array(12)});
  const indices = device.createBuffer({
    data: new Uint16Array([0, 1, 2, 2, 1, 3]),
    usage: Buffer.INDEX
  });
  const geometry = new GPUGeometry({
    attributes: {positions},
    indices,
    topology: 'triangle-list',
    vertexCount: 3,
    bufferLayout: [{name: 'positions', format: 'float32x3'}]
  });
  const model = new Model(device, {
    vs: VERTEX_SHADER,
    fs: FRAGMENT_SHADER,
    shaderLayout: SHADER_LAYOUT,
    geometry,
    ...(vertexCount === undefined ? {} : {vertexCount})
  });
  const renderPass = device.getDefaultRenderPass();
  const indexCounts: (number | undefined)[] = [];
  const draw = renderPass.draw.bind(renderPass);
  renderPass.draw = options => {
    indexCounts.push(options.indexCount);
    return draw(options);
  };
  expect(model.draw(renderPass)).toBe(true);
  expect(indexCounts).toEqual([vertexCount ?? 3]);
  model.destroy();
  renderPass.destroy();
  device.destroy();
});

it.each([
  undefined,
  2
])('switching typed geometry to legacy geometry retains only caller index count %s', indexCount => {
  const device = new NullDevice({});
  const indices = device.createBuffer({
    data: new Uint16Array([0, 1, 2, 2, 1, 3]),
    usage: Buffer.INDEX
  });
  const indexVector = new GPUVector({
    name: 'indices',
    type: 'data',
    format: 'uint16',
    data: [new GPUData({buffer: indices, bufferOwnership: 'borrow', format: 'uint16', length: 6})]
  });
  const model = new Model(device, {
    vs: VERTEX_SHADER,
    fs: FRAGMENT_SHADER,
    geometry: new GPUVectorGeometry({attributes: {}, indices: indexVector})
  });
  if (indexCount !== undefined) model.setIndexCount(indexCount);
  model.setGeometry(
    new GPUGeometry({
      attributes: {},
      indices,
      vertexCount: 3,
      topology: 'triangle-list',
      bufferLayout: []
    })
  );
  expect(model.indexCount).toBe(indexCount);
  expect(model.vertexCount).toBe(3);
  model.destroy();
  device.destroy();
});

it('Model accepts indexed legacy attributes with unequal spare capacity', () => {
  const device = new NullDevice({});
  const positions = device.createBuffer({byteLength: 4 * 12});
  const colors = device.createBuffer({byteLength: 8 * 4});
  const indices = device.createBuffer({
    data: new Uint16Array([0, 1, 2, 2, 1, 3]),
    usage: Buffer.INDEX
  });
  const geometry = new GPUGeometry({
    attributes: {positions, colors},
    indices,
    vertexCount: 6,
    topology: 'triangle-list',
    bufferLayout: [
      {name: 'positions', format: 'float32x3'},
      {name: 'colors', format: 'unorm8x4'}
    ]
  });
  const model = new Model(device, {
    vs: VERTEX_SHADER,
    fs: FRAGMENT_SHADER,
    geometry,
    shaderLayout: SHADER_LAYOUT
  });
  expect(model.vertexCount).toBe(6);
  expect(model.indexCount).toBeUndefined();
  model.destroy();
  device.destroy();
});

it.each([
  'legacy',
  'vector',
  'caller-managed vector'
] as const)('Model keeps shared %s geometry usable after destroying another model', kind => {
  const device = new NullDevice({});
  const owner = new (class extends Resource {})();
  const source = new CubeGeometry({indices: true});
  const geometryOwner = kind === 'caller-managed vector' ? null : owner;
  const geometry =
    kind === 'legacy'
      ? makeGPUGeometry(device, source, {owner: geometryOwner})
      : makeGPUVectorGeometry(device, source, {owner: geometryOwner});
  const backing =
    geometry instanceof GPUGeometry ? geometry : (geometry.ownedResources[0] as GPUGeometry);
  const vertexBuffer = backing.attributes.geometry;
  const indexBuffer = backing.indices!;
  const destroyVertex = vi.spyOn(vertexBuffer, 'destroy');
  const destroyIndex = vi.spyOn(indexBuffer, 'destroy');
  const props = {vs: VERTEX_SHADER, fs: FRAGMENT_SHADER, shaderLayout: SHADER_LAYOUT};
  const first = new Model(device, {...props, geometry});
  const second = new Model(device, props);
  second.setGeometry(geometry);
  const renderPass = device.getDefaultRenderPass();

  try {
    expect(geometry.owner).toBe(geometryOwner);
    first.destroy();
    expect(vertexBuffer.destroyed).toBe(false);
    expect(indexBuffer.destroyed).toBe(false);
    expect(second.draw(renderPass)).toBe(true);

    second.setGeometry(null);
    expect(geometry.owner).toBe(geometryOwner);
    expect(vertexBuffer.destroyed).toBe(false);
    if (geometryOwner) geometryOwner.destroy();
    else geometry.destroy();
    expect(destroyVertex).toHaveBeenCalledTimes(1);
    expect(destroyIndex).toHaveBeenCalledTimes(1);
  } finally {
    first.destroy();
    second.destroy();
    renderPass.destroy();
    owner.destroy();
    geometry.destroy();
    device.destroy();
  }
});

it.each([false, true])('Model adopts unowned vector geometry (setter: %s)', useSetter => {
  const device = new NullDevice({});
  const geometry = makeGPUVectorGeometry(device, new CubeGeometry({indices: true}));
  const props = {vs: VERTEX_SHADER, fs: FRAGMENT_SHADER, shaderLayout: SHADER_LAYOUT};
  const model = new Model(device, useSetter ? props : {...props, geometry});
  try {
    if (useSetter) model.setGeometry(geometry);
    expect(geometry.owner).toBe(model);
    if (useSetter) model.setGeometry(null);
    else model.destroy();
    expect(geometry.destroyed).toBe(true);
  } finally {
    model.destroy();
    geometry.destroy();
    device.destroy();
  }
});

it.each([
  'legacy',
  'vector'
] as const)('Model rejects destroyed %s geometry before changing state', kind => {
  using device = new NullDevice({});
  const source = new Geometry({
    topology: 'triangle-list',
    attributes: {POSITION: {size: 3, value: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0])}}
  });
  const replacement = new CubeGeometry({indices: true});
  const destroyedGeometry =
    kind === 'legacy'
      ? makeGPUGeometry(device, replacement)
      : makeGPUVectorGeometry(device, replacement);
  destroyedGeometry.destroy();

  const props = {vs: VERTEX_SHADER, fs: FRAGMENT_SHADER, shaderLayout: SHADER_LAYOUT};
  const createBuffer = vi.spyOn(device, 'createBuffer');
  const createPipeline = vi.spyOn(device, 'createRenderPipeline');
  const createVertexArray = vi.spyOn(device, 'createVertexArray');
  expect(() => new Model(device, {...props, geometry: destroyedGeometry})).toThrow();
  expect(createBuffer).not.toHaveBeenCalled();
  expect(createPipeline).not.toHaveBeenCalled();
  expect(createVertexArray).not.toHaveBeenCalled();

  using model = new Model(device, {...props, geometry: source});
  const previous = model._gpuGeometry;
  expect(() => model.setGeometry(destroyedGeometry)).toThrow();
  expect(model.vertexCount).toBe(3);
  expect(model.sourceGeometry).toBe(source);
  expect(model._gpuGeometry).toBe(previous);
  expect(previous?.owner).toBe(model);
});

it('keeps the backing buffers alive when rebinding an adopted geometry child', () => {
  const device = new NullDevice({});
  const geometry = makeGPUVectorGeometry(device, new CubeGeometry({indices: true}));
  const backing = geometry.ownedResources[0] as GPUGeometry;
  const model = new Model(device, {
    vs: VERTEX_SHADER,
    fs: FRAGMENT_SHADER,
    shaderLayout: SHADER_LAYOUT,
    geometry
  });
  const pass = device.getDefaultRenderPass();
  try {
    model.setGeometry(backing);
    expect(geometry.owner).toBe(model);
    expect(backing.indices!.destroyed).toBe(false);
    expect(model.draw(pass)).toBe(true);
    model.setGeometry(null);
    expect(geometry.destroyed).toBe(true);
    expect(backing.indices!.destroyed).toBe(true);
  } finally {
    model.destroy();
    pass.destroy();
    device.destroy();
  }
});
