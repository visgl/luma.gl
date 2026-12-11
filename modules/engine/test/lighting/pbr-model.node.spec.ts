// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Matrix4} from '@math.gl/core/matrix';
import {expect, test} from 'vitest';
import {getNullTestDevice} from '@luma.gl/core/test-utils';
import {Geometry} from '@luma.gl/engine/api';
import {
  createPBRModel,
  getPBRProjectionProps,
  getPBRGeometryDefines,
  PBR_MODEL_WGSL_SHADER
} from '@luma.gl/engine/lighting';
import {createPBRMaterial} from '@luma.gl/engine/materials';
import {pbrMaterial, pbrScene, skin, WGSLShaderAssembler} from '@luma.gl/shaders';

const platformInfo = {
  type: 'webgpu' as const,
  shaderLanguage: 'wgsl' as const,
  shaderLanguageVersion: 300,
  gpu: 'test',
  features: new Set<string>()
};

test('standalone WGSL compiles skin, instancing and material features without scene bindings', () => {
  for (const defines of [
    {},
    {
      HAS_NORMALS: true,
      HAS_TANGENTS: true,
      HAS_UV: true,
      HAS_UV_1: true,
      HAS_COLORS: true,
      HAS_RGBA_COLORS: true,
      HAS_SKIN: true,
      HAS_INSTANCING: true
    }
  ]) {
    const shader = new WGSLShaderAssembler().assembleWGSLShader({
      platformInfo,
      source: PBR_MODEL_WGSL_SHADER,
      modules: [pbrMaterial, pbrScene, skin],
      defines
    });
    expect(shader.shaderLayout?.attributes?.length).toBeGreaterThan(0);
    expect(shader.source).not.toMatch(
      /sceneWorldMatrices|instanceMetadata|instanceIdentifier|shadow_get/
    );
  }
});

test('standalone factory preserves semantic geometry, borrows materials and defaults to linear output', async () => {
  const device = await getNullTestDevice();
  const geometry = new Geometry({
    attributes: {POSITION: {size: 3, value: new Float32Array([-1, -1, 0, 1, -1, 0, 0, 1, 0])}}
  });
  const material = createPBRMaterial(device);
  const model = createPBRModel(device, {geometry, material});
  expect(Object.keys(geometry.attributes)).toEqual(['POSITION']);
  expect(model.material).toBe(material);
  expect(model.shaderInputs.getUniformValues().pbrScene).toMatchObject({
    toneMapMode: 0,
    outputEncoding: 0
  });
  expect(getPBRGeometryDefines(geometry).HAS_NORMALS).toBe(false);
  model.destroy();
  material.setProps({pbrMaterial: {metallicRoughnessValues: [0.5, 0.3]}});
  expect(material.shaderInputs.getUniformValues().pbrMaterial.metallicRoughnessValues).toEqual([
    0.5, 0.3
  ]);
  material.destroy();
});

test('PBR projection preserves its inputs and applies inverse transpose to normals', () => {
  const model = new Matrix4().scale([2, 4, -1]);
  const viewProjection = new Matrix4().translate([1, 2, 3]);
  const props = getPBRProjectionProps(model, viewProjection, [0, 0, 4]);
  expect(props.modelMatrix).toBe(model);
  expect(props.camera).toEqual([0, 0, 4]);
  expect(props.normalMatrix.equals(new Matrix4().scale([0.5, 0.25, -1]))).toBe(true);
  expect(
    props.modelViewProjectionMatrix.equals(new Matrix4().translate([1, 2, 3]).scale([2, 4, -1]))
  ).toBe(true);
  expect(viewProjection.equals(new Matrix4().translate([1, 2, 3]))).toBe(true);
  expect(model.equals(new Matrix4().scale([2, 4, -1]))).toBe(true);
});

test('packed instance matrices exclude manual column bindings', async () => {
  const device = await getNullTestDevice();
  const material = createPBRMaterial(device);
  const buffer = device.createBuffer({byteLength: 64});
  try {
    for (const attribute of [
      'instanceMatrices',
      'instanceModelMatrixCol0',
      'instanceModelMatrixCol3'
    ]) {
      expect(() =>
        createPBRModel(device, {
          material,
          instanceMatrices: {buffer, count: 1},
          attributes: {[attribute]: buffer}
        })
      ).toThrow();
    }
  } finally {
    buffer.destroy();
    material.destroy();
  }
});
