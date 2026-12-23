// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer, DeviceFeatures, Texture} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {
  getEffectiveWebGPUFeatureLevel,
  getWebGPUFeaturesToRequest,
  getRequiredWebGPULimits,
  getWebGPUFeatureLevel,
  getWebGPURequestAdapterOptions,
  webgpuAdapter
} from '../../../../src/webgpu/adapter/webgpu-adapter';
import {isHighDynamicRangeCanvasConfiguration} from '../../../../src/webgpu/adapter/webgpu-canvas-context';

it('WebGPUAdapter imports from the ESM package entry without circular init errors', async () => {
  void 0;

  // Import the local entry file directly to avoid workspace alias resolution mixing src/dist modules.
  // This regression is about entry-module initialization, not package alias behavior.
  const webgpuModule = await import('../../../../src/webgpu/index');

  expect(webgpuModule.webgpuAdapter.type, 'exports a WebGPU adapter instance').toBe('webgpu');
  expect(webgpuModule.WebGPUDevice.name, 'exports the WebGPU device class').toBe('WebGPUDevice');
});

it('opts into supported shader and texture-view extensions', () => {
  const requested = [
    'primitive-index',
    'texture-component-swizzle',
    'subgroup-size-control',
    'atomic-vec2u-min-max'
  ] as const;
  const available = new Set(requested) as GPUSupportedFeatures;
  expect(
    getWebGPUFeaturesToRequest(available, {
      requestedFeatureLevel: 'core',
      optionalFeatures: requested
    })
  ).toEqual(requested);
  const subset = new Set(['texture-component-swizzle']) as GPUSupportedFeatures;
  expect(
    getWebGPUFeaturesToRequest(subset, {requestedFeatureLevel: 'core', optionalFeatures: requested})
  ).toEqual(['texture-component-swizzle']);
});

it('getRequiredWebGPULimits reads non-enumerable supported limits directly', () => {
  const supportedLimits = {} as GPUSupportedLimits;
  Object.defineProperties(supportedLimits, {
    maxBufferSize: {value: 4096, enumerable: false},
    maxStorageBufferBindingSize: {value: 2048, enumerable: false}
  });

  const requiredLimits = getRequiredWebGPULimits(supportedLimits);

  expect(Object.keys(supportedLimits), 'the test limits are not enumerable').toEqual([]);
  expect(requiredLimits.maxBufferSize, 'buffer size is still requested').toBe(4096);
  expect(
    requiredLimits.maxStorageBufferBindingSize,
    'storage binding size is still requested'
  ).toBe(2048);
  void 0;
});

it('WebGPUAdapter feature level helpers map luma props to WebGPU requests', () => {
  expect(getWebGPUFeatureLevel({}), 'defaults to core').toBe('core');
  expect(() =>
    // @ts-expect-error JavaScript callers can still pass the removed profile name.
    getWebGPUFeatureLevel({featureLevel: 'max'})
  ).toThrow('Unsupported WebGPU feature level: max');
  expect(getWebGPUFeatureLevel({featureLevel: 'core-max'}), 'explicit level is returned').toBe(
    'core-max'
  );
  expect(
    getWebGPUFeatureLevel({featureLevel: 'compatibility'}),
    'compatibility level is returned'
  ).toBe('compatibility');
  expect(
    getWebGPUFeatureLevel({featureLevel: 'best-available'}),
    'best available level is returned'
  ).toBe('best-available');

  expect(
    getWebGPURequestAdapterOptions({powerPreference: 'default'}),
    'core requests core and omits default power preference'
  ).toEqual({featureLevel: 'core'});
  expect(
    getWebGPURequestAdapterOptions({featureLevel: 'core-max', powerPreference: 'low-power'}),
    'core-max requests a core adapter'
  ).toEqual({featureLevel: 'core', powerPreference: 'low-power'});
  expect(
    getWebGPURequestAdapterOptions({featureLevel: 'compatibility'}),
    'compatibility requests a compatibility adapter'
  ).toEqual({featureLevel: 'compatibility'});
  expect(
    getWebGPURequestAdapterOptions({featureLevel: 'best-available'}),
    'best available starts from a compatibility adapter'
  ).toEqual({featureLevel: 'compatibility'});

  void 0;
});

