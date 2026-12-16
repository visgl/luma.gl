// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';

import {
  Buffer,
  luma,
  PendingRenderPipeline,
  PipelineFactory,
  type ComputePipeline,
  type ComputePipelineProps,
  type RenderPipeline,
  type RenderPipelineProps
} from '@luma.gl/core/api';
import {webgl2Adapter, type WebGLDevice} from '@luma.gl/core/webgl';

const vsSource = /* glsl */ `\
in vec4 positions;

void main(void) {
  gl_Position = positions;
}
`;

it('PipelineFactory separates compute entry points and override constants with identical layouts', async () => {
  const device = await getWebGPUTestDevice();
  if (!device?.props._cachePipelines) return;
  const factory = new PipelineFactory(device);
  const shader = device.createShader({
    source: `
    override amount: u32 = 1u;
    @group(0) @binding(0) var<storage, read_write> result: array<u32>;
    @compute @workgroup_size(1) fn first() {result[0] += amount;}
    @compute @workgroup_size(1) fn second() {result[0] += amount * 10u;}
  `
  });
  const output = device.createBuffer({
    data: new Uint32Array(1),
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  const layout = {bindings: [{name: 'result', group: 0, location: 0, type: 'storage' as const}]};
  const first = await factory.createComputePipelineAsync({
    shader,
    shaderLayout: layout,
    entryPoint: 'first',
    constants: {amount: 2}
  });
  const second = factory.createComputePipeline({
    shader,
    shaderLayout: layout,
    entryPoint: 'second',
    constants: {amount: 2}
  });
  const changed = await factory.createComputePipelineAsync({
    shader,
    shaderLayout: layout,
    entryPoint: 'first',
    constants: {amount: 3}
  });
  const repeated = factory.createComputePipeline({
    shader,
    shaderLayout: layout,
    entryPoint: 'first',
    constants: {amount: 2}
  });
  try {
    expect(first).toBe(repeated);
    expect(first).not.toBe(second);
    expect(first).not.toBe(changed);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    for (const pipeline of [first, second, changed]) {
      pipeline.setBindings({result: output});
      pass.setPipeline(pipeline);
      pass.dispatch(1);
    }
    pass.end();
    device.submit(encoder.finish());
    expect(new Uint32Array((await output.readAsync()).buffer)[0]).toBe(25);
  } finally {
    for (const pipeline of [first, second, changed, repeated]) factory.release(pipeline);
    output.destroy();
    shader.destroy();
  }
});
const fsSource = /* glsl */ `\
precision highp float;

out vec4 fragColor;
void main(void) {
  fragColor = vec4(1.0, 1.0, 1.0, 1.0);
}
`;

const transformVsSource = /* glsl */ `\
#version 300 es
in float inValue;
out float outValue;
out float otherValue;
void main()
{
  outValue = 2.0 * inValue;
  otherValue = 3.0 * inValue;
  gl_Position = vec4(inValue, 0.0, 0.0, 1.0);
}
`;

const transformFsSource = /* glsl */ `\
#version 300 es
precision highp float;
in float outValue;
out vec4 fragmentColor;
void main()
{
  fragmentColor = vec4(outValue, 0.0, 0.0, 1.0);
}
`;

const alternateVsSource = /* glsl */ `\
in vec4 positions;

void main(void) {
  gl_Position = positions + vec4(0.0, 0.0, 0.0, 0.0);
}
`;

const webgpuRenderSource = /* wgsl */ `
@vertex fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> @builtin(position) vec4<f32> {
  var positions = array<vec2<f32>, 3>(
    vec2<f32>(0.0, 0.5),
    vec2<f32>(-0.5, -0.5),
    vec2<f32>(0.5, -0.5)
  );
  let position = positions[vertexIndex];
  return vec4<f32>(position, 0.0, 1.0);
}

@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0, 1.0, 1.0, 1.0);
}

@vertex fn vertexAlternateMain(@builtin(vertex_index) vertexIndex: u32) -> @builtin(position) vec4<f32> {
  return vertexMain(vertexIndex);
}

@fragment fn fragmentAlternateMain() -> @location(0) vec4<f32> {
  return fragmentMain();
}
`;

const webgpuComputeSource = /* wgsl */ `
@compute @workgroup_size(1) fn main() {}
`;

const webgpuAsyncRenderSource = /* wgsl */ `
@vertex fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> @builtin(position) vec4<f32> {
  let x = f32(i32(vertexIndex) - 1);
  return vec4<f32>(x, select(-1.0, 1.0, vertexIndex == 2u), 0.0, 1.0);
}

@fragment fn fragmentMain() -> @location(0) vec4<f32> {
  return vec4<f32>(1.0);
}
`;

function isProgramDestroyed(handle: WebGLProgram): boolean {
  return Boolean((handle as WebGLProgram & {destroyed?: boolean}).destroyed);
}

function getSharedRenderPipelineCount(
  webglDevice: Awaited<ReturnType<typeof getWebGLTestDevice>>
): number {
  return webglDevice.statsManager
    .getStats('GPU Resource Counts')
    .get('SharedRenderPipelines Active').count;
}

it('PipelineFactory#import', () => {
  expect(Boolean(PipelineFactory !== undefined), 'PipelineFactory import successful').toBe(true);
  void 0;
});

it('PipelineFactory#getDefaultPipelineFactory', async () => {
  const webglDevice = await getWebGLTestDevice();

  const pm1 = PipelineFactory.getDefaultPipelineFactory(webglDevice);
  const pm2 = PipelineFactory.getDefaultPipelineFactory(webglDevice);

  expect(Boolean(pm1 instanceof PipelineFactory), 'Default pipeline manager created').toBe(true);
  expect(Boolean(pm1 === pm2), 'Default pipeline manager cached').toBe(true);

  void 0;
});

it('PipelineFactory#release', async () => {
  const webglDevice = await getWebGLTestDevice();
  if (!webglDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webglDevice);

  const vs = webglDevice.createShader({stage: 'vertex', source: vsSource});
  const fs = webglDevice.createShader({stage: 'fragment', source: fsSource});
  const pipeline1 = pipelineFactory.createRenderPipeline({vs, fs, topology: 'triangle-list'});
  const pipeline2 = pipelineFactory.createRenderPipeline({vs, fs, topology: 'triangle-list'});

  pipelineFactory.release(pipeline1);
  expect(Boolean(!pipeline1.destroyed), 'Pipeline not deleted when still referenced.').toBe(true);

  pipelineFactory.release(pipeline2);
  expect(
    Boolean(!pipeline2.destroyed),
    'Pipeline remains cached after all references are released.'
  ).toBe(true);

  void 0;
});

it('PipelineFactory#caching with parameters', async () => {
  const webglDevice = await getWebGLTestDevice();
  if (!webglDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webglDevice);
  const initialSharedRenderPipelineCount = getSharedRenderPipelineCount(webglDevice);

  const vs = webglDevice.createShader({stage: 'vertex', source: vsSource});
  const fs = webglDevice.createShader({stage: 'fragment', source: fsSource});

  const paramsA = {cullMode: 'back'};
  const pipeline1 = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    parameters: paramsA
  });
  const pipeline2 = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    parameters: paramsA
  });
  expect(pipeline1, 'Caches identical pipelines').toBe(pipeline2);

  const paramsB = {cullMode: 'front'};
  const pipeline3 = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    parameters: paramsB
  });
  expect(pipeline1, 'Does not cache wrapper pipelines with different parameters').not.toBe(
    pipeline3
  );
  expect(pipeline1.sharedRenderPipeline, 'Reuses the shared WebGL render pipeline record').toBe(
    pipeline3.sharedRenderPipeline
  );
  expect(
    getSharedRenderPipelineCount(webglDevice),
    'Tracks one active shared render pipeline for compatible WebGL wrappers'
  ).toBe(initialSharedRenderPipelineCount + 1);
  expect(pipeline1.handle, 'Reuses the underlying WebGLProgram').toBe(pipeline3.handle);

  pipelineFactory.release(pipeline1);
  pipelineFactory.release(pipeline2);
  expect(
    Boolean(isProgramDestroyed(pipeline3.handle)),
    'Shared program remains alive while another wrapper uses it'
  ).toBe(false);
  pipelineFactory.release(pipeline3);
  expect(
    getSharedRenderPipelineCount(webglDevice),
    'Shared render pipeline resource remains cached after release'
  ).toBe(initialSharedRenderPipelineCount + 1);
  expect(
    Boolean(isProgramDestroyed(pipeline3.handle)),
    'Shared program remains cached after the last wrapper is released'
  ).toBe(false);
  expect(
    Boolean(pipeline3.sharedRenderPipeline?.destroyed),
    'Shared render pipeline resource remains cached after the last wrapper is released'
  ).toBe(false);

  void 0;
});

