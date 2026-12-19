// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// SPDX-FileCopyrightText: Copyright (c) 2022 Gregg Tavares

// Forked from https://github.com/greggman/webgpu-utils under MIT license
// Copyright (c) 2022 Gregg Tavares

// The 2D compute path uses the idea of nvpro_pyramid from
// https://github.com/nvpro-samples/vk_compute_mipmaps under Apache-2.0 license
// Copyright (c) 2021-2022 NVIDIA CORPORATION
// One workgroup reduces a tile through several mip levels in workgroup memory.

import type {
  ComputePipeline,
  RenderPipeline,
  Sampler,
  TextureView,
  TextureFormat,
  TextureFormatColor,
  TextureBindingLayout,
  StorageTextureBindingLayout,
  UniformBufferBindingLayout,
  SamplerBindingLayout
} from '../../../api/index';
import {Buffer, Texture, textureFormatDecoder} from '../../../api/index';
import type {WebGPUDevice} from '../webgpu-device';
import type {WebGPUComputePass} from '../resources/webgpu-compute-pass';
import type {WebGPURenderPass} from '../resources/webgpu-render-pass';

type RenderTextureViewDimension = '2d' | '2d-array' | 'cube' | 'cube-array';
type TextureCapability = 'render' | 'filter' | 'store';
type MipmapPath = 'render' | 'compute';

const RENDER_DIMENSIONS: ReadonlyArray<RenderTextureViewDimension> = [
  '2d',
  '2d-array',
  'cube',
  'cube-array'
];

const WORKGROUP_SIZE = {
  x: 4,
  y: 4,
  z: 4
} as const;

/** Workgroup side of the 2D compute kernel. Each thread writes one texel of the first level. */
const COMPUTE_2D_WORKGROUP_SIZE = 16;

/**
 * Most mip levels that one 2D compute dispatch writes.
 * Four storage textures fit the default `maxStorageTexturesPerShaderStage` limit.
 */
const COMPUTE_2D_LEVELS_PER_DISPATCH = 4;

/** Cached shaders, pipelines, samplers and constant buffers for each device. */
const mipmapResourceCaches = new WeakMap<WebGPUDevice, Map<string, CachedMipmapResource>>();

type DestroyableResource = {destroy(): void};

/** A cached resource and the resources that it owns (for example the shaders of a pipeline). */
type CachedMipmapResource = {resource: DestroyableResource; ownedResources: DestroyableResource[]};

const RENDER_SOURCE_SAMPLER_LAYOUT: SamplerBindingLayout = {
  type: 'sampler',
  name: 'sourceSampler',
  group: 0,
  location: 0
};

const COMPUTE_SOURCE_TEXTURE_LAYOUT: TextureBindingLayout = {
  type: 'texture',
  name: 'sourceTexture',
  group: 0,
  location: 0,
  viewDimension: '3d',
  sampleType: 'float'
};

const COMPUTE_UNIFORMS_LAYOUT: UniformBufferBindingLayout = {
  type: 'uniform',
  name: 'uniforms',
  group: 0,
  location: 2
};

/**
 * Generates mip levels from level 0 to the last mip for an existing WebGPU texture.
 */
export function generateMipmapsWebGPU(device: WebGPUDevice, texture: Texture): void {
  if (texture.mipLevels <= 1) {
    return;
  }

  if (texture.dimension === '3d') {
    generateMipmaps3D(device, texture);
    return;
  }

  if (getMipmapPath2D(device, texture) === 'compute') {
    generateMipmapsCompute2D(device, texture);
    return;
  }

  if (RENDER_DIMENSIONS.includes(texture.dimension as RenderTextureViewDimension)) {
    generateMipmapsRender(device, texture);
    return;
  }

  throw new Error(
    `Cannot generate mipmaps for texture dimension "${texture.dimension}" with WebGPU.`
  );
}

/**
 * Selects the path for a 2D texture. The compute path needs a power-of-two size, storage usage
 * and a filterable storage format. Other textures (odd sizes, sRGB, `bgra8unorm`) use the render path.
 * Compatibility devices also use the render path, because one dispatch binds several mip levels
 * of the same texture.
 */
