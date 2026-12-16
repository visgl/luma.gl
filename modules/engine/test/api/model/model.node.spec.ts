// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {Buffer, Resource, type Device, type RenderPipeline} from '@luma.gl/core/api';
import {GPUGeometry, Model, ShaderInputs, type ModelProps} from '@luma.gl/engine/api';
import {GLSLShaderAssembler, WGSLShaderAssembler, type ShaderAssembler} from '@luma.gl/shaders';
import {NullDevice} from '@luma.gl/core/test-utils';

const WGSL_SOURCE = /* wgsl */ `\
@vertex
fn vertexMain() -> @builtin(position) vec4<f32> {
  return vec4<f32>(0.0, 0.0, 0.0, 1.0);
}

@fragment
fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0);
}
`;

const GLSL_VERTEX_SOURCE = /* glsl */ `\
#version 300 es
void main() {
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
}
`;

const GLSL_FRAGMENT_SOURCE = /* glsl */ `\
#version 300 es
precision highp float;
out vec4 fragmentColor;
void main() {
  fragmentColor = vec4(1.0);
}
`;

class TrackingWGSLShaderAssembler extends WGSLShaderAssembler {
  assemblyCount = 0;

  override assembleWGSLShader(
    props: Parameters<WGSLShaderAssembler['assembleWGSLShader']>[0]
  ): ReturnType<WGSLShaderAssembler['assembleWGSLShader']> {
    this.assemblyCount++;
    return super.assembleWGSLShader(props);
  }
}

it('Model releases its resources at scope exit', () => {
  using device = makeWebGPUDevice();
  const model = new Model(device, {source: WGSL_SOURCE, vertexCount: 1});
  const destroy = vi.spyOn(model, 'destroy');
  {
    using scopedModel = model;
    expect(scopedModel).toBe(model);
    expect(destroy).not.toHaveBeenCalled();
  }
  expect(destroy).toHaveBeenCalledOnce();
});

it('Model preserves explicitly supplied custom WGSL shader assemblers', () => {
  const device = makeWebGPUDevice();
  const shaderAssembler = new TrackingWGSLShaderAssembler();
  shaderAssembler.addDefaultModule({
    name: 'customWGSLModule',
    source: 'const CUSTOM_WGSL_MODULE_MARKER: f32 = 1.0;'
  });
  shaderAssembler.addShaderInjectionTarget({
    name: 'CUSTOM_WGSL_MODEL_HOOK',
    stage: 'vertex',
    wgsl: {parameters: 'position: ptr<function, vec4<f32>>'}
  });

  const model = new Model(device, {
    id: 'custom-wgsl-shader-assembler',
    source: WGSL_SOURCE,
    shaderAssembler,
    vertexCount: 1
  });

  try {
    expect(shaderAssembler.assemblyCount, 'the supplied custom assembler is used').toBe(1);
    expect(
      Boolean(model.source.includes('CUSTOM_WGSL_MODULE_MARKER')),
      'custom assembler default modules are preserved'
    ).toBe(true);
    expect(
      Boolean(model.source.includes('fn CUSTOM_WGSL_MODEL_HOOK(')),
      'custom assembler hooks are preserved'
    ).toBe(true);
  } finally {
    model.destroy();
    device.destroy();
  }

  void 0;
});