it('PipelineFactory#caching with topology on webgl', async () => {
  const webglDevice = await getWebGLTestDevice();
  if (!webglDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webglDevice);

  const vs = webglDevice.createShader({stage: 'vertex', source: vsSource});
  const fs = webglDevice.createShader({stage: 'fragment', source: fsSource});

  const trianglePipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list'
  });
  const linePipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'line-strip'
  });

  expect(trianglePipeline, 'Does not cache wrapper pipelines with different topology').not.toBe(
    linePipeline
  );
  expect(
    trianglePipeline.handle,
    'Reuses the underlying WebGLProgram across topology variants'
  ).toBe(linePipeline.handle);

  pipelineFactory.release(trianglePipeline);
  pipelineFactory.release(linePipeline);

  void 0;
});

it('PipelineFactory#caching with bufferLayout on webgl', async () => {
  const webglDevice = await getWebGLTestDevice();
  if (!webglDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webglDevice);

  const vs = webglDevice.createShader({stage: 'vertex', source: vsSource});
  const fs = webglDevice.createShader({stage: 'fragment', source: fsSource});

  const trianglePipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    bufferLayout: [{name: 'positions', format: 'float32x3'}]
  });
  const interleavedPipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    bufferLayout: [{name: 'positions', format: 'float32x4'}]
  });

  expect(
    trianglePipeline,
    'Does not cache wrapper pipelines with different buffer layouts'
  ).not.toBe(interleavedPipeline);
  expect(
    trianglePipeline.handle,
    'Reuses the underlying WebGLProgram across buffer layout variants'
  ).toBe(interleavedPipeline.handle);

  pipelineFactory.release(trianglePipeline);
  pipelineFactory.release(interleavedPipeline);

  void 0;
});