export function getMipmapPath2D(device: WebGPUDevice, texture: Texture): MipmapPath {
  const {dimension, format, width, height} = texture;
  if (
    dimension !== '2d' ||
    (device.info.featureLevel === 'compatibility' &&
      !device.features.has('core-features-and-limits')) ||
    !isPowerOfTwo(width) ||
    !isPowerOfTwo(height) ||
    format === 'bgra8unorm' ||
    !((texture.props.usage ?? 0) & Texture.STORAGE) ||
    !textureFormatDecoder.isColor(format)
  ) {
    return 'render';
  }
  const capabilities = device.getTextureFormatCapabilities(format);
  return capabilities.filter && capabilities.store ? 'compute' : 'render';
}

/**
 * Returns a resource that is created once for each device and key.
 * `createResource` can add resources that the new resource owns to `ownedResources`.
 */
function getCachedResource<T extends DestroyableResource>(
  device: WebGPUDevice,
  key: string,
  createResource: (ownedResources: DestroyableResource[]) => T
): T {
  let cache = mipmapResourceCaches.get(device);
  if (!cache) {
    cache = new Map();
    mipmapResourceCaches.set(device, cache);
  }
  let entry = cache.get(key);
  if (!entry) {
    const ownedResources: DestroyableResource[] = [];
    entry = {resource: createResource(ownedResources), ownedResources};
    cache.set(key, entry);
  }
  return entry.resource as T;
}

/**
 * Destroys the cached mipmap shaders, pipelines, samplers and buffers of a device.
 * The device calls this when it is destroyed.
 */
export function destroyMipmapResourcesWebGPU(device: WebGPUDevice): void {
  const cache = mipmapResourceCaches.get(device);
  if (!cache) {
    return;
  }
  mipmapResourceCaches.delete(device);
  for (const {resource, ownedResources} of cache.values()) {
    resource.destroy();
    for (const ownedResource of ownedResources) {
      ownedResource.destroy();
    }
  }
}

function isPowerOfTwo(value: number): boolean {
  return value > 0 && (value & (value - 1)) === 0;
}

/**
 * Writes up to four mip levels in each dispatch, and records all dispatches in one compute pass.
 * Intermediate levels stay in workgroup memory as 32-bit floats.
 */
function generateMipmapsCompute2D(device: WebGPUDevice, texture: Texture): void {
  const format = texture.format as TextureFormatColor;
  const views: TextureView[] = [];
  const computePass = device.beginComputePass({
    id: `mipmap-generation-compute-2d:${format}`
  }) as WebGPUComputePass;

  try {
    const lastMipLevel = texture.mipLevels - 1;
    for (let sourceMipLevel = 0; sourceMipLevel < lastMipLevel; ) {
      const levelCount = Math.min(COMPUTE_2D_LEVELS_PER_DISPATCH, lastMipLevel - sourceMipLevel);
      const bindings: Record<string, TextureView> = {
        sourceTexture: createMipLevelView(texture, sourceMipLevel, views)
      };
      for (let levelIndex = 0; levelIndex < levelCount; ++levelIndex) {
        bindings[`destinationTexture${levelIndex}`] = createMipLevelView(
          texture,
          sourceMipLevel + levelIndex + 1,
          views
        );
      }

      const firstLevelWidth = Math.max(1, texture.width >> (sourceMipLevel + 1));
      const firstLevelHeight = Math.max(1, texture.height >> (sourceMipLevel + 1));
      computePass.setPipeline(getComputePipeline2D(device, format, levelCount));
      computePass.setBindings(bindings);
      computePass.dispatch(
        Math.ceil(firstLevelWidth / COMPUTE_2D_WORKGROUP_SIZE),
        Math.ceil(firstLevelHeight / COMPUTE_2D_WORKGROUP_SIZE),
        1
      );
      sourceMipLevel += levelCount;
    }
    computePass.end();
    device.submit();
  } finally {
    for (const view of views) {
      view.destroy();
    }
  }
}

function createMipLevelView(texture: Texture, mipLevel: number, views: TextureView[]): TextureView {
  const view = texture.createView({
    dimension: '2d',
    baseMipLevel: mipLevel,
    mipLevelCount: 1,
    baseArrayLayer: 0,
    arrayLayerCount: 1
  });
  views.push(view);
  return view;
}

