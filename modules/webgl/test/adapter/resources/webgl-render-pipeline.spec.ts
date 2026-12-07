// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';

import {Buffer} from '@luma.gl/core';
import {GL} from '@luma.gl/webgl/constants';
import {getWebGLTestDevice} from '@luma.gl/test-utils';
import {WEBGLRenderPass} from '@luma.gl/webgl';

const VS_THREE_UBOS = /* glsl */ `\
#version 300 es
layout(std140) uniform;

uniform BlockA {
  float valueA;
} blockA;

uniform BlockB {
  float valueB;
} blockB;

uniform BlockC {
  float valueC;
} blockC;

const vec2 POSITIONS[3] = vec2[3](
  vec2(0.0, 0.5),
  vec2(-0.5, -0.5),
  vec2(0.5, -0.5)
);

void main() {
  float offset = blockA.valueA + blockB.valueB + blockC.valueC;
  gl_Position = vec4(POSITIONS[gl_VertexID] + vec2(offset * 0.0), 0.0, 1.0);
}
`;

const FS_THREE_UBOS = /* glsl */ `\
#version 300 es
precision highp float;

out vec4 fragColor;

void main() {
  fragColor = vec4(1.0);
}
`;

const VS_MIXED_SAMPLERS = /* glsl */ `\
#version 300 es

void main() {
  vec2 positions[3] = vec2[3](
    vec2(0.0, 0.5),
    vec2(-0.5, -0.5),
    vec2(0.5, -0.5)
  );
  gl_Position = vec4(positions[gl_VertexID], 0.0, 1.0);
}
`;

const VS_INDEXED_DRAW = /* glsl */ `\
#version 300 es

const vec2 POSITIONS[3] = vec2[3](
  vec2(0.0, 0.5),
  vec2(-0.5, -0.5),
  vec2(0.5, -0.5)
);

void main() {
  gl_Position = vec4(POSITIONS[gl_VertexID], 0.0, 1.0);
}
`;

const FS_MIXED_SAMPLERS = /* glsl */ `\
#version 300 es
precision highp float;

uniform sampler2D colorTexture;
uniform samplerCube cubeTexture;

out vec4 fragColor;

void main() {
  vec4 color = texture(colorTexture, vec2(0.5, 0.5));
  vec4 environment = texture(cubeTexture, normalize(vec3(0.2, 0.3, 1.0)));
  fragColor = mix(color, environment, 0.5);
}
`;

async function waitForLinkStatus(renderPipeline: {
  linkStatus: 'pending' | 'success' | 'error';
}): Promise<'pending' | 'success' | 'error'> {
  for (let iteration = 0; iteration < 50 && renderPipeline.linkStatus === 'pending'; iteration++) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }

  return renderPipeline.linkStatus;
}