it('PipelineFactory#caching with WebGPU attachment formats', async () => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    void 0;
    void 0;
    return;
  }
  if (!webgpuDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webgpuDevice);
  const shader = webgpuDevice.createShader({source: webgpuRenderSource});

  const preferredFormatsPipeline = pipelineFactory.createRenderPipeline({
    vs: shader,
    fs: shader,
    topology: 'triangle-list',
    parameters: {depthWriteEnabled: true}
  });
  const repeatedPreferredFormatsPipeline = pipelineFactory.createRenderPipeline({
    vs: shader,
    fs: shader,
    topology: 'triangle-list',
    parameters: {depthWriteEnabled: true}
  });
  const explicitFormatsPipeline = pipelineFactory.createRenderPipeline({
    vs: shader,
    fs: shader,
    topology: 'triangle-list',
    colorAttachmentFormats: ['rgba8unorm'],
    depthStencilAttachmentFormat: 'depth16unorm',
    parameters: {depthWriteEnabled: true}
  });
  const screenFormatsPipeline = pipelineFactory.createRenderPipeline({
    vs: shader,
    fs: shader,
    topology: 'triangle-list',
    vertexEntryPoint: 'vertexAlternateMain',
    fragmentEntryPoint: 'fragmentAlternateMain',
    colorAttachmentFormats: ['bgra8unorm'],
    depthStencilAttachmentFormat: 'depth24plus',
    parameters: {depthWriteEnabled: true}
  });

  expect(
    preferredFormatsPipeline,
    'Caches identical WebGPU pipelines when effective attachment formats match'
  ).toBe(repeatedPreferredFormatsPipeline);
  expect(
    explicitFormatsPipeline,
    'Does not cache WebGPU pipelines with different color and depth attachment formats'
  ).not.toBe(screenFormatsPipeline);
  expect(
    preferredFormatsPipeline,
    'Does not reuse a pipeline when switching from preferred to explicit attachment formats'
  ).not.toBe(explicitFormatsPipeline);
  expect(
    explicitFormatsPipeline,
    'Does not cache WebGPU pipelines with different entry points'
  ).not.toBe(screenFormatsPipeline);

  pipelineFactory.release(preferredFormatsPipeline);
  pipelineFactory.release(repeatedPreferredFormatsPipeline);
  pipelineFactory.release(explicitFormatsPipeline);
  pipelineFactory.release(screenFormatsPipeline);
  shader.destroy();

  void 0;
});

it('PipelineFactory preserves a synchronous compute cache entry when async compilation finishes', async () => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice?.props._cachePipelines) {
    return;
  }

  const pipelineFactory = new PipelineFactory(webgpuDevice);
  const shader = webgpuDevice.createShader({source: webgpuComputeSource});
  const props: ComputePipelineProps = {shader, shaderLayout: {bindings: []}};
  const originalCreateComputePipelineAsync =
    webgpuDevice.createComputePipelineAsync.bind(webgpuDevice);
  let releaseCompilation!: () => void;
  const compilationGate = new Promise<void>(resolve => (releaseCompilation = resolve));
  let discardedPipeline: ComputePipeline | undefined;
  webgpuDevice.createComputePipelineAsync = async asyncProps => {
    await compilationGate;
    discardedPipeline = await originalCreateComputePipelineAsync(asyncProps);
    return discardedPipeline;
  };

  try {
    const asynchronousPipelinePromise = pipelineFactory.createComputePipelineAsync(props);
    const synchronousPipeline = pipelineFactory.createComputePipeline(props);
    releaseCompilation();
    const asynchronousPipeline = await asynchronousPipelinePromise;

    expect(asynchronousPipeline).toBe(synchronousPipeline);
    expect(discardedPipeline?.destroyed).toBe(true);
    expect(() => pipelineFactory.release(synchronousPipeline)).not.toThrow();
    expect(() => pipelineFactory.release(asynchronousPipeline)).not.toThrow();
  } finally {
    webgpuDevice.createComputePipelineAsync = originalCreateComputePipelineAsync;
    shader.destroy();
  }
});