function getComputePipeline2D(
  device: WebGPUDevice,
  format: TextureFormatColor,
  levelCount: number
): ComputePipeline {
  return getCachedResource(device, `compute-2d:${format}:${levelCount}`, ownedResources => {
    const bindings: Array<TextureBindingLayout | StorageTextureBindingLayout> = [
      {
        type: 'texture',
        name: 'sourceTexture',
        group: 0,
        location: 0,
        viewDimension: '2d',
        sampleType: 'float'
      }
    ];
    for (let levelIndex = 0; levelIndex < levelCount; ++levelIndex) {
      bindings.push({
        type: 'storage',
        name: `destinationTexture${levelIndex}`,
        group: 0,
        location: levelIndex + 1,
        format,
        viewDimension: '2d',
        access: 'write-only'
      });
    }
    const shader = device.createShader({
      id: `mipmap-generation-compute-2d:${format}:${levelCount}`,
      source: get2DComputeMipmapWGSL(format, levelCount),
      language: 'wgsl',
      stage: 'compute'
    });
    ownedResources.push(shader);
    return device.createComputePipeline({
      id: `mipmap-generation-compute-2d:${format}:${levelCount}`,
      shader,
      shaderLayout: {bindings}
    });
  });
}

function generateMipmapsRender(device: WebGPUDevice, texture: Texture): void {
  validateFormatCapabilities(device, texture, ['render', 'filter'], 'render');
  const colorAttachmentFormat = getColorAttachmentFormat(
    texture.format,
    'render',
    texture.dimension
  );

  const viewDimension = texture.dimension as RenderTextureViewDimension;
  const renderPipeline = getRenderPipeline(device, viewDimension, colorAttachmentFormat);
  const sampler = getCachedResource<Sampler>(device, 'render-sampler', () =>
    device.createSampler({minFilter: 'linear', magFilter: 'linear'})
  );
  const layerCount = texture.dimension === '2d' ? 1 : texture.depth;
  const resources: Array<{destroy(): void}> = [];

  let sourceWidth = texture.width;
  let sourceHeight = texture.height;

  try {
    // All passes go in one command encoder. Each layer has its own constant uniform buffer,
    // so one submit at the end is enough.
    for (let baseMipLevel = 1; baseMipLevel < texture.mipLevels; ++baseMipLevel) {
      const destinationWidth = Math.max(1, sourceWidth >> 1);
      const destinationHeight = Math.max(1, sourceHeight >> 1);

      const sourceView = texture.createView({
        dimension: viewDimension,
        baseMipLevel: baseMipLevel - 1,
        mipLevelCount: 1,
        baseArrayLayer: 0,
        arrayLayerCount: texture.depth
      });
      resources.push(sourceView);

      for (let baseArrayLayer = 0; baseArrayLayer < layerCount; ++baseArrayLayer) {
        const destinationView = texture.createView({
          dimension: '2d',
          baseMipLevel,
          mipLevelCount: 1,
          baseArrayLayer,
          arrayLayerCount: 1
        });
        const framebuffer = device.createFramebuffer({
          colorAttachments: [destinationView]
        });
        resources.push(destinationView, framebuffer);

        const renderPass = device.beginRenderPass({
          id: `mipmap-generation:${texture.format}:${baseMipLevel}:${baseArrayLayer}`,
          framebuffer
        }) as WebGPURenderPass;
        renderPass.setPipeline(renderPipeline);
        renderPass.setBindings({
          sourceSampler: sampler,
          sourceTexture: sourceView,
          uniforms: getLayerUniformBuffer(device, baseArrayLayer)
        });
        renderPass.setParameters({
          viewport: [0, 0, destinationWidth, destinationHeight, 0, 1],
          scissorRect: [0, 0, destinationWidth, destinationHeight]
        });
        renderPass.draw({vertexCount: 3});
        renderPass.end();
      }

      sourceWidth = destinationWidth;
      sourceHeight = destinationHeight;
    }
    device.submit();
  } finally {
    for (const resource of resources) {
      resource.destroy();
    }
  }
}