it('Model preserves legacy Deck assemblers for both shader languages', () => {
  const glslShaderAssembler = new GLSLShaderAssembler();
  const wgslShaderAssembler = new WGSLShaderAssembler();
  glslShaderAssembler.addDefaultModule({
    name: 'legacyGLSLModule',
    vs: 'const float LEGACY_GLSL_MODULE_MARKER = 1.0;'
  });
  glslShaderAssembler.addShaderInjectionTarget({
    name: 'LEGACY_DECK_HOOK',
    stage: 'vertex',
    glsl: {parameters: 'inout vec4 position'}
  });
  wgslShaderAssembler.addDefaultModule({
    name: 'legacyWGSLModule',
    source: 'const LEGACY_WGSL_MODULE_MARKER: f32 = 1.0;'
  });
  wgslShaderAssembler.addShaderInjectionTarget({
    name: 'LEGACY_DECK_HOOK',
    stage: 'vertex',
    wgsl: {parameters: 'position: ptr<function, vec4<f32>>'}
  });

  // deck.gl 9.3.4 forwards an assembler with both methods but no shaderLanguage.
  const legacyShaderAssembler = {
    addDefaultModule: wgslShaderAssembler.addDefaultModule.bind(wgslShaderAssembler),
    removeDefaultModule: wgslShaderAssembler.removeDefaultModule.bind(wgslShaderAssembler),
    addShaderInjectionTarget:
      wgslShaderAssembler.addShaderInjectionTarget.bind(wgslShaderAssembler),
    assembleGLSLShaderPair: glslShaderAssembler.assembleGLSLShaderPair.bind(glslShaderAssembler),
    assembleWGSLShader: wgslShaderAssembler.assembleWGSLShader.bind(wgslShaderAssembler)
  };
  expect(
    Boolean('shaderLanguage' in legacyShaderAssembler),
    'the pinned Deck compatibility assembler has no language metadata'
  ).toBe(false);

  const webgpuDevice = makeWebGPUDevice();
  const wgslModel = new Model(webgpuDevice, {
    id: 'legacy-wgsl-shader-assembler',
    source: WGSL_SOURCE,
    shaderAssembler: legacyShaderAssembler as unknown as ShaderAssembler,
    vertexCount: 1
  });

  try {
    expect(
      Boolean(wgslModel.source.includes('LEGACY_WGSL_MODULE_MARKER')),
      'legacy WGSL assembler modules are preserved'
    ).toBe(true);
    expect(
      Boolean(wgslModel.source.includes('fn LEGACY_DECK_HOOK(')),
      'legacy WGSL assembler hooks are preserved'
    ).toBe(true);
  } finally {
    wgslModel.destroy();
    webgpuDevice.destroy();
  }

  const glslDevice = new NullDevice({});
  const glslModel = new Model(glslDevice, {
    id: 'legacy-glsl-shader-assembler',
    vs: GLSL_VERTEX_SOURCE,
    fs: GLSL_FRAGMENT_SOURCE,
    shaderAssembler: legacyShaderAssembler as unknown as ShaderAssembler,
    vertexCount: 1
  });

  try {
    expect(
      Boolean(glslModel.vs.includes('LEGACY_GLSL_MODULE_MARKER')),
      'legacy GLSL assembler modules are preserved'
    ).toBe(true);
    expect(
      Boolean(glslModel.vs.includes('void LEGACY_DECK_HOOK(')),
      'legacy GLSL assembler hooks are preserved'
    ).toBe(true);
  } finally {
    glslModel.destroy();
    glslDevice.destroy();
  }

  void 0;
});

it('Model preserves a legacy default shader assembler override for WebGPU', () => {
  const device = makeWebGPUDevice();
  const originalDefaultShaderAssembler = Model.defaultProps.shaderAssembler;
  const glslShaderAssembler = new GLSLShaderAssembler();
  const wgslShaderAssembler = new TrackingWGSLShaderAssembler();
  wgslShaderAssembler.addDefaultModule({
    name: 'legacyDefaultWGSLModule',
    source: 'const LEGACY_DEFAULT_WGSL_MODULE_MARKER: f32 = 1.0;'
  });
  wgslShaderAssembler.addShaderInjectionTarget({
    name: 'LEGACY_DEFAULT_WGSL_HOOK',
    stage: 'vertex',
    wgsl: {parameters: 'position: ptr<function, vec4<f32>>'}
  });

  const legacyDefaultShaderAssembler = {
    addDefaultModule: wgslShaderAssembler.addDefaultModule.bind(wgslShaderAssembler),
    removeDefaultModule: wgslShaderAssembler.removeDefaultModule.bind(wgslShaderAssembler),
    addShaderInjectionTarget:
      wgslShaderAssembler.addShaderInjectionTarget.bind(wgslShaderAssembler),
    assembleGLSLShaderPair: glslShaderAssembler.assembleGLSLShaderPair.bind(glslShaderAssembler),
    assembleWGSLShader: wgslShaderAssembler.assembleWGSLShader.bind(wgslShaderAssembler)
  };
  let model: Model | null = null;

  try {
    Model.defaultProps.shaderAssembler = legacyDefaultShaderAssembler as unknown as ShaderAssembler;
    model = new Model(device, {
      id: 'legacy-default-wgsl-shader-assembler',
      source: WGSL_SOURCE,
      vertexCount: 1
    });

    expect(
      wgslShaderAssembler.assemblyCount,
      'the configured legacy default is retained for WebGPU'
    ).toBe(1);
    expect(
      Boolean(model.source.includes('LEGACY_DEFAULT_WGSL_MODULE_MARKER')),
      'legacy default assembler modules are preserved'
    ).toBe(true);
    expect(
      Boolean(model.source.includes('fn LEGACY_DEFAULT_WGSL_HOOK(')),
      'legacy default assembler hooks are preserved'
    ).toBe(true);
  } finally {
    Model.defaultProps.shaderAssembler = originalDefaultShaderAssembler;
    try {
      model?.destroy();
    } finally {
      device.destroy();
    }
  }

  void 0;
});