it('PipelineFactory preserves a synchronous render cache entry when async compilation finishes', async () => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice?.props._cachePipelines) {
    return;
  }

  const pipelineFactory = new PipelineFactory(webgpuDevice);
  const shader = webgpuDevice.createShader({source: webgpuAsyncRenderSource});
  const props: RenderPipelineProps = {
    vs: shader,
    fs: shader,
    topology: 'triangle-list'
  };
  const originalCreateRenderPipelineAsync =
    webgpuDevice.createRenderPipelineAsync.bind(webgpuDevice);
  let releaseCompilation!: () => void;
  const compilationGate = new Promise<void>(resolve => (releaseCompilation = resolve));
  let discardedPipeline: RenderPipeline | undefined;
  webgpuDevice.createRenderPipelineAsync = async asyncProps => {
    await compilationGate;
    discardedPipeline = await originalCreateRenderPipelineAsync(asyncProps);
    return discardedPipeline;
  };

  try {
    const asynchronousPipelinePromise = pipelineFactory.createRenderPipelineAsync(props);
    const synchronousPipeline = pipelineFactory.createRenderPipeline(props);
    releaseCompilation();
    const asynchronousPipeline = await asynchronousPipelinePromise;

    expect(asynchronousPipeline).toBe(synchronousPipeline);
    expect(discardedPipeline?.handle).toBe(null);
    expect(() => pipelineFactory.release(synchronousPipeline)).not.toThrow();
    expect(() => pipelineFactory.release(asynchronousPipeline)).not.toThrow();
  } finally {
    webgpuDevice.createRenderPipelineAsync = originalCreateRenderPipelineAsync;
    shader.destroy();
  }
});

it('PipelineFactory#caching with explicit WebGPU depth attachments when depth writes are disabled', async () => {
  const webgpuDevice = await getWebGPUTestDevice();
  if (!webgpuDevice) {
    void 0;
    void 0;
    return;
  }
  if (!webgpuDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webgpuDevice);
  const shader = webgpuDevice.createShader({source: webgpuRenderSource});

  const colorOnlyPipeline = pipelineFactory.createRenderPipeline({
    vs: shader,
    fs: shader,
    topology: 'triangle-list',
    colorAttachmentFormats: ['bgra8unorm']
  });
  const depthAttachedPipeline = pipelineFactory.createRenderPipeline({
    vs: shader,
    fs: shader,
    topology: 'triangle-list',
    colorAttachmentFormats: ['bgra8unorm'],
    depthStencilAttachmentFormat: 'depth24plus'
  });

  expect(
    colorOnlyPipeline,
    'Does not cache WebGPU pipelines across explicit depth attachment changes when depth writes are disabled'
  ).not.toBe(depthAttachedPipeline);

  pipelineFactory.release(colorOnlyPipeline);
  pipelineFactory.release(depthAttachedPipeline);
  shader.destroy();

  void 0;
});

it('PipelineFactory#caching with shaderLayout on webgl', async () => {
  const webglDevice = await getWebGLTestDevice();
  if (!webglDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webglDevice);

  const vs = webglDevice.createShader({stage: 'vertex', source: vsSource});
  const fs = webglDevice.createShader({stage: 'fragment', source: fsSource});

  const defaultPipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list'
  });
  const overrideLayoutPipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    shaderLayout: {
      bindings: [],
      attributes: [{name: 'positions', location: 0, type: 'vec4<f32>', stepMode: 'instance'}]
    }
  });

  expect(
    defaultPipeline,
    'Does not cache wrapper pipelines with different shader layout overrides'
  ).not.toBe(overrideLayoutPipeline);
  expect(
    defaultPipeline.handle,
    'Reuses the underlying WebGLProgram across shader layout variants'
  ).toBe(overrideLayoutPipeline.handle);

  const firstUniformLayoutPipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    _uniformBlockLayouts: [{name: 'firstUniforms', uniformTypes: {value: 'f32'}}]
  });
  const secondUniformLayoutPipeline = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'triangle-list',
    _uniformBlockLayouts: [{name: 'secondUniforms', uniformTypes: {value: 'vec4<f32>'}}]
  });

  expect(
    firstUniformLayoutPipeline,
    'Does not cache wrappers across incompatible module uniform layouts'
  ).not.toBe(secondUniformLayoutPipeline);
  expect(
    firstUniformLayoutPipeline.handle,
    'Keeps module uniform metadata out of the shared WebGLProgram cache key'
  ).toBe(secondUniformLayoutPipeline.handle);

  pipelineFactory.release(defaultPipeline);
  pipelineFactory.release(overrideLayoutPipeline);
  pipelineFactory.release(firstUniformLayoutPipeline);
  pipelineFactory.release(secondUniformLayoutPipeline);

  void 0;
});