function getRenderPipeline(
  device: WebGPUDevice,
  viewDimension: RenderTextureViewDimension,
  colorAttachmentFormat: TextureFormatColor
): RenderPipeline {
  return getCachedResource(
    device,
    `render:${viewDimension}:${colorAttachmentFormat}`,
    ownedResources => {
      const shaderSource = getRenderMipmapWGSL(viewDimension);
      const sourceTextureLayout: TextureBindingLayout = {
        type: 'texture',
        name: 'sourceTexture',
        group: 0,
        location: 1,
        viewDimension,
        sampleType: 'float'
      };
      const uniformsLayout: UniformBufferBindingLayout = {
        type: 'uniform',
        name: 'uniforms',
        group: 0,
        location: 2
      };
      const vertexShader = device.createShader({
        id: 'mipmap-generation-render-vs',
        source: shaderSource,
        language: 'wgsl',
        stage: 'vertex'
      });
      const fragmentShader = device.createShader({
        id: 'mipmap-generation-render-fs',
        source: shaderSource,
        language: 'wgsl',
        stage: 'fragment'
      });
      ownedResources.push(vertexShader, fragmentShader);
      return device.createRenderPipeline({
        id: `mipmap-generation-render:${viewDimension}:${colorAttachmentFormat}`,
        vs: vertexShader,
        fs: fragmentShader,
        shaderLayout: {
          attributes: [],
          bindings: [RENDER_SOURCE_SAMPLER_LAYOUT, sourceTextureLayout, uniformsLayout]
        },
        colorAttachmentFormats: [colorAttachmentFormat],
        topology: 'triangle-list'
      });
    }
  );
}

/** Returns a uniform buffer that holds the layer index. The contents never change. */
function getLayerUniformBuffer(device: WebGPUDevice, layer: number): Buffer {
  return getCachedResource(device, `render-layer-uniforms:${layer}`, () =>
    device.createBuffer({
      byteLength: 16,
      usage: Buffer.UNIFORM,
      data: new Uint32Array([layer, 0, 0, 0])
    })
  );
}

function getColorAttachmentFormat(
  format: TextureFormat,
  path: MipmapPath,
  dimension: string
): TextureFormatColor {
  if (textureFormatDecoder.isColor(format)) {
    return format;
  }

  throw new Error(
    `Cannot run ${path} mipmap generation for ${dimension} texture with format "${format}". ` +
      `Only color textures can be used for this operation. ` +
      `Required capabilities: color. ` +
      `Actual capabilities: color=false.`
  );
}

function generateMipmaps3D(device: WebGPUDevice, texture: Texture): void {
  validateFormatCapabilities(device, texture, ['filter', 'store'], 'compute');
  const format = getColorAttachmentFormat(texture.format, 'compute', texture.dimension);
  const shaderSource = get3DComputeMipmapWGSL(format);
  const destinationTextureLayout: StorageTextureBindingLayout = {
    type: 'storage',
    name: 'destinationTexture',
    group: 0,
    location: 1,
    format,
    viewDimension: '3d',
    access: 'write-only'
  };
  const computeShaderLayout = {
    bindings: [COMPUTE_SOURCE_TEXTURE_LAYOUT, destinationTextureLayout, COMPUTE_UNIFORMS_LAYOUT]
  };
  const computeShader = device.createShader({
    id: 'mipmap-generation-compute',
    source: shaderSource,
    language: 'wgsl',
    stage: 'compute'
  });
  const computePipeline = device.createComputePipeline({
    id: `mipmap-generation-compute:${texture.format}`,
    shader: computeShader,
    shaderLayout: computeShaderLayout
  });
  const uniformsBuffer = device.createBuffer({
    byteLength: 32,
    usage: Buffer.UNIFORM | Buffer.COPY_DST
  });
  const uniformValues = new Uint32Array(8);

  let sourceWidth = texture.width;
  let sourceHeight = texture.height;
  let sourceDepth = texture.depth;

  try {
    for (
      let destinationMipLevel = 1;
      destinationMipLevel < texture.mipLevels;
      ++destinationMipLevel
    ) {
      validateFormatCapabilities(device, texture, ['filter', 'store'], 'compute');
      const destinationWidth = Math.max(1, sourceWidth >> 1);
      const destinationHeight = Math.max(1, sourceHeight >> 1);
      const destinationDepth = Math.max(1, sourceDepth >> 1);

      uniformValues[0] = sourceWidth;
      uniformValues[1] = sourceHeight;
      uniformValues[2] = sourceDepth;
      uniformValues[3] = destinationWidth;
      uniformValues[4] = destinationHeight;
      uniformValues[5] = destinationDepth;
      uniformValues[6] = 0;
      uniformsBuffer.write(uniformValues);

      const sourceView = texture.createView({
        dimension: '3d',
        baseMipLevel: destinationMipLevel - 1,
        mipLevelCount: 1,
        baseArrayLayer: 0,
        arrayLayerCount: 1
      });
      const destinationView = texture.createView({
        dimension: '3d',
        baseMipLevel: destinationMipLevel,
        mipLevelCount: 1,
        baseArrayLayer: 0,
        arrayLayerCount: 1
      });
      computePipeline.setBindings({
        sourceTexture: sourceView,
        destinationTexture: destinationView,
        uniforms: uniformsBuffer
      });

      try {
        const workgroupsX = Math.ceil(destinationWidth / WORKGROUP_SIZE.x);
        const workgroupsY = Math.ceil(destinationHeight / WORKGROUP_SIZE.y);
        const workgroupsZ = Math.ceil(destinationDepth / WORKGROUP_SIZE.z);
        const computePass = device.beginComputePass({}) as WebGPUComputePass;

        computePass.setPipeline(computePipeline);
        computePass.dispatch(workgroupsX, workgroupsY, workgroupsZ);
        computePass.end();
        device.submit();
      } finally {
        sourceView.destroy();
        destinationView.destroy();
      }

      sourceWidth = destinationWidth;
      sourceHeight = destinationHeight;
      sourceDepth = destinationDepth;
    }
  } finally {
    computePipeline.destroy();
    computeShader.destroy();
    uniformsBuffer.destroy();
  }
}