it('Model accepts compatible WGSL assemblers from another module instance', () => {
  const device = makeWebGPUDevice();
  const sourceShaderAssembler = new WGSLShaderAssembler();
  sourceShaderAssembler.addDefaultModule({
    name: 'duplicateWGSLModule',
    source: 'const DUPLICATE_WGSL_MODULE_MARKER: f32 = 1.0;'
  });
  sourceShaderAssembler.addShaderInjectionTarget({
    name: 'DUPLICATE_WGSL_MODEL_HOOK',
    stage: 'vertex',
    wgsl: {parameters: 'position: ptr<function, vec4<f32>>'}
  });

  const duplicateShaderAssembler = {
    shaderLanguage: 'wgsl' as const,
    addDefaultModule: sourceShaderAssembler.addDefaultModule.bind(sourceShaderAssembler),
    removeDefaultModule: sourceShaderAssembler.removeDefaultModule.bind(sourceShaderAssembler),
    addShaderInjectionTarget:
      sourceShaderAssembler.addShaderInjectionTarget.bind(sourceShaderAssembler),
    assembleWGSLShader: sourceShaderAssembler.assembleWGSLShader.bind(sourceShaderAssembler)
  };
  expect(
    Boolean(duplicateShaderAssembler instanceof WGSLShaderAssembler),
    'the duplicate-copy assembler has a different constructor identity'
  ).toBe(false);

  const model = new Model(device, {
    id: 'duplicate-wgsl-shader-assembler',
    source: WGSL_SOURCE,
    shaderAssembler: duplicateShaderAssembler as unknown as ShaderAssembler,
    vertexCount: 1
  });

  try {
    expect(
      Boolean(model.source.includes('DUPLICATE_WGSL_MODULE_MARKER')),
      'duplicate-copy assembler default modules are preserved'
    ).toBe(true);
    expect(
      Boolean(model.source.includes('fn DUPLICATE_WGSL_MODEL_HOOK(')),
      'duplicate-copy assembler hooks are preserved'
    ).toBe(true);
  } finally {
    model.destroy();
    device.destroy();
  }

  void 0;
});

it('Model rejects an explicitly supplied assembler for the wrong shader language', () => {
  const webgpuDevice = makeWebGPUDevice();

  try {
    expect(
      () =>
        new Model(webgpuDevice, {
          id: 'wrong-wgsl-shader-assembler',
          source: WGSL_SOURCE,
          shaderAssembler: new GLSLShaderAssembler(),
          vertexCount: 1
        }),
      'WebGPU rejects an explicitly supplied GLSL assembler'
    ).toThrow();
  } finally {
    webgpuDevice.destroy();
  }

  const glslDevice = new NullDevice({});

  try {
    expect(
      () =>
        new Model(glslDevice, {
          id: 'wrong-glsl-shader-assembler',
          vs: GLSL_VERTEX_SOURCE,
          fs: GLSL_FRAGMENT_SOURCE,
          shaderAssembler: new WGSLShaderAssembler(),
          vertexCount: 1
        }),
      'GLSL rejects an explicitly supplied WGSL assembler'
    ).toThrow();
  } finally {
    glslDevice.destroy();
  }

  void 0;
});

function makeWebGPUDevice(props: ConstructorParameters<typeof NullDevice>[0] = {}): Device {
  const nullDevice = new NullDevice(props);
  const webgpuDevice = Object.create(nullDevice) as Device;

  Object.defineProperties(webgpuDevice, {
    type: {value: 'webgpu'},
    info: {
      value: {
        ...nullDevice.info,
        type: 'webgpu',
        shadingLanguage: 'wgsl'
      }
    }
  });

  return webgpuDevice;
}

it.each(['indices', 'attribute'] as const)('adopts only undefined-owner %s buffers', slot => {
  using device = makeWebGPUDevice();
  class Scope extends Resource {}
  using existingOwner = new Scope();
  for (const owner of [undefined, null, existingOwner]) {
    using buffer = device.createBuffer({
      data: new Uint16Array(6),
      usage: Buffer.INDEX | Buffer.VERTEX
    });
    buffer.transferOwnershipTo(owner);
    const geometry = new GPUGeometry({
      topology: 'triangle-list',
      vertexCount: 0,
      bufferLayout: [],
      indices: slot === 'indices' ? buffer : undefined,
      attributes: slot === 'attribute' ? {position: buffer} : {}
    });
    expect(buffer.owner).toBe(owner === undefined ? geometry : owner);
    geometry.destroy();
    expect(buffer.destroyed).toBe(owner === undefined);
    if (owner !== undefined) expect(buffer.owner).toBe(owner);
  }
});