it('PipelineFactory#shared WebGL program cache is keyed by shader identity', async () => {
  const webglDevice = await getWebGLTestDevice();
  if (!webglDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webglDevice);

  const vs1 = webglDevice.createShader({stage: 'vertex', source: vsSource});
  const vs2 = webglDevice.createShader({stage: 'vertex', source: alternateVsSource});
  const fs = webglDevice.createShader({stage: 'fragment', source: fsSource});

  const pipeline1 = pipelineFactory.createRenderPipeline({vs: vs1, fs, topology: 'triangle-list'});
  const pipeline2 = pipelineFactory.createRenderPipeline({vs: vs2, fs, topology: 'triangle-list'});

  expect(
    pipeline1.sharedRenderPipeline,
    'Does not share WebGL programs across different shader sources'
  ).not.toBe(pipeline2.sharedRenderPipeline);
  expect(pipeline1.handle, 'Creates a distinct WebGLProgram when shaders differ').not.toBe(
    pipeline2.handle
  );

  pipelineFactory.release(pipeline1);
  pipelineFactory.release(pipeline2);

  void 0;
});

it.skip('PipelineFactory#sharing can be disabled independently from wrapper caching', async () => {
  let webglDevice: WebGLDevice | null = null;
  try {
    webglDevice = (await luma.createDevice({
      id: 'webgl-test-device-no-sharing',
      type: 'webgl',
      adapters: [webgl2Adapter],
      createCanvasContext: {width: 1, height: 1},
      debug: true,
      _cachePipelines: true,
      _sharePipelines: false
    })) as WebGLDevice;

    const pipelineFactory = new PipelineFactory(webglDevice);
    const initialSharedRenderPipelineCount = getSharedRenderPipelineCount(webglDevice);

    const vs = webglDevice.createShader({stage: 'vertex', source: vsSource});
    const fs = webglDevice.createShader({stage: 'fragment', source: fsSource});

    const pipeline1 = pipelineFactory.createRenderPipeline({
      vs,
      fs,
      topology: 'triangle-list',
      parameters: {cullMode: 'back'}
    });
    const pipeline2 = pipelineFactory.createRenderPipeline({
      vs,
      fs,
      topology: 'triangle-list',
      parameters: {cullMode: 'front'}
    });

    expect(pipeline1, 'Still creates distinct wrapper pipelines when parameters differ').not.toBe(
      pipeline2
    );
    expect(
      pipeline1.sharedRenderPipeline,
      'Creates distinct shared render pipeline resources when sharing is disabled'
    ).not.toBe(pipeline2.sharedRenderPipeline);
    expect(
      getSharedRenderPipelineCount(webglDevice),
      'Tracks separate shared render pipeline resources for each wrapper when sharing is disabled'
    ).toBe(initialSharedRenderPipelineCount + 2);
    expect(
      pipeline1.handle,
      'Does not share the underlying WebGLProgram when sharing is disabled'
    ).not.toBe(pipeline2.handle);

    pipelineFactory.release(pipeline1);
    pipelineFactory.release(pipeline2);
    expect(
      getSharedRenderPipelineCount(webglDevice),
      'Shared render pipeline resources remain cached after release'
    ).toBe(initialSharedRenderPipelineCount + 2);
  } finally {
    webglDevice?.destroy();
  }

  void 0;
});

it('PipelineFactory#shared WebGL program cache is keyed by transform feedback varyings', async () => {
  const webglDevice = await getWebGLTestDevice();
  if (!webglDevice.props._cachePipelines) {
    void 0;
    void 0;
    return;
  }

  const pipelineFactory = new PipelineFactory(webglDevice);

  const vs = webglDevice.createShader({stage: 'vertex', source: transformVsSource});
  const fs = webglDevice.createShader({stage: 'fragment', source: transformFsSource});

  const pipeline1 = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'point-list',
    varyings: ['outValue']
  } as any);
  const pipeline2 = pipelineFactory.createRenderPipeline({
    vs,
    fs,
    topology: 'point-list',
    varyings: ['otherValue']
  } as any);

  expect(
    pipeline1.sharedRenderPipeline,
    'Does not share WebGL programs across different transform feedback varying sets'
  ).not.toBe(pipeline2.sharedRenderPipeline);
  expect(
    pipeline1.handle,
    'Creates distinct WebGLPrograms when transform feedback varyings differ'
  ).not.toBe(pipeline2.handle);

  pipelineFactory.release(pipeline1);
  pipelineFactory.release(pipeline2);

  void 0;
});