it('draws with the correct buffers when unknown uniform block names resolve to a live index', async () => {
  const device = await getWebGLTestDevice();
  const {gl} = device;
  const vertexShader = device.createShader({
    stage: 'vertex',
    source: `#version 300 es
void main() { gl_Position = vec4(0, 0, 0, 1); gl_PointSize = 1.0; }`
  });
  const fragmentShader = device.createShader({
    stage: 'fragment',
    source: `#version 300 es
precision highp float;
layout(std140) uniform RedUniforms { float value; } red;
layout(std140) uniform GreenUniforms { float value; } green;
out vec4 color;
void main() { color = vec4(red.value, green.value, 0, 1); }`
  });
  const framebuffer = device.createFramebuffer({
    width: 1,
    height: 1,
    colorAttachments: ['rgba8unorm']
  });
  const redBuffer = device.createBuffer({
    usage: Buffer.UNIFORM,
    data: new Float32Array([1, 0, 0, 0])
  });
  const greenBuffer = device.createBuffer({
    usage: Buffer.UNIFORM,
    data: new Float32Array([0.25, 0, 0, 0])
  });
  const getUniformBlockIndex = gl.getUniformBlockIndex;
  // Unknown names, including the application alias, appear to identify the other active block.
  gl.getUniformBlockIndex = (program, name) => {
    const index = getUniformBlockIndex.call(gl, program, name);
    return index === GL.INVALID_INDEX
      ? getUniformBlockIndex.call(gl, program, 'GreenUniforms')
      : index;
  };
  let pipeline: ReturnType<typeof device.createRenderPipeline> | undefined;
  let vertexArray: ReturnType<typeof device.createVertexArray> | undefined;
  try {
    pipeline = device.createRenderPipeline({
      vs: vertexShader,
      fs: fragmentShader,
      topology: 'point-list',
      _uniformBlockLayouts: ['MissingUniforms', 'RedUniforms', 'GreenUniforms'].map(name => ({
        name,
        uniformTypes: {value: 'f32'}
      })),
      shaderLayout: {
        attributes: [],
        bindings: [{type: 'uniform', name: 'Red', group: 0, location: 7}]
      }
    });
    expect(await waitForLinkStatus(pipeline)).toBe('success');
    vertexArray = device.createVertexArray({
      shaderLayout: pipeline.shaderLayout,
      bufferLayout: pipeline.bufferLayout
    });
    const renderPass = new WEBGLRenderPass(device, {framebuffer, clearColor: [0, 0, 1, 1]});
    try {
      renderPass.setPipeline(pipeline);
      renderPass.setVertexArray(vertexArray);
      renderPass.setBindings({Red: redBuffer, GreenUniforms: greenBuffer});
      expect(renderPass.draw({vertexCount: 1})).toBe(true);
    } finally {
      renderPass.end();
    }
    expect(
      Array.from(device.readPixelsToArrayWebGL(framebuffer, {sourceWidth: 1, sourceHeight: 1}))
    ).toEqual([255, 64, 0, 255]);
  } finally {
    gl.getUniformBlockIndex = getUniformBlockIndex;
    vertexArray?.destroy();
    pipeline?.destroy();
    framebuffer.destroy();
    redBuffer.destroy();
    greenBuffer.destroy();
    vertexShader.destroy();
    fragmentShader.destroy();
  }
});

