// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {afterAll, afterEach, beforeAll, beforeEach, expect, it, vi} from 'vitest';
import {luma, PipelineFactory, type Shader} from '@luma.gl/core/api';
import {webgl2Adapter, type WebGLDevice} from '@luma.gl/core/webgl';
import {GL} from '@luma.gl/core/webgl-constants';

let device: WebGLDevice;
let factory: PipelineFactory;
let vertexShader: Shader;
let fragmentShader: Shader;

beforeAll(async () => {
  device = (await luma.createDevice({
    type: 'webgl',
    adapters: [webgl2Adapter],
    createCanvasContext: {width: 1, height: 1},
    debug: false,
    _destroyPipelines: true
  })) as WebGLDevice;
});

beforeEach(() => {
  factory = new PipelineFactory(device);
  vertexShader = device.createShader({
    stage: 'vertex',
    source: 'in vec4 position; void main() { gl_Position = position; }'
  });
  fragmentShader = device.createShader({
    stage: 'fragment',
    source: 'precision highp float; out vec4 color; void main() { color = vec4(1.0); }'
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vertexShader.destroy();
  fragmentShader.destroy();
});

afterAll(() => device.destroy());

function getProps() {
  return {vs: vertexShader, fs: fragmentShader};
}

// Hold only the extension query. Link, validation and reflection still use real WebGL.
function delayLink() {
  const {gl} = device;
  const hasFeature = device.features.has.bind(device.features);
  vi.spyOn(device.features, 'has').mockImplementation(
    feature => feature === 'parallel-shader-compile-webgl' || hasFeature(feature)
  );
  let complete = false;
  const getParameter = gl.getProgramParameter.bind(gl);
  const queries = vi
    .spyOn(gl, 'getProgramParameter')
    .mockImplementation((program, parameter) =>
      parameter === GL.COMPLETION_STATUS_KHR ? complete : getParameter(program, parameter)
    );
  return {
    queries,
    complete: () => {
      complete = true;
    }
  };
}

it('resolves with a reflected layout and terminal shader state on the native path', async () => {
  const pipeline = await device.createRenderPipelineAsync(getProps());
  try {
    expect(pipeline.linkStatus).toBe('success');
    expect(pipeline.isPending).toBe(false);
    expect(pipeline.isErrored).toBe(false);
    expect(pipeline.shaderLayout.attributes[0].name).toBe('position');
    expect(await vertexShader.asyncCompilationStatus).toBe('success');
  } finally {
    pipeline.destroy();
  }
  expect(pipeline.sharedRenderPipeline?.destroyed).toBe(true);
});

it('does not query status, initialize samplers or reflect until completion', async () => {
  const {queries, complete} = delayLink();
  const validate = vi.spyOn(device.gl, 'validateProgram');
  const pending = device.createRenderPipelineAsync(getProps());
  await Promise.resolve();
  expect(queries.mock.calls.map(([, parameter]) => parameter)).toEqual([GL.COMPLETION_STATUS_KHR]);
  expect(validate).not.toHaveBeenCalled();
  complete();
  const pipeline = await pending;
  expect(validate).toHaveBeenCalledOnce();
  expect(pipeline.isPending).toBe(false);
  pipeline.destroy();
});

it('uses parallel compilation by default when the browser exposes the extension', async () => {
  const {gl} = device;
  const supported = Boolean(gl.getExtension('KHR_parallel_shader_compile'));
  expect(device.features.has('parallel-shader-compile-webgl')).toBe(supported);
  const queries = vi.spyOn(gl, 'getProgramParameter');
  const pipeline = await device.createRenderPipelineAsync(getProps());
  expect(queries.mock.calls.some(([, parameter]) => parameter === GL.COMPLETION_STATUS_KHR)).toBe(
    supported
  );
  pipeline.destroy();
});

it('honors disabledFeatures for shader and program polling, including optional requests', async () => {
  const fallback = (await luma.createDevice({
    type: 'webgl',
    adapters: [webgl2Adapter],
    createCanvasContext: {width: 1, height: 1},
    debug: false,
    optionalFeatures: ['parallel-shader-compile-webgl'],
    disabledFeatures: ['parallel-shader-compile-webgl']
  })) as WebGLDevice;
  try {
    expect(fallback.features.has('parallel-shader-compile-webgl')).toBe(false);
    expect(Array.from(fallback.features)).not.toContain('parallel-shader-compile-webgl');
    const queries = vi.spyOn(fallback.gl, 'getProgramParameter');
    const shaderQueries = vi.spyOn(fallback.gl, 'getShaderParameter');
    const vertex = fallback.createShader({stage: 'vertex', source: vertexShader.source});
    const fragment = fallback.createShader({stage: 'fragment', source: fragmentShader.source});
    expect(await vertex.asyncCompilationStatus).toBe('success');
    const pipeline = await fallback.createRenderPipelineAsync({vs: vertex, fs: fragment});
    expect(pipeline.isPending).toBe(false);
    expect(queries.mock.calls.map(([, parameter]) => parameter)).not.toContain(
      GL.COMPLETION_STATUS_KHR
    );
    expect(shaderQueries.mock.calls.map(([, parameter]) => parameter)).not.toContain(
      GL.COMPLETION_STATUS_KHR
    );
    pipeline.destroy();
    vertex.destroy();
    fragment.destroy();
  } finally {
    fallback.destroy();
  }
});

it('rejects device creation when a required feature is disabled', async () => {
  await expect(
    luma.createDevice({
      type: 'webgl',
      adapters: [webgl2Adapter],
      createCanvasContext: {width: 1, height: 1},
      requiredFeatures: ['parallel-shader-compile-webgl'],
      disabledFeatures: ['parallel-shader-compile-webgl']
    })
  ).rejects.toThrow('parallel-shader-compile-webgl');
});

it('shares pending requests, completed wrappers and a single program across distinct variants', async () => {
  const {complete} = delayLink();
  const link = vi.spyOn(device.gl, 'linkProgram');
  const validate = vi.spyOn(device.gl, 'validateProgram');
  const first = factory.createRenderPipelineAsync(getProps());
  const second = factory.createRenderPipelineAsync(getProps());
  const variant = factory.createRenderPipelineAsync({...getProps(), topology: 'line-list'});
  complete();
  const [pipeline, duplicate, other] = await Promise.all([first, second, variant]);
  expect(link).toHaveBeenCalledOnce();
  expect(validate).toHaveBeenCalledOnce();
  expect(duplicate).toBe(pipeline);
  expect(other).not.toBe(pipeline);
  expect(other.handle).toBe(pipeline.handle);
  const cached = factory.createRenderPipeline(getProps());
  expect(cached).toBe(pipeline);
  factory.release(cached);
  factory.release(duplicate);
  expect(pipeline.destroyed).toBe(false);
  factory.release(pipeline);
  expect(pipeline.destroyed).toBe(true);
  expect(other.sharedRenderPipeline?.destroyed).toBe(false);
  factory.release(other);
  expect(other.sharedRenderPipeline?.destroyed).toBe(true);
});

it('lets a synchronous caller finish a shared link without double validation or leaked references', async () => {
  const {complete} = delayLink();
  const validate = vi.spyOn(device.gl, 'validateProgram');
  const pending = factory.createRenderPipelineAsync(getProps());
  const pipeline = factory.createRenderPipeline(getProps());
  expect(pipeline.isPending).toBe(false);
  complete();
  const result = await pending;
  expect(result).toBe(pipeline);
  expect(validate).toHaveBeenCalledOnce();
  factory.release(pipeline);
  factory.release(result);
  expect(pipeline.sharedRenderPipeline?.destroyed).toBe(true);
});

it('rejects a real shader error and releases the direct program', async () => {
  const shader = device.createShader({stage: 'fragment', source: 'invalid shader'});
  const remove = vi.spyOn(device.gl, 'deleteProgram');
  try {
    await expect(device.createRenderPipelineAsync({vs: vertexShader, fs: shader})).rejects.toThrow(
      'Link error'
    );
    expect(shader.compilationStatus).toBe('error');
    expect(vertexShader.compilationStatus).toBe('success');
    expect(remove).toHaveBeenCalledOnce();
  } finally {
    shader.destroy();
  }
});

it('releases a failed shared program for all waiters and allows a fresh retry', async () => {
  const {gl} = device;
  const remove = vi.spyOn(gl, 'deleteProgram');
  const getParameter = gl.getProgramParameter.bind(gl);
  const queries = vi
    .spyOn(gl, 'getProgramParameter')
    .mockImplementation((program, parameter) =>
      parameter === GL.VALIDATE_STATUS ? false : getParameter(program, parameter)
    );
  const results = await Promise.allSettled([
    factory.createRenderPipelineAsync(getProps()),
    factory.createRenderPipelineAsync(getProps()),
    factory.createRenderPipelineAsync({...getProps(), topology: 'line-list'})
  ]);
  for (const result of results) {
    expect(result).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({message: expect.stringContaining('Validation error')})
    });
  }
  expect(remove).toHaveBeenCalledOnce();
  queries.mockRestore();
  const pipeline = await factory.createRenderPipelineAsync(getProps());
  expect(pipeline.linkStatus).toBe('success');
  factory.release(pipeline);
  expect(remove).toHaveBeenCalledTimes(2);
});