function validateFormatCapabilities(
  device: WebGPUDevice,
  texture: Texture,
  requiredCapabilities: ReadonlyArray<TextureCapability>,
  path: MipmapPath
): void {
  const {format, dimension} = texture;
  const capabilities = device.getTextureFormatCapabilities(format);
  const missingCapabilities = requiredCapabilities.filter(capability => !capabilities[capability]);

  if (missingCapabilities.length > 0) {
    const required = requiredCapabilities.join(' + ');
    const actual = requiredCapabilities
      .map(capability => `${capability}=${capabilities[capability]}`)
      .join(', ');
    throw new Error(
      `Cannot run ${path} mipmap generation for ${dimension} texture with format "${format}". ` +
        `Required capabilities: ${required}. ` +
        `Actual capabilities: ${actual}.`
    );
  }
}

function getSourceTextureType(dimension: RenderTextureViewDimension): string {
  switch (dimension) {
    case '2d':
      return 'texture_2d<f32>';
    case '2d-array':
      return 'texture_2d_array<f32>';
    case 'cube':
      return 'texture_cube<f32>';
    case 'cube-array':
      return 'texture_cube_array<f32>';
    default:
      throw new Error(`Unsupported render dimension "${dimension}" for mipmap generation.`);
  }
}

function getRenderMipmapWGSL(dimension: RenderTextureViewDimension): string {
  const sourceSnippet = getRenderMipmapSampleSnippet(dimension);

  return `
struct MipmapUniforms {
  sourceLayer: u32,
};

fn _touchUniform(uniforms: MipmapUniforms) {
  let unusedSourceLayer = uniforms.sourceLayer;
}

const faceMat = array(
  mat3x3f(
    0.0,  0.0,  -2.0,
    0.0, -2.0,   0.0,
    1.0,  1.0,   1.0
  ),  // pos-x
  mat3x3f(
    0.0,  0.0,   2.0,
    0.0, -2.0,   0.0,
    -1.0,  1.0,  -1.0
  ),  // neg-x
  mat3x3f(
    2.0,  0.0,   0.0,
    0.0,  0.0,   2.0,
    -1.0,  1.0,  -1.0
  ),  // pos-y
  mat3x3f(
    2.0,  0.0,   0.0,
    0.0,  0.0,  -2.0,
    -1.0, -1.0,   1.0
  ),  // neg-y
  mat3x3f(
    2.0,  0.0,   0.0,
    0.0, -2.0,   0.0,
    -1.0,  1.0,   1.0
  ),  // pos-z
  mat3x3f(
    -2.0, 0.0,   0.0,
    0.0, -2.0,   0.0,
    1.0,   1.0,  -1.0
  )   // neg-z
);

struct FragmentInputs {
  @builtin(position) position: vec4f,
  @location(0) texcoord: vec2f
};

struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) texcoord: vec2f
};

@group(0) @binding(0) var sourceSampler: sampler;
@group(0) @binding(1) var sourceTexture: ${getSourceTextureType(dimension)};
@group(0) @binding(2) var<uniform> uniforms: MipmapUniforms;

@vertex
fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32
) -> VertexOutput {
  const positions = array(
    vec2f(-1.0, -1.0),
    vec2f(-1.0,  3.0),
    vec2f( 3.0, -1.0)
  );

  let xy = positions[vertexIndex];
  return VertexOutput(
    vec4f(xy, 0.0, 1.0),
    xy * vec2f(0.5, -0.5) + vec2f(0.5)
  );
}

@fragment
fn fragmentMain(fsInput: VertexOutput) -> @location(0) vec4f {
  _touchUniform(uniforms);
  return ${sourceSnippet};
}
`;
}