it('WEBGLRenderPipeline#uniformBlockBinding applies block indices in the correct argument position', async () => {
  const device = await getWebGLTestDevice();
  const {gl} = device;

  const vs = device.createShader({stage: 'vertex', source: VS_THREE_UBOS});
  const fs = device.createShader({stage: 'fragment', source: FS_THREE_UBOS});
  const renderPipeline = device.createRenderPipeline({vs, fs, topology: 'triangle-list'});

  const linkStatus = await waitForLinkStatus(renderPipeline);
  expect(linkStatus, 'render pipeline linked successfully').toBe('success');
  if (linkStatus !== 'success') {
    renderPipeline.destroy();
    vs.destroy();
    fs.destroy();
    device.destroy();
    void 0;
    return;
  }

  const blockIndexByName = {
    BlockA: gl.getUniformBlockIndex(renderPipeline.handle, 'BlockA'),
    BlockB: gl.getUniformBlockIndex(renderPipeline.handle, 'BlockB'),
    BlockC: gl.getUniformBlockIndex(renderPipeline.handle, 'BlockC')
  };

  expect(blockIndexByName.BlockA, `BlockA has valid index`).not.toBe(GL.INVALID_INDEX);
  expect(blockIndexByName.BlockB, `BlockB has valid index`).not.toBe(GL.INVALID_INDEX);
  expect(blockIndexByName.BlockC, `BlockC has valid index`).not.toBe(GL.INVALID_INDEX);

  // Reorder bindings to a 3-cycle so swapped uniformBlockBinding arguments produce different results.
  renderPipeline.shaderLayout.bindings = [
    renderPipeline.shaderLayout.bindings.find(binding => binding.name === 'BlockB')!,
    renderPipeline.shaderLayout.bindings.find(binding => binding.name === 'BlockC')!,
    renderPipeline.shaderLayout.bindings.find(binding => binding.name === 'BlockA')!
  ];

  const bufferA = device.createBuffer({
    usage: Buffer.UNIFORM,
    data: new Float32Array([1, 0, 0, 0])
  });
  const bufferB = device.createBuffer({
    usage: Buffer.UNIFORM,
    data: new Float32Array([2, 0, 0, 0])
  });
  const bufferC = device.createBuffer({
    usage: Buffer.UNIFORM,
    data: new Float32Array([3, 0, 0, 0])
  });

  renderPipeline.setBindings({BlockA: bufferA, BlockB: bufferB, BlockC: bufferC});

  const vertexArray = device.createVertexArray({
    shaderLayout: renderPipeline.shaderLayout,
    bufferLayout: renderPipeline.bufferLayout
  });
  const renderPass = new WEBGLRenderPass(device, {});

  const didDraw = renderPipeline.draw({renderPass, vertexArray, vertexCount: 3});
  expect(Boolean(didDraw), 'draw triggers binding application').toBe(true);

  const expectedBindingPointByName = {
    BlockB: 0,
    BlockC: 1,
    BlockA: 2
  };

  for (const blockName of ['BlockA', 'BlockB', 'BlockC'] as const) {
    const reportedBinding = gl.getActiveUniformBlockParameter(
      renderPipeline.handle,
      blockIndexByName[blockName],
      GL.UNIFORM_BLOCK_BINDING
    );
    expect(
      reportedBinding,
      `${blockName} is bound to point ${expectedBindingPointByName[blockName]}`
    ).toBe(expectedBindingPointByName[blockName]);
  }

  renderPass.end();

  const canonicalRenderPass = new WEBGLRenderPass(device, {});
  expect(
    () => canonicalRenderPass.setBindings({BlockA: bufferA}),
    'pass bindings require an active pipeline'
  ).toThrow(/setPipeline.*must be called before setBindings/);
  canonicalRenderPass.setPipeline(renderPipeline);
  canonicalRenderPass.setBindings({BlockA: bufferA, BlockB: bufferB, BlockC: bufferC});
  canonicalRenderPass.setVertexArray(vertexArray);
  expect(
    Boolean(canonicalRenderPass.draw({vertexCount: 3})),
    'render pass owns WebGL pipeline, bindings, vertex array, and draw state'
  ).toBe(true);
  canonicalRenderPass.end();

  vertexArray.destroy();
  bufferA.destroy();
  bufferB.destroy();
  bufferC.destroy();
  renderPipeline.destroy();
  vs.destroy();
  fs.destroy();
  device.destroy();
  void 0;
});

it('WEBGLRenderPipeline creates module-backed blocks without driver member reflection', async () => {
  const device = await getWebGLTestDevice();
  const {gl} = device;
  const vertexShader = device.createShader({stage: 'vertex', source: VS_THREE_UBOS});
  const fragmentShader = device.createShader({stage: 'fragment', source: FS_THREE_UBOS});
  const getActiveUniforms = gl.getActiveUniforms.bind(gl);

  gl.getActiveUniforms = (() => null) as typeof gl.getActiveUniforms;
  let renderPipeline: ReturnType<typeof device.createRenderPipeline>;
  try {
    renderPipeline = device.createRenderPipeline({
      vs: vertexShader,
      fs: fragmentShader,
      topology: 'triangle-list',
      _uniformBlockLayouts: ['BlockA', 'BlockB', 'BlockC'].map(name => ({
        name,
        uniformTypes: {[`value${name.at(-1)}`]: 'f32'}
      }))
    });
  } finally {
    gl.getActiveUniforms = getActiveUniforms;
  }

  expect(
    renderPipeline.shaderLayout.bindings.map(binding => ({
      name: binding.name,
      minBindingSize: binding.minBindingSize,
      uniforms: binding.type === 'uniform' ? binding.uniforms : undefined
    }))
  ).toEqual([
    {
      name: 'BlockA',
      minBindingSize: 16,
      uniforms: [{name: 'valueA', format: 'f32', arrayLength: 1, byteOffset: 0, byteStride: 0}]
    },
    {
      name: 'BlockB',
      minBindingSize: 16,
      uniforms: [{name: 'valueB', format: 'f32', arrayLength: 1, byteOffset: 0, byteStride: 0}]
    },
    {
      name: 'BlockC',
      minBindingSize: 16,
      uniforms: [{name: 'valueC', format: 'f32', arrayLength: 1, byteOffset: 0, byteStride: 0}]
    }
  ]);

  renderPipeline.destroy();
  vertexShader.destroy();
  fragmentShader.destroy();
  device.destroy();
  void 0;
});