it('restores adoptable buffers if geometry ownership fails during construction', () => {
  using device = makeWebGPUDevice();
  class Scope extends Resource {}
  using scope = new Scope();
  using indexBuffer = device.createBuffer({data: new Uint16Array(2), usage: Buffer.INDEX});
  using vertexBuffer = device.createBuffer({byteLength: 12});
  vertexBuffer.transferOwnershipTo(scope);
  expect(
    () =>
      new GPUGeometry({
        owner: indexBuffer,
        topology: 'point-list',
        vertexCount: 1,
        indices: indexBuffer,
        attributes: {position: vertexBuffer},
        bufferLayout: []
      })
  ).toThrow();
  expect(indexBuffer.owner).toBeUndefined();
  expect(indexBuffer.destroyed).toBe(false);
  expect(vertexBuffer.owner).toBe(scope);
});

it('destroys an inline texture and sampler with the model while shared bindings survive', () => {
  using device = makeWebGPUDevice();
  using sharedSampler = device.createSampler({owner: null});
  using sharedTexture = device.createTexture({
    width: 1,
    height: 1,
    sampler: sharedSampler,
    owner: null
  });
  const sampler = device.createSampler({});
  const texture = device.createTexture({width: 1, height: 1, sampler});
  const model = new Model(device, {source: WGSL_SOURCE, bindings: {texture}});
  expect(texture.owner).toBe(model);
  expect(sampler.owner).toBe(texture);
  using replacement = device.createTexture({width: 1, height: 1, sampler: sharedSampler});
  model.setBindings({texture: replacement, sharedTexture});
  expect(replacement.owner).toBeUndefined();
  expect(sharedSampler.owner).toBeNull();
  model.destroy();
  expect(texture.destroyed).toBe(true);
  expect(replacement.destroyed).toBe(false);
  expect(sampler.destroyed).toBe(true);
  expect(sharedTexture.destroyed).toBe(false);
  expect(sharedSampler.destroyed).toBe(false);
});

it('restores adopted textures when a constructor binding is rejected', () => {
  using device = makeWebGPUDevice();
  using fresh = device.createTexture({width: 1, height: 1});
  const unavailable = device.createTexture({width: 1, height: 1});
  unavailable.destroy();
  expect(
    () => new Model(device, {source: WGSL_SOURCE, bindings: {texture: fresh, unavailable}})
  ).toThrow();
  expect(fresh.owner).toBeUndefined();
});

it('releases the old uniform store when shader inputs change', () => {
  using device = makeWebGPUDevice();
  using model = new Model(device, {source: WGSL_SOURCE});
  const vertexArray = model.vertexArray;
  expect(vertexArray.owner).toBe(model);
  const makeModule = (name: string) => ({name, uniformTypes: {value: 'f32' as const}});
  model.setShaderInputs(new ShaderInputs({old: makeModule('old'), custom: makeModule('custom')}));
  const oldStore = model._uniformStore;
  const oldBuffer = oldStore.getManagedUniformBuffer('old');
  using external = device.createBuffer({byteLength: 4, usage: Buffer.UNIFORM});
  model.setBindings({
    customUniforms: external,
    oldAlias: oldBuffer,
    oldRange: {buffer: oldBuffer, offset: 0, size: 4}
  });

  const nextInputs = new ShaderInputs({next: makeModule('next')});
  const createBuffer = vi.spyOn(device, 'createBuffer').mockImplementationOnce(() => {
    throw new Error('allocation failed');
  });
  try {
    expect(() => model.setShaderInputs(nextInputs)).toThrow('allocation failed');
    expect(model._uniformStore).toBe(oldStore);
    expect(model.bindings['oldUniforms']).toBe(oldBuffer);
    expect(oldStore.destroyed).toBe(false);
  } finally {
    createBuffer.mockRestore();
  }

  model.setShaderInputs(nextInputs);
  expect(oldStore.destroyed).toBe(true);
  expect(oldBuffer.destroyed).toBe(true);
  expect(model.bindings['oldUniforms']).toBeUndefined();
  expect(model.bindings['oldAlias']).toBeUndefined();
  expect(model.bindings['oldRange']).toBeUndefined();
  expect(model.bindings['customUniforms']).toBe(external);
  expect(model.bindings['nextUniforms']).toBe(model._uniformStore.getManagedUniformBuffer('next'));
  model.destroy();
  expect(vertexArray.destroyed).toBe(true);
  expect(external.destroyed).toBe(false);
});