it('requests unaligned compressed textures only when the adapter exposes them', () => {
  const available = new Set(['texture-compression-unaligned']) as GPUSupportedFeatures;
  const unavailable = new Set<string>() as GPUSupportedFeatures;
  expect(
    getWebGPUFeaturesToRequest(available, {
      requestedFeatureLevel: 'core',
      optionalFeatures: ['texture-compression-unaligned']
    })
  ).toEqual(['texture-compression-unaligned']);
  expect(
    getWebGPUFeaturesToRequest(unavailable, {
      requestedFeatureLevel: 'core',
      optionalFeatures: ['texture-compression-unaligned']
    })
  ).toEqual([]);
});

it('WebGPUAdapter feature helpers keep requested profiles separate', () => {
  const coreFeatures = new Set([
    'core-features-and-limits',
    'texture-compression-bc'
  ]) as GPUSupportedFeatures;
  const compatibilityFeatures = new Set(['texture-compression-bc']) as GPUSupportedFeatures;

  expect(
    getWebGPUFeaturesToRequest(coreFeatures, {requestedFeatureLevel: 'core'}),
    'core does not request optional features'
  ).toEqual([]);
  expect(
    getWebGPUFeaturesToRequest(coreFeatures, {
      requestedFeatureLevel: 'core',
      requiredFeatures: ['texture-compression-bc'],
      optionalFeatures: ['subgroups', 'texture-compression-bc']
    }),
    'core requests supported targeted features and ignores unsupported or duplicate entries'
  ).toEqual(['texture-compression-bc']);
  expect(
    getWebGPUFeaturesToRequest(coreFeatures, {requestedFeatureLevel: 'core-max'}),
    'core-max requests all adapter features'
  ).toEqual(['core-features-and-limits', 'texture-compression-bc']);
  expect(
    getWebGPUFeaturesToRequest(coreFeatures, {requestedFeatureLevel: 'compatibility'}),
    'compatibility does not opt into core'
  ).toEqual([]);
  expect(
    getWebGPUFeaturesToRequest(coreFeatures, {requestedFeatureLevel: 'best-available'}),
    'best available opts into core when exposed'
  ).toEqual(['core-features-and-limits']);
  expect(
    getWebGPUFeaturesToRequest(compatibilityFeatures, {requestedFeatureLevel: 'best-available'}),
    'best available stays compatibility when core is unavailable'
  ).toEqual([]);

  expect(
    getEffectiveWebGPUFeatureLevel('compatibility', compatibilityFeatures),
    'compatibility reports compatibility without the core feature'
  ).toBe('compatibility');
  expect(
    getEffectiveWebGPUFeatureLevel('compatibility', coreFeatures),
    'the created device feature identifies an upgraded core device'
  ).toBe('core');
  expect(
    getEffectiveWebGPUFeatureLevel('best-available', coreFeatures),
    'best available reports core after opting in'
  ).toBe('core');
  expect(
    getEffectiveWebGPUFeatureLevel('best-available', compatibilityFeatures),
    'best available reports compatibility when core is unavailable'
  ).toBe('compatibility');

  void 0;
});

it('compatibility-max opts into adapter features without upgrading to core', () => {
  const features = new Set([
    'core-features-and-limits',
    'texture-compression-bc'
  ]) as GPUSupportedFeatures;
  expect(getWebGPURequestAdapterOptions({featureLevel: 'compatibility-max'})).toEqual({
    featureLevel: 'compatibility'
  });
  expect(
    getWebGPUFeaturesToRequest(features, {requestedFeatureLevel: 'compatibility-max'})
  ).toEqual(['texture-compression-bc']);
  expect(
    getEffectiveWebGPUFeatureLevel('compatibility-max', new Set() as GPUSupportedFeatures)
  ).toBe('compatibility');
});

it('compatibility-max requests an adapter limit and respects explicit overrides', async context => {
  const adapter = await navigator.gpu?.requestAdapter({featureLevel: 'compatibility'});
  const standardDevice = await getWebGPUTestDevice('compatibility');
  if (!adapter || standardDevice?.info.featureLevel !== 'compatibility') {
    context.skip();
    return;
  }

  const device = await webgpuAdapter.create({
    featureLevel: 'compatibility-max',
    requiredLimits: {maxComputeWorkgroupsPerDimension: 65_535}
  });
  try {
    expect(device.info.featureLevel).toBe('compatibility');
    expect(device.handle.features.has('core-features-and-limits')).toBe(false);
    expect(device.limits.maxBufferSize).toBe(adapter.limits.maxBufferSize);
    expect(device.handle.limits.maxComputeWorkgroupsPerDimension).toBe(65_535);
  } finally {
    device.destroy();
  }
});