for (const getDevice of [getWebGPUTestDevice, getWebGLTestDevice]) {
  it(`PipelineFactory keys fixed parameters by value on ${getDevice.name}`, async context => {
    const device = await getDevice();
    if (!device?.props._cachePipelines) return context.skip('No cached pipeline device');

    const webgpu = device.type === 'webgpu';
    using vs = device.createShader({
      stage: 'vertex',
      source: webgpu ? webgpuRenderSource : vsSource
    });
    using fs = device.createShader({
      stage: 'fragment',
      source: webgpu ? webgpuRenderSource : fsSource
    });
    const factory = new PipelineFactory(device);
    const parameters = {cullMode: 'back', colorMask: 15, blend: false} as const;
    const reordered = {
      blend: false,
      viewport: [0, 0, 4, 4],
      colorMask: 15,
      cullMode: 'back'
    } as const;
    const first = factory.createRenderPipeline({vs, fs, parameters});
    const same = await factory.createRenderPipelineAsync({vs, fs, parameters: reordered});
    const changed = factory.createRenderPipeline({
      vs,
      fs,
      parameters: {...parameters, cullMode: 'front'}
    });
    try {
      expect(first.isErrored).toBe(false);
      expect(same).toBe(first);
      expect(changed).not.toBe(first);
      if (webgpu) {
        const disabledBlendFactors = factory.createRenderPipeline({
          vs,
          fs,
          parameters: {...parameters, blendColorSrcFactor: 'src-alpha'}
        });
        expect(disabledBlendFactors).toBe(first);
        factory.release(disabledBlendFactors);
      }
    } finally {
      factory.release(first);
      factory.release(same);
      factory.release(changed);
    }
  });
}

it('PipelineFactory distinguishes an absent fragment stage from the first shader key', async context => {
  const device = await getWebGPUTestDevice();
  if (!device?.props._cachePipelines) return context.skip('No cached WebGPU device');

  using shader = device.createShader({source: webgpuRenderSource});
  const factory = new PipelineFactory(device);
  const props = {vs: shader, depthStencilAttachmentFormat: 'depth24plus'} as const;
  const color = factory.createRenderPipeline({...props, fs: shader});
  const depthOnly = factory.createRenderPipeline(props);
  try {
    expect(color.isErrored).toBe(false);
    expect(depthOnly.isErrored).toBe(false);
    expect(depthOnly).not.toBe(color);
  } finally {
    factory.release(color);
    factory.release(depthOnly);
  }
});

async function createLinkBatchTestDevice(): Promise<WebGLDevice | null> {
  try {
    return (await luma.createDevice({
      id: 'webgl-link-batch-test-device',
      type: 'webgl',
      adapters: [webgl2Adapter],
      createCanvasContext: {width: 1, height: 1},
      debug: false,
      _cachePipelines: true,
      _sharePipelines: true
    })) as WebGLDevice;
  } catch {
    return null;
  }
}

/** Records the order of native link calls and link status queries. */
function recordLinkCalls(device: WebGLDevice): {calls: string[]; restore: () => void} {
  const {gl} = device;
  const calls: string[] = [];
  const linkProgram = gl.linkProgram;
  const getProgramParameter = gl.getProgramParameter;
  gl.linkProgram = function (program) {
    calls.push('link');
    return linkProgram.call(this, program);
  };
  gl.getProgramParameter = function (program, pname) {
    if (pname === gl.LINK_STATUS) calls.push('status');
    return getProgramParameter.call(this, program, pname);
  };
  return {
    calls,
    restore: () => {
      gl.linkProgram = linkProgram;
      gl.getProgramParameter = getProgramParameter;
    }
  };
}

it('PipelineFactory issues all WebGL links of a compilation scope before reading a link status', async () => {
  const device = await createLinkBatchTestDevice();
  if (!device || device.features.has('compilation-status-async-webgl')) return;
  const factory = new PipelineFactory(device);
  const vs1 = device.createShader({stage: 'vertex', source: vsSource});
  const vs2 = device.createShader({stage: 'vertex', source: alternateVsSource});
  const fs = device.createShader({stage: 'fragment', source: fsSource});
  const {calls, restore} = recordLinkCalls(device);
  try {
    const compilation = PipelineFactory.beginAsyncCompilation(device);
    let pending: Promise<RenderPipeline>[];
    try {
      pending = [
        factory.createRenderPipelineAsync({vs: vs1, fs, topology: 'triangle-list'}),
        factory.createRenderPipelineAsync({vs: vs2, fs, topology: 'triangle-list'})
      ];
      expect(calls, 'Issues both links without reading a status').toEqual(['link', 'link']);
    } finally {
      PipelineFactory.endAsyncCompilation(device, compilation);
    }
    const pipelines = await Promise.all(pending);
    expect(calls, 'Reads each status after both links').toEqual([
      'link',
      'link',
      'status',
      'status'
    ]);
    for (const pipeline of pipelines) {
      expect(pipeline.linkStatus).toBe('success');
      expect(pipeline.shaderLayout.attributes.map(attribute => attribute.name)).toContain(
        'positions'
      );
      factory.release(pipeline);
    }
  } finally {
    restore();
    device.destroy();
  }
});

