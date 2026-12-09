// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import {getTestDevices, getWebGLTestDevice} from '@luma.gl/core/test-utils';
import {ClipSpace, Model, ShaderInputs} from '@luma.gl/engine/api';
import {
  createPrefilteredEnvironment,
  getPBREnvironmentBindings,
  getPBREnvironmentUniforms
} from '@luma.gl/engine/lighting';
import {createPBRMaterial, createPBRMaterialFactory} from '@luma.gl/engine/materials';
import {pbrMaterial, pbrScene} from '@luma.gl/shaders';

test('shared PBR materials and environment bindings render on both backends', async context => {
  const webglDevice = await getWebGLTestDevice();
  const devices = [...(await getTestDevices(['webgpu'])), ...(webglDevice ? [webglDevice] : [])];
  if (!devices.length) return context.skip('No rendering device');
  for (const device of devices) {
    const source = device.createTexture({
      width: 2,
      height: 1,
      format: 'rgba8unorm',
      data: new Uint8Array([255, 255, 255, 255, 255, 255, 255, 255])
    });
    const environment = createPrefilteredEnvironment(device, {
      source,
      format: 'rgba8unorm',
      size: 2,
      irradianceSize: 2,
      brdfLUTSize: 2,
      sampleCount: 8
    });
    const factory = createPBRMaterialFactory(device);
    const materials = [
      createPBRMaterial(device, {factory, uniforms: {baseColorFactor: [1, 0, 0, 1]}}),
      createPBRMaterial(device, {factory, uniforms: {baseColorFactor: [0, 1, 0, 1]}})
    ];
    const target = device.createTexture({
      width: 4,
      height: 4,
      format: 'rgba8unorm',
      usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
    });
    const framebuffer = device.createFramebuffer({colorAttachments: [target]});
    const readback = device.createBuffer({
      byteLength: 1024,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    const models = materials.map(
      material =>
        new ClipSpace(device, {
          material,
          colorAttachmentFormats: ['rgba8unorm'],
          modules: [pbrMaterial, pbrScene],
          shaderInputs: new ShaderInputs({pbrMaterial, pbrScene}),
          defines: {USE_IBL: true},
          bindings: getPBREnvironmentBindings(environment.textures),
          parameters: {depthWriteEnabled: false},
          source: `@fragment fn fragmentMain() -> @location(0) vec4f {
        let light = textureSample(pbr_diffuseEnvSampler, pbr_diffuseEnvSamplerSampler, vec3f(0, 0, 1)).rgb;
        return vec4f(pbrMaterial.baseColorFactor.rgb * light * pbrScene.environmentIntensity, 1);
      }`,
          fs: `#version 300 es
      out vec4 fragmentColor;
      void main() {
        vec3 light = texture(pbr_diffuseEnvSampler, vec3(0, 0, 1)).rgb;
        fragmentColor = vec4(pbrMaterial.baseColorFactor.rgb * light * pbrScene.environmentIntensity, 1);
      }`
        })
    );
    try {
      for (const [index, model] of models.entries()) {
        model.shaderInputs.setProps({
          pbrScene: getPBREnvironmentUniforms({...environment.textures, intensity: 0.5})
        });
        const pass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 1]});
        model.draw(pass);
        pass.end();
        device.submit();
        target.readBuffer({width: 1, height: 1}, readback);
        const pixels = await readback.readAsync();
        expect(pixels[index], device.type).toBeGreaterThan(120);
        expect(pixels[1 - index], device.type).toBeLessThan(3);
      }
      models[0].destroy();
      materials[0].destroy();
      expect(environment.textures.diffuseTexture.destroyed).toBe(false);
      expect(materials[1].factory).toBe(factory);
    } finally {
      for (const model of models) model.destroy();
      for (const material of materials) material.destroy();
      readback.destroy();
      framebuffer.destroy();
      target.destroy();
      environment.destroy();
      source.destroy();
    }
  }
});