it('stops polling on device loss before querying link status', async () => {
  const {queries, complete} = delayLink();
  const pending = device.createRenderPipelineAsync(getProps());
  vi.spyOn(device, 'isLost', 'get').mockReturnValue(true);
  complete();
  await expect(pending).rejects.toThrow('unavailable');
  expect(queries).toHaveBeenCalledOnce();
});

it('stops shader polling after destruction without querying a deleted handle', async () => {
  delayLink();
  const queries = vi.spyOn(device.gl, 'getShaderParameter').mockReturnValue(false);
  const pending = vertexShader.asyncCompilationStatus;
  vertexShader.destroy();
  await expect(pending).resolves.toBe('error');
  expect(queries).toHaveBeenCalledOnce();
});

it('preserves a different active program during async sampler setup and destruction', async () => {
  const {gl} = device;
  const active = device.createRenderPipeline(getProps());
  try {
    const {complete} = delayLink();
    const pending = device.createRenderPipelineAsync(getProps());
    gl.useProgram(active.handle);
    complete();
    const result = await pending;
    expect(result.handle).not.toBe(active.handle);
    expect(gl.getParameter(GL.CURRENT_PROGRAM)).toBe(active.handle);
    result.destroy();
    expect(gl.getParameter(GL.CURRENT_PROGRAM)).toBe(active.handle);
  } finally {
    active.destroy();
  }
});