it('PipelineFactory keeps the immediate WebGL link status read outside a compilation scope', async () => {
  const device = await createLinkBatchTestDevice();
  if (!device) return;
  const factory = new PipelineFactory(device);
  const vs = device.createShader({stage: 'vertex', source: vsSource});
  const fs = device.createShader({stage: 'fragment', source: fsSource});
  const {calls, restore} = recordLinkCalls(device);
  try {
    const pipeline = factory.createRenderPipeline({vs, fs, topology: 'triangle-list'});
    expect(calls).toEqual(['link', 'status']);
    expect(pipeline.linkStatus).toBe('success');
    factory.release(pipeline);
  } finally {
    restore();
    device.destroy();
  }
});

it('PipelineFactory completes a deferred WebGL link when a synchronous wrapper shares the program', async () => {
  const device = await createLinkBatchTestDevice();
  if (!device || device.features.has('compilation-status-async-webgl')) return;
  const factory = new PipelineFactory(device);
  const vs = device.createShader({stage: 'vertex', source: vsSource});
  const fs = device.createShader({stage: 'fragment', source: fsSource});
  try {
    const compilation = PipelineFactory.beginAsyncCompilation(device);
    let pending: Promise<RenderPipeline>;
    let synchronousPipeline: RenderPipeline;
    try {
      pending = factory.createRenderPipelineAsync({vs, fs, topology: 'triangle-list'});
      // Different parameters give a new wrapper on the same shared program.
      synchronousPipeline = factory.createRenderPipeline({
        vs,
        fs,
        topology: 'triangle-list',
        parameters: {cullMode: 'back'}
      });
      expect(synchronousPipeline.linkStatus, 'The synchronous wrapper reads the status').toBe(
        'success'
      );
    } finally {
      PipelineFactory.endAsyncCompilation(device, compilation);
    }
    const asyncPipeline = await pending;
    expect(asyncPipeline.sharedRenderPipeline).toBe(synchronousPipeline.sharedRenderPipeline);
    expect(asyncPipeline.linkStatus).toBe('success');
    factory.release(asyncPipeline);
    factory.release(synchronousPipeline);
  } finally {
    device.destroy();
  }
});

it('PipelineFactory prewarm issues WebGL links without reading a status, then reuses the programs', async () => {
  const device = await createLinkBatchTestDevice();
  if (!device) return;
  const factory = new PipelineFactory(device);
  const vs1 = device.createShader({stage: 'vertex', source: vsSource});
  const vs2 = device.createShader({stage: 'vertex', source: alternateVsSource});
  const fs = device.createShader({stage: 'fragment', source: fsSource});
  const {calls, restore} = recordLinkCalls(device);
  try {
    const prewarm = PipelineFactory.beginPrewarm(device);
    if (!prewarm.active) {
      PipelineFactory.endPrewarm(device, prewarm);
      return;
    }
    let pending: RenderPipeline[];
    let ready: Promise<void>;
    try {
      pending = [
        factory.createRenderPipeline({vs: vs1, fs, topology: 'triangle-list'}),
        factory.createRenderPipeline({vs: vs2, fs, topology: 'triangle-list'}),
        // Other parameters: a second owner of the first program.
        factory.createRenderPipeline({
          vs: vs1,
          fs,
          topology: 'triangle-list',
          parameters: {cullMode: 'back'}
        })
      ];
      expect(calls, 'Issues one link per program, and reads no status').toEqual(['link', 'link']);
    } finally {
      ready = PipelineFactory.endPrewarm(device, prewarm);
    }
    expect(pending.every(pipeline => pipeline instanceof PendingRenderPipeline)).toBe(true);
    expect(pending[0].shaderLayout.attributes, 'A pending pipeline has no layout').toEqual([]);
    expect(pending[0].sharedRenderPipeline).toBe(pending[2].sharedRenderPipeline);
    expect(prewarm.programCount).toBe(2);

    await ready;
    expect(calls, 'Reads each status after the links complete').toEqual([
      'link',
      'link',
      'status',
      'status'
    ]);

    const real = factory.createRenderPipeline({vs: vs1, fs, topology: 'triangle-list'});
    expect(calls.filter(call => call === 'link').length, 'No new link after the scope').toBe(2);
    expect(real).not.toBeInstanceOf(PendingRenderPipeline);
    expect(real.sharedRenderPipeline).toBe(pending[0].sharedRenderPipeline);
    expect(real.linkStatus).toBe('success');
    expect(real.shaderLayout.attributes.map(attribute => attribute.name)).toContain('positions');

    for (const pipeline of pending) factory.release(pipeline);
    factory.release(real);
    prewarm.release();
  } finally {
    restore();
    device.destroy();
  }
});