function getRenderMipmapSampleSnippet(dimension: RenderTextureViewDimension): string {
  const layer = 'uniforms.sourceLayer';

  switch (dimension) {
    case '2d':
      return 'textureSampleLevel(sourceTexture, sourceSampler, fsInput.texcoord, 0.0)';
    case '2d-array':
      return (
        'textureSampleLevel(sourceTexture, sourceSampler, fsInput.texcoord, ' +
        `i32(${layer}), 0.0)`
      );
    case 'cube':
      return (
        'textureSampleLevel(sourceTexture, sourceSampler, ' +
        `faceMat[i32(${layer})] * vec3f(fract(fsInput.texcoord), 1.0), 0.0)`
      );
    case 'cube-array':
      return (
        'textureSampleLevel(sourceTexture, sourceSampler, ' +
        `faceMat[i32(${layer} % 6u)] * vec3f(fract(fsInput.texcoord), 1.0), ` +
        `i32(${layer} / 6u), 0.0)`
      );
    default:
      throw new Error(`Unsupported render dimension "${dimension}" for mipmap generation.`);
  }
}

function get3DComputeMipmapWGSL(format: TextureFormatColor): string {
  return `
struct MipmapUniforms {
  sourceWidth: u32,
  sourceHeight: u32,
  sourceDepth: u32,
  destinationWidth: u32,
  destinationHeight: u32,
  destinationDepth: u32,
  padding: u32,
};

@group(0) @binding(0) var sourceTexture: texture_3d<f32>;
@group(0) @binding(1) var destinationTexture: texture_storage_3d<${format}, write>;
@group(0) @binding(2) var<uniform> uniforms: MipmapUniforms;

@compute @workgroup_size(${WORKGROUP_SIZE.x}, ${WORKGROUP_SIZE.y}, ${WORKGROUP_SIZE.z})
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (
    id.x >= uniforms.destinationWidth ||
    id.y >= uniforms.destinationHeight ||
    id.z >= uniforms.destinationDepth
  ) {
    return;
  }

  let sourceBase = id * 2u;
  let sourceX0 = min(sourceBase.x, uniforms.sourceWidth - 1u);
  let sourceY0 = min(sourceBase.y, uniforms.sourceHeight - 1u);
  let sourceZ0 = min(sourceBase.z, uniforms.sourceDepth - 1u);

  let sourceX1 = min(sourceBase.x + 1u, uniforms.sourceWidth - 1u);
  let sourceY1 = min(sourceBase.y + 1u, uniforms.sourceHeight - 1u);
  let sourceZ1 = min(sourceBase.z + 1u, uniforms.sourceDepth - 1u);

  var sum = textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX0), i32(sourceY0), i32(sourceZ0)),
    0
  );
  sum += textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX1), i32(sourceY0), i32(sourceZ0)),
    0
  );
  sum += textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX0), i32(sourceY1), i32(sourceZ0)),
    0
  );
  sum += textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX1), i32(sourceY1), i32(sourceZ0)),
    0
  );
  sum += textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX0), i32(sourceY0), i32(sourceZ1)),
    0
  );
  sum += textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX1), i32(sourceY0), i32(sourceZ1)),
    0
  );
  sum += textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX0), i32(sourceY1), i32(sourceZ1)),
    0
  );
  sum += textureLoad(
    sourceTexture,
    vec3<i32>(i32(sourceX1), i32(sourceY1), i32(sourceZ1)),
    0
  );

  textureStore(
    destinationTexture,
    vec3<i32>(i32(id.x), i32(id.y), i32(id.z)),
    vec4<f32>(sum.xyz / 8.0, sum.w / 8.0)
  );
}
`;
}