it('does not reuse concurrent direct requests outside the factory', async () => {
  const {complete} = delayLink();
  const first = device.createRenderPipelineAsync(getProps());
  const second = device.createRenderPipelineAsync(getProps());
  complete();
  const [left, right] = await Promise.all([first, second]);
  expect(left.handle).not.toBe(right.handle);
  left.destroy();
  expect(right.sharedRenderPipeline?.destroyed).toBe(false);
  right.destroy();
});

it('rejects incompatible stages even though both shaders compiled', async () => {
  const shader = device.createShader({
    stage: 'fragment',
    source:
      'precision highp float; in vec4 missing; out vec4 color; void main() { color = missing; }'
  });
  try {
    await expect(device.createRenderPipelineAsync({vs: vertexShader, fs: shader})).rejects.toThrow(
      'Link error'
    );
    expect(vertexShader.compilationStatus).toBe('success');
    expect(shader.compilationStatus).toBe('success');
  } finally {
    shader.destroy();
  }
});

it('rejects a stale release after a pipeline is reacquired under the same key', async () => {
  const original = await factory.createRenderPipelineAsync(getProps());
  factory.release(original);
  const replacement = await factory.createRenderPipelineAsync(getProps());
  expect(replacement).not.toBe(original);
  expect(() => factory.release(original)).toThrow('matched incorrect entry');
  expect(replacement.destroyed).toBe(false);
  factory.release(replacement);
  expect(replacement.sharedRenderPipeline?.destroyed).toBe(true);
});

it('rejects a synchronous cached failure without retaining extra wrapper references', async () => {
  const report = vi.spyOn(device, 'reportError').mockReturnValue(() => {});
  const invalid = device.createShader({stage: 'fragment', source: 'invalid shader'});
  const props = {vs: vertexShader, fs: invalid};
  const pipeline = factory.createRenderPipeline(props);
  try {
    expect(pipeline.linkStatus).toBe('error');
    const error = report.mock.calls[0][0];
    expect(error.message).toContain('Link error');
    await expect(factory.createRenderPipelineAsync(props)).rejects.toBe(error);
    await expect(factory.createRenderPipelineAsync(props)).rejects.toBe(error);
    expect(report).toHaveBeenCalledOnce();
    expect(pipeline.destroyed).toBe(false);
  } finally {
    factory.release(pipeline);
    invalid.destroy();
  }
  expect(pipeline.destroyed).toBe(true);
  expect(pipeline.sharedRenderPipeline?.destroyed).toBe(true);
});

it('keeps the active program when a synchronous request finishes a pending link', async () => {
  const {gl} = device;
  const active = device.createRenderPipeline(getProps());
  gl.useProgram(active.handle);
  const {complete} = delayLink();
  const pending = factory.createRenderPipelineAsync(getProps());
  const synchronous = factory.createRenderPipeline(getProps());
  const current = gl.getParameter(GL.CURRENT_PROGRAM);
  complete();
  const asynchronous = await pending;
  try {
    expect(current).toBe(active.handle);
    expect(gl.getParameter(GL.CURRENT_PROGRAM)).toBe(active.handle);
    expect(asynchronous).toBe(synchronous);
  } finally {
    factory.release(synchronous);
    factory.release(asynchronous);
    active.destroy();
  }
});