test('loaded environment uploads resolve complete borrowed cubemaps and specular mips', async context => {
  const {loadPBREnvironment, resolveLoadedPBREnvironment} = await import('@luma.gl/engine/gltf');
  const webglDevice = await getWebGLTestDevice();
  const devices = [...(await getTestDevices(['webgpu'])), ...(webglDevice ? [webglDevice] : [])];
  if (!devices.length) return context.skip('No rendering device');
  for (const device of devices) {
    const loaded = loadPBREnvironment(device, {
      brdfLutUrl: 'lookup',
      getTexUrl: (name, face, level) => `${name}-${face}-${level}`,
      specularMipLevels: 2,
      loadImage: async url => {
        const width = url.endsWith('-1') ? 1 : 2;
        return new ImageData(new Uint8ClampedArray(width * width * 4).fill(255), width, width);
      }
    });
    try {
      const environment = await resolveLoadedPBREnvironment(loaded);
      expect(environment.specularTexture.mipLevels, device.type).toBe(2);
      expect(loaded.specularEnvSampler.sampler.props.mipmapFilter).toBe('linear');
      expect(getPBREnvironmentUniforms(environment).environmentMipCount).toBe(2);
      expect(getPBREnvironmentBindings(environment).pbr_diffuseEnvSampler).toBe(
        loaded.diffuseEnvSampler.texture
      );
    } finally {
      loaded.diffuseEnvSampler.destroy();
      loaded.specularEnvSampler.destroy();
      loaded.brdfLutTexture.destroy();
    }
  }
});