it('skips vertex array allocation when a model is destroyed during async compilation', async () => {
  using device = makeWebGPUDevice();
  const createVertexArray = vi.spyOn(device, 'createVertexArray');
  class DisposedModel extends Model {
    constructor(modelDevice: Device, props: ModelProps) {
      super(modelDevice, props);
      this.destroy();
    }
  }
  await expect(DisposedModel.createAsync(device, {source: WGSL_SOURCE})).rejects.toThrow(
    'Model destroyed during pipeline initialization'
  );
  expect(createVertexArray).not.toHaveBeenCalled();
});

it('skips draws while a deferred pipeline compiles and requests a redraw when it is ready', async () => {
  using device = makeWebGPUDevice({_asyncRenderPipelines: true});
  let finishCompilation!: () => void;
  const createDeferred = vi
    .spyOn(device, '_createRenderPipelineDeferred')
    .mockImplementation(props => {
      const pipeline = device.createRenderPipeline(props);
      pipeline.linkStatus = 'pending';
      pipeline._compilation = new Promise<void>(resolve => {
        finishCompilation = () => {
          pipeline._compilation = null;
          pipeline.linkStatus = 'success';
          resolve();
        };
      });
      return pipeline;
    });
  using model = new Model(device, {source: WGSL_SOURCE, vertexCount: 1});
  const renderPass = device.getDefaultRenderPass();
  const draw = vi.spyOn(renderPass, 'draw');

  expect(createDeferred).toHaveBeenCalledOnce();
  expect(model.draw(renderPass)).toBe(false);
  expect(draw).not.toHaveBeenCalled();
  expect(model.needsRedraw()).toBe('waiting for render pipeline compilation');

  finishCompilation();
  await Promise.resolve();
  expect(model.needsRedraw()).toBe('render pipeline ready');
  expect(model.draw(renderPass)).toBe(true);
  expect(draw).toHaveBeenCalledOnce();
});

it('keeps synchronous pipelines when _asyncRenderPipelines is off', () => {
  using device = makeWebGPUDevice();
  const createDeferred = vi.spyOn(device, '_createRenderPipelineDeferred');
  using model = new Model(device, {source: WGSL_SOURCE, vertexCount: 1});
  expect(createDeferred).not.toHaveBeenCalled();
  expect(model.pipeline._compilation).toBe(null);
});

it('releases the previous model pipeline on replacement and on a same-pipeline cache hit', () => {
  using device = new NullDevice({_cachePipelines: true, _destroyPipelines: true});
  using model = new Model(device, {
    vs: GLSL_VERTEX_SOURCE,
    fs: GLSL_FRAGMENT_SOURCE,
    topology: 'triangle-list'
  });
  const trianglePipeline = model.pipeline;
  model.setTopology('point-list');
  const pointPipeline = model._updatePipeline();
  expect(trianglePipeline.destroyed).toBe(true);
  expect(pointPipeline.destroyed).toBe(false);

  model.setTopology('triangle-list');
  model.setTopology('point-list');
  expect(model._updatePipeline()).toBe(pointPipeline);
  expect(pointPipeline.destroyed).toBe(false);
  model.destroy();
  expect(pointPipeline.destroyed).toBe(true);
});

it('releases a stale async pipeline without replacing the newer synchronous pipeline', async () => {
  using device = new NullDevice({_cachePipelines: true, _destroyPipelines: true});
  using model = new Model(device, {
    vs: GLSL_VERTEX_SOURCE,
    fs: GLSL_FRAGMENT_SOURCE,
    topology: 'triangle-list'
  });
  const factory = model.pipelineFactory;
  let resolvePipeline!: (pipeline: RenderPipeline) => void;
  const delayed = new Promise<RenderPipeline>(resolve => {
    resolvePipeline = resolve;
  });
  let stalePipeline: RenderPipeline | undefined;
  const asyncCreate = vi
    .spyOn(factory, 'createRenderPipelineAsync')
    .mockImplementationOnce(props => {
      stalePipeline = factory.createRenderPipeline(props);
      return delayed;
    });
  try {
    model.setTopology('point-list');
    const pending = model._updatePipelineAsync();
    model.setTopology('line-list');
    const current = model._updatePipeline();

    resolvePipeline(stalePipeline!);
    expect(await pending).toBe(current);
    expect(model.pipeline).toBe(current);
    expect(current.destroyed).toBe(false);
    expect(stalePipeline?.destroyed).toBe(true);
  } finally {
    asyncCreate.mockRestore();
  }
});