it('WEBGLRenderPipeline initializes mixed sampler uniforms before validation', async () => {
  const device = await getWebGLTestDevice();

  const vs = device.createShader({stage: 'vertex', source: VS_MIXED_SAMPLERS});
  const fs = device.createShader({stage: 'fragment', source: FS_MIXED_SAMPLERS});
  const renderPipeline = device.createRenderPipeline({vs, fs, topology: 'triangle-list'});

  const linkStatus = await waitForLinkStatus(renderPipeline);
  expect(linkStatus, 'render pipeline with sampler2D and samplerCube links successfully').toBe(
    'success'
  );

  renderPipeline.destroy();
  vs.destroy();
  fs.destroy();
  device.destroy();
  void 0;
});

it('WEBGLRenderPipeline uses indexCount for indexed draws', async () => {
  const device = await getWebGLTestDevice();
  const {gl} = device;
  const vs = device.createShader({stage: 'vertex', source: VS_INDEXED_DRAW});
  const fs = device.createShader({stage: 'fragment', source: FS_THREE_UBOS});
  const renderPipeline = device.createRenderPipeline({vs, fs, topology: 'triangle-list'});

  const linkStatus = await waitForLinkStatus(renderPipeline);
  expect(linkStatus, 'indexed render pipeline linked successfully').toBe('success');
  if (linkStatus !== 'success') {
    renderPipeline.destroy();
    vs.destroy();
    fs.destroy();
    device.destroy();
    void 0;
    return;
  }

  const indexBuffer = device.createBuffer({
    usage: Buffer.INDEX,
    data: new Uint16Array([0, 1, 2])
  });
  const vertexArray = device.createVertexArray({
    shaderLayout: renderPipeline.shaderLayout,
    bufferLayout: renderPipeline.bufferLayout
  });
  vertexArray.setIndexBuffer(indexBuffer);
  const renderPass = new WEBGLRenderPass(device, {});
  const indexedDrawCounts: number[] = [];
  const indexedInstancedDrawCounts: number[] = [];
  const drawElements = gl.drawElements.bind(gl);
  const drawElementsInstanced = gl.drawElementsInstanced.bind(gl);
  gl.drawElements = ((mode, count, type, offset) => {
    indexedDrawCounts.push(count);
    drawElements(mode, count, type, offset);
  }) as typeof gl.drawElements;
  gl.drawElementsInstanced = ((mode, count, type, offset, instanceCount) => {
    indexedInstancedDrawCounts.push(count);
    drawElementsInstanced(mode, count, type, offset, instanceCount);
  }) as typeof gl.drawElementsInstanced;

  try {
    renderPipeline.draw({renderPass, vertexArray, vertexCount: 3, indexCount: 2});
    renderPipeline.draw({
      renderPass,
      vertexArray,
      vertexCount: 3,
      indexCount: 2,
      isInstanced: true,
      instanceCount: 1
    });
  } finally {
    gl.drawElements = drawElements;
    gl.drawElementsInstanced = drawElementsInstanced;
  }

  expect(indexedDrawCounts, 'non-instanced indexed draw uses indexCount').toEqual([2]);
  expect(indexedInstancedDrawCounts, 'instanced indexed draw uses indexCount').toEqual([2]);

  renderPass.end();
  vertexArray.destroy();
  indexBuffer.destroy();
  renderPipeline.destroy();
  vs.destroy();
  fs.destroy();
  device.destroy();
  void 0;
});