test('environment directions use a local basis before scene rotation on both backends', async context => {
  const devices = await getTestDevices(['webgl', 'webgpu']);
  if (!devices.length) return context.skip('No rendering device');

  for (const device of devices) {
    using target = device.createTexture({
      width: 2,
      height: 1,
      format: 'rgba8unorm',
      usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
    });
    using framebuffer = device.createFramebuffer({colorAttachments: [target]});
    using readback = device.createBuffer({
      byteLength: 256,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    using environment = device.createTexture({dimension: 'cube', width: 1, height: 1});
    using brdf = device.createTexture({width: 1, height: 1});
    using model = new ClipSpace(device, {
      bindings: {
        pbr_diffuseEnvSampler: environment,
        pbr_specularEnvSampler: environment,
        pbr_brdfLUT: brdf
      },
      colorAttachmentFormats: ['rgba8unorm'],
      modules: [pbrMaterial],
      defines: {USE_IBL: true, USE_SCENE_ENVIRONMENT: true},
      parameters: {depthWriteEnabled: false},
      source: `@fragment fn fragmentMain(@builtin(position) position: vec4f) -> @location(0) vec4f {
        var up = vec3f(0.0, 0.0, 1.0);
        var forward = vec3f(0.0, 1.0, 0.0);
        if (position.x >= 1.0) {
          up = vec3f(0.0, 1.0, 0.0);
          forward = vec3f(0.0, 0.0, -1.0);
        }
        let basis = mat3x3f(vec3f(1.0, 0.0, 0.0), forward, up);
        let direction = pbr_getEnvironmentDirection(vec3f(0.0, 0.0, 1.0), basis);
        return vec4f(direction * 0.5 + vec3f(0.5), 1.0);
      }`,
      fs: `#version 300 es
      out vec4 fragmentColor;
      void main() {
        bool useLocalBasis = gl_FragCoord.x >= 1.0;
        vec3 up = useLocalBasis ? vec3(0, 1, 0) : vec3(0, 0, 1);
        vec3 forward = useLocalBasis ? vec3(0, 0, -1) : vec3(0, 1, 0);
        mat3 basis = mat3(vec3(1, 0, 0), forward, up);
        vec3 direction = pbr_getEnvironmentDirection(vec3(0, 0, 1), basis);
        fragmentColor = vec4(direction * 0.5 + vec3(0.5), 1.0);
      }`
    });
    model.shaderInputs.setProps({pbrScene: {environmentRotation: Math.PI / 2}});
    const pass = device.beginRenderPass({
      framebuffer,
      clearColor: [0, 0, 0, 0],
      parameters: {viewport: [0, 0, 2, 1]}
    });
    try {
      expect(model.draw(pass), device.type).toBe(true);
    } finally {
      pass.end();
    }
    device.submit();
    target.readBuffer({width: 2, height: 1}, readback);
    const pixels = await readback.readAsync();
    // Scene rotation carries +Z to -X in the first pixel and leaves the second pixel's local +Y up.
    const expected = [0, 128, 128, 255, 128, 255, 128, 255];
    for (const [index, channel] of expected.entries()) {
      expect(
        Math.abs(pixels[index] - channel),
        device.type + ' channel ' + index + ': ' + Array.from(pixels.slice(0, 8)).join(', ')
      ).toBeLessThanOrEqual(1);
    }
  }
});

test('explicit PBR view and environment inputs control the specular cubemap lookup', async context => {
  const devices = await getTestDevices(['webgl', 'webgpu']);
  if (!devices.length) return context.skip('No rendering device');

  for (const device of devices) {
    using target = device.createTexture({
      width: 3,
      height: 1,
      format: 'rgba8unorm',
      usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
    });
    using framebuffer = device.createFramebuffer({colorAttachments: [target]});
    using readback = device.createBuffer({
      byteLength: 256,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    using environment = device.createTexture({dimension: 'cube', width: 1, height: 1});
    const faceColors = [
      [0, 0, 0, 255],
      [0, 255, 0, 255],
      [0, 0, 255, 255],
      [0, 0, 0, 255],
      [255, 0, 0, 255],
      [0, 0, 0, 255]
    ];
    for (const [face, color] of faceColors.entries()) {
      environment.writeData(new Uint8Array(color), {z: face, depthOrArrayLayers: 1});
    }
    using brdf = device.createTexture({
      width: 1,
      height: 1,
      data: new Uint8Array([255, 0, 0, 255])
    });
    using material = createPBRMaterial(device, {
      uniforms: {IBLenabled: true, metallicRoughnessValues: [1, 0]}
    });
    using model = new Model(device, {
      vertexCount: 3,
      vertexEntryPoint: 'vertexMain',
      fragmentEntryPoint: 'fragmentMain',
      material,
      shaderInputs: new ShaderInputs({pbrMaterial, pbrScene}),
      bindings: {
        pbr_diffuseEnvSampler: environment,
        pbr_specularEnvSampler: environment,
        pbr_brdfLUT: brdf
      },
      colorAttachmentFormats: ['rgba8unorm'],
      modules: [pbrMaterial, pbrScene],
      defines: {USE_IBL: true, USE_SCENE_ENVIRONMENT: true, HAS_NORMALS: true},
      parameters: {depthWriteEnabled: false},
      source: `@vertex fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> @builtin(position) vec4f {
        let vertices = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
        return vec4f(vertices[vertexIndex], 0, 1);
      }
      @fragment fn fragmentMain(@builtin(position) position: vec4f) -> @location(0) vec4f {
        pbr_setSurfaceInputs(vec3f(position.xy, 0), vec3f(0, 0, 1), mat3x3f(), position.xy, position.xy);
        var view = vec3f(0, 0, 1);
        var basis = mat3x3f(vec3f(1, 0, 0), vec3f(0, 1, 0), vec3f(0, 0, 1));
        if (position.x >= 2.0) {
          basis = mat3x3f(vec3f(1, 0, 0), vec3f(0, 0, -1), vec3f(0, 1, 0));
        } else if (position.x >= 1.0) {
          view = normalize(vec3f(2, 0, 1));
        }
        return pbr_filterColorWithView(vec4f(1), view, basis);
      }`,
      fs: `#version 300 es
      out vec4 fragmentColor;
      void main() {
        vec3 view = vec3(0, 0, 1);
        mat3 basis = mat3(1.0);
        if (gl_FragCoord.x >= 2.0) {
          basis = mat3(vec3(1, 0, 0), vec3(0, 0, -1), vec3(0, 1, 0));
        } else if (gl_FragCoord.x >= 1.0) {
          view = normalize(vec3(2, 0, 1));
        }
        fragmentColor = pbr_filterColorWithView(vec4(1), view, basis);
      }`,
      vs: `#version 300 es
      void main() {
        vec2 vertices[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
        vec2 position = vertices[gl_VertexID];
        pbr_setSurfaceInputs(vec3(position, 0), vec3(0, 0, 1), mat3(1), position, position);
        gl_Position = vec4(position, 0, 1);
      }`
    });
    model.shaderInputs.setProps({
      pbrScene: {environmentIntensity: 1, environmentRotation: 0, environmentMipCount: 1}
    });
    const pass = device.beginRenderPass({
      framebuffer,
      clearColor: [0, 0, 0, 0],
      parameters: {viewport: [0, 0, 3, 1]}
    });
    try {
      expect(model.draw(pass), device.type).toBe(true);
    } finally {
      pass.end();
    }
    device.submit();
    target.readBuffer({width: 3, height: 1}, readback);
    const pixels = await readback.readAsync();
    // The view redirects the reflection from +Z to -X. The basis redirects +Z to +Y.
    const expected = [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255];
    const rendered = Array.from(pixels.slice(0, expected.length));
    expect(rendered, device.type + ': ' + rendered.join(', ')).toEqual(expected);
  }
});