it('isHighDynamicRangeCanvasConfiguration verifies accepted HDR presentation', () => {
  const standardConfiguration = {
    format: 'rgba16float',
    toneMapping: {mode: 'standard'}
  } as GPUCanvasConfigurationOut;
  const highDynamicRangeConfiguration = {
    format: 'rgba16float',
    toneMapping: {mode: 'extended'}
  } as GPUCanvasConfigurationOut;

  expect(
    isHighDynamicRangeCanvasConfiguration(standardConfiguration),
    'floating-point presentation without extended tone mapping is not HDR'
  ).toBe(false);
  expect(
    isHighDynamicRangeCanvasConfiguration(highDynamicRangeConfiguration),
    'floating-point presentation with extended tone mapping is HDR'
  ).toBe(true);
  expect(
    isHighDynamicRangeCanvasConfiguration(null),
    'an unavailable configuration cannot verify HDR support'
  ).toBe(false);
  void 0;
});

it('samples a texture and sampler from separate resource table slots', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device?.features.has('sampling-resource-table')) skip('No sampling resource tables');
  using sampler = device.createSampler({});
  using source = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.SAMPLE | Texture.COPY_DST
  });
  source.writeData(Uint8Array.of(255, 0, 0, 255));
  using table = device.createResourceTable({slots: {0: source.view, 2: sampler}});
  const slot = table.insert(source.view);
  expect(slot).toBe(1);
  table.remove(slot);

  const extension = device.handle.features.has('chromium-experimental-sampling-resource-table')
    ? 'chromium_experimental_resource_table'
    : 'resource_table';
  using shader = device.createShader({
    source: `
enable ${extension};
@vertex fn vertex(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let positions = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
  return vec4f(positions[index], 0, 1);
}
@fragment fn fragment() -> @location(0) vec4f {
  let view = getResource<texture_2d<f32>>(0u);
  let sampling = getResource<sampler>(2u);
  return textureSampleLevel(view, sampling, vec2f(0.5), 0.0);
}`
  });
  using pipeline = device.createRenderPipeline({
    vs: shader,
    fs: shader,
    vertexEntryPoint: 'vertex',
    fragmentEntryPoint: 'fragment',
    shaderLayout: {attributes: [], bindings: [], usesResourceTable: true},
    colorAttachmentFormats: ['rgba8unorm']
  });
  using destination = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER | Texture.COPY_SRC
  });
  using framebuffer = device.createFramebuffer({colorAttachments: [destination]});
  const pass = device.beginRenderPass({framebuffer, resourceTable: table});
  pass.setPipeline(pipeline);
  pass.draw({vertexCount: 3});
  pass.end();
  device.submit();
  using readback = device.createBuffer({byteLength: 256, usage: Buffer.COPY_DST | Buffer.MAP_READ});
  destination.readBuffer({}, readback);
  expect(Array.from((await readback.readAsync()).slice(0, 4))).toEqual([255, 0, 0, 255]);
});

it('filters disabled features from membership and iteration without modifying input lists', () => {
  const supported = ['subgroups', 'timestamp-query'] as const;
  const features = new DeviceFeatures(supported, ['subgroups', 'subgroups', 'shader-f16']);
  expect(features.has('subgroups')).toBe(false);
  expect(Array.from(features)).toEqual(['timestamp-query']);
  expect(supported).toEqual(['subgroups', 'timestamp-query']);
});

it('excludes disabled WebGPU features from optional, debug and maximum profile requests', () => {
  const supported = new Set([
    'timestamp-query',
    'subgroups',
    'shader-f16',
    'chromium-experimental-sampling-resource-table'
  ]) as GPUSupportedFeatures;
  for (const requestedFeatureLevel of [
    'core',
    'compatibility',
    'core-max',
    'compatibility-max',
    'best-available'
  ] as const) {
    expect(
      getWebGPUFeaturesToRequest(supported, {
        requestedFeatureLevel,
        optionalFeatures: ['subgroups', 'shader-f16', 'sampling-resource-table'],
        disabledFeatures: ['timestamp-query', 'subgroups', 'sampling-resource-table'],
        debug: true
      })
    ).toEqual(['shader-f16']);
  }
});

it.each([
  'core-max',
  'compatibility-max'
] as const)('removes disabled native feature aliases from %s requests', requestedFeatureLevel => {
  const supported = new Set([
    'chromium-experimental-snorm16-texture-formats',
    'texture-compression-bc',
    'shader-f16'
  ]) as GPUSupportedFeatures;
  expect(
    getWebGPUFeaturesToRequest(supported, {
      requestedFeatureLevel,
      disabledFeatures: ['snorm16-renderable-webgl', 'texture-compression-bc5-webgl']
    })
  ).toEqual(['shader-f16']);
});