it('PipelineFactory prewarm keeps its programs cached until the scope is released', async () => {
  const device = await createLinkBatchTestDevice();
  if (!device) return;
  const factory = new PipelineFactory(device);
  const vs = device.createShader({stage: 'vertex', source: vsSource});
  const fs = device.createShader({stage: 'fragment', source: fsSource});
  const {calls, restore} = recordLinkCalls(device);
  try {
    const prewarm = PipelineFactory.beginPrewarm(device);
    if (!prewarm.active) {
      PipelineFactory.endPrewarm(device, prewarm);
      return;
    }
    const pending = factory.createRenderPipeline({vs, fs, topology: 'triangle-list'});
    await PipelineFactory.endPrewarm(device, prewarm);
    const program = pending.sharedRenderPipeline!;

    // The owner is destroyed before it draws. The scope still holds the program.
    factory.release(pending);
    expect(program.destroyed).toBe(false);
    const real = factory.createRenderPipeline({vs, fs, topology: 'triangle-list'});
    expect(real.sharedRenderPipeline).toBe(program);
    expect(calls.filter(call => call === 'link').length).toBe(1);

    prewarm.release();
    expect(program.destroyed, 'The real pipeline still uses the program').toBe(false);
    factory.release(real);

    // A program with no other user is destroyed when the scope is released.
    const secondPrewarm = PipelineFactory.beginPrewarm(device);
    const vs2 = device.createShader({stage: 'vertex', source: alternateVsSource});
    const unused = factory.createRenderPipeline({vs: vs2, fs, topology: 'triangle-list'});
    await PipelineFactory.endPrewarm(device, secondPrewarm);
    const unusedProgram = unused.sharedRenderPipeline!;
    factory.release(unused);
    expect(unusedProgram.destroyed).toBe(false);
    secondPrewarm.release();
    expect(unusedProgram.destroyed, 'Destroyed when the scope releases it').toBe(true);
  } finally {
    restore();
    device.destroy();
  }
});

it('PipelineFactory prewarm has no effect on a debug WebGL device or on WebGPU', async () => {
  const devices = [await getWebGLTestDevice(), await getWebGPUTestDevice()];
  for (const device of devices) {
    if (!device) continue;
    if (device.type === 'webgl' && !device.props.debug) continue;
    const factory = new PipelineFactory(device);
    const prewarm = PipelineFactory.beginPrewarm(device);
    expect(prewarm.active, `${device.type}: the scope does nothing`).toBe(false);
    if (device.type === 'webgl') {
      const vs = device.createShader({stage: 'vertex', source: vsSource});
      const fs = device.createShader({stage: 'fragment', source: fsSource});
      const pipeline = factory.createRenderPipeline({vs, fs, topology: 'triangle-list'});
      expect(pipeline).not.toBeInstanceOf(PendingRenderPipeline);
      factory.release(pipeline);
    }
    await PipelineFactory.endPrewarm(device, prewarm);
    expect(prewarm.programCount).toBe(0);
  }
});

it('PipelineFactory prewarm resolves with a link error, and the program reports the error', async () => {
  const device = await createLinkBatchTestDevice();
  if (!device) return;
  const factory = new PipelineFactory(device);
  // Both stages compile. The varying types do not match, so the link fails.
  const vs = device.createShader({
    stage: 'vertex',
    source: `#version 300 es
in vec4 positions;
out vec4 vColor;
void main(void) { vColor = positions; gl_Position = positions; }
`
  });
  const fs = device.createShader({
    stage: 'fragment',
    source: `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 fragColor;
void main(void) { fragColor = vec4(vColor, 1.0); }
`
  });
  const reportError = device.reportError;
  const errors: unknown[] = [];
  device.reportError = (error: Error, context?: unknown) => {
    errors.push(error);
    return () => {};
  };
  try {
    const prewarm = PipelineFactory.beginPrewarm(device);
    if (!prewarm.active) {
      PipelineFactory.endPrewarm(device, prewarm);
      return;
    }
    const pending = factory.createRenderPipeline({vs, fs, topology: 'triangle-list'});
    await PipelineFactory.endPrewarm(device, prewarm);
    expect((pending.sharedRenderPipeline as any).linkStatus).toBe('error');
    // The report waits for the shader compile status, so it can come a little later.
    for (let attempt = 0; attempt < 20 && errors.length === 0; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    expect(errors.length, 'The link error is reported once').toBe(1);
    factory.release(pending);
    prewarm.release();
  } finally {
    device.reportError = reportError;
    device.destroy();
  }
});

it('PipelineFactory rejects a second prewarm scope on the same device', async () => {
  const device = await createLinkBatchTestDevice();
  if (!device) return;
  try {
    const prewarm = PipelineFactory.beginPrewarm(device);
    if (!prewarm.active) {
      PipelineFactory.endPrewarm(device, prewarm);
      return;
    }
    expect(() => PipelineFactory.beginPrewarm(device)).toThrow(/already active/);
    await PipelineFactory.endPrewarm(device, prewarm);
    prewarm.release();
  } finally {
    device.destroy();
  }
});