/**
 * WGSL for the 2D compute path. A 16x16 workgroup reads a 32x32 source tile. Each thread writes
 * one texel of the first level, and levels 2 to `levelCount` come from workgroup memory.
 * The source size must be a power of two. An index past the edge of a level is clamped to the
 * last texel, so a level with a size of 1 is also correct.
 */
function get2DComputeMipmapWGSL(format: TextureFormatColor, levelCount: number): string {
  let destinationDeclarations = '';
  for (let levelIndex = 0; levelIndex < levelCount; ++levelIndex) {
    destinationDeclarations +=
      `@group(0) @binding(${levelIndex + 1}) ` +
      `var destinationTexture${levelIndex}: texture_storage_2d<${format}, write>;\n`;
  }

  let levelReductions = '';
  for (let levelIndex = 1; levelIndex < levelCount; ++levelIndex) {
    const side = COMPUTE_2D_WORKGROUP_SIZE >> levelIndex;
    const previousSide = side * 2;
    levelReductions += `
  {
    workgroupBarrier();
    let lastPreviousTexel = vec2i(levelSize) - vec2i(1);
    levelSize = max(levelSize >> vec2u(1u), vec2u(1u));
    let isActive = localIndex < ${side * side}u;
    let tileTexel = vec2u(localIndex % ${side}u, localIndex / ${side}u);
    if (isActive) {
      let origin = vec2i(workgroupId.xy * ${previousSide}u);
      let previousTexel = origin + vec2i(tileTexel * 2u);
      value = (
        readLevelValue(previousTexel, lastPreviousTexel, origin, ${previousSide}) +
        readLevelValue(previousTexel + vec2i(1, 0), lastPreviousTexel, origin, ${previousSide}) +
        readLevelValue(previousTexel + vec2i(0, 1), lastPreviousTexel, origin, ${previousSide}) +
        readLevelValue(previousTexel + vec2i(1, 1), lastPreviousTexel, origin, ${previousSide})
      ) * 0.25;
      let texel = workgroupId.xy * ${side}u + tileTexel;
      if (all(texel < levelSize)) {
        textureStore(destinationTexture${levelIndex}, texel, value);
      }
    }
    workgroupBarrier();
    if (isActive) {
      levelValues[localIndex] = value;
    }
  }
`;
  }

  return `
@group(0) @binding(0) var sourceTexture: texture_2d<f32>;
${destinationDeclarations}
var<workgroup> levelValues: array<vec4f, ${COMPUTE_2D_WORKGROUP_SIZE * COMPUTE_2D_WORKGROUP_SIZE}>;

fn loadSourceValue(texel: vec2u, lastTexel: vec2u) -> vec4f {
  return textureLoad(sourceTexture, min(texel, lastTexel), 0);
}

fn readLevelValue(texel: vec2i, lastTexel: vec2i, origin: vec2i, side: i32) -> vec4f {
  let tileTexel = clamp(min(texel, lastTexel) - origin, vec2i(0), vec2i(side - 1));
  return levelValues[tileTexel.y * side + tileTexel.x];
}

@compute @workgroup_size(${COMPUTE_2D_WORKGROUP_SIZE}, ${COMPUTE_2D_WORKGROUP_SIZE})
fn main(
  @builtin(workgroup_id) workgroupId: vec3u,
  @builtin(local_invocation_id) localId: vec3u,
  @builtin(local_invocation_index) localIndex: u32
) {
  let sourceSize = textureDimensions(sourceTexture);
  let lastSourceTexel = sourceSize - vec2u(1u);
  var levelSize = max(sourceSize >> vec2u(1u), vec2u(1u));
  let firstTexel = workgroupId.xy * ${COMPUTE_2D_WORKGROUP_SIZE}u + localId.xy;
  let sourceTexel = firstTexel * 2u;
  var value = (
    loadSourceValue(sourceTexel, lastSourceTexel) +
    loadSourceValue(sourceTexel + vec2u(1u, 0u), lastSourceTexel) +
    loadSourceValue(sourceTexel + vec2u(0u, 1u), lastSourceTexel) +
    loadSourceValue(sourceTexel + vec2u(1u, 1u), lastSourceTexel)
  ) * 0.25;
  if (all(firstTexel < levelSize)) {
    textureStore(destinationTexture0, firstTexel, value);
  }
  levelValues[localIndex] = value;
${levelReductions}}
`;
}
