// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {getWebGLTestDevice} from '@luma.gl/core/test-utils';
import {GL} from '@luma.gl/core/webgl-constants';
import {withGLParameters} from '@luma.gl/core/webgl';
import {expect, it} from 'vitest';

it('WEBGLTexture keeps borrowed handles read-only', async () => {
  const device = await getWebGLTestDevice();
  const {gl} = device;
  const textureHandle = gl.createTexture()!;
  const methodCallCounts = {
    deleteTexture: 0,
    generateMipmap: 0,
    texParameteri: 0,
    texStorage2D: 0
  };
  const originalDeleteTexture = gl.deleteTexture.bind(gl);
  const originalGenerateMipmap = gl.generateMipmap.bind(gl);
  const originalTexParameteri = gl.texParameteri.bind(gl);
  const originalTexStorage2D = gl.texStorage2D.bind(gl);
  gl.deleteTexture = (texture => {
    methodCallCounts.deleteTexture++;
    return originalDeleteTexture(texture);
  }) as typeof gl.deleteTexture;
  gl.generateMipmap = (target => {
    methodCallCounts.generateMipmap++;
    return originalGenerateMipmap(target);
  }) as typeof gl.generateMipmap;
  gl.texParameteri = ((target, parameterName, parameterValue) => {
    methodCallCounts.texParameteri++;
    return originalTexParameteri(target, parameterName, parameterValue);
  }) as typeof gl.texParameteri;
  gl.texStorage2D = ((target, levels, internalFormat, width, height) => {
    methodCallCounts.texStorage2D++;
    return originalTexStorage2D(target, levels, internalFormat, width, height);
  }) as typeof gl.texStorage2D;

  try {
    expect(
      () => device.createTexture({_isHandleBorrowed: true, width: 1, height: 1}),
      'borrowed wrapper requires an external texture handle'
    ).toThrow(/require.*texture handle/);

    const texture = device.createTexture({
      handle: textureHandle,
      _isHandleBorrowed: true,
      width: 4,
      height: 2
    });

    expect(texture.isHandleBorrowed, 'resource records borrowed handle ownership').toBe(true);
    expect(texture.ownsHandle, 'resource does not own borrowed handle').toBe(false);
    expect(methodCallCounts.texStorage2D, 'borrowed wrapper does not allocate storage').toBe(0);
    expect(methodCallCounts.texParameteri, 'borrowed wrapper does not mutate sampler state').toBe(
      0
    );
    expect(
      () => texture.generateMipmapsWebGL(),
      'borrowed wrapper rejects mipmap generation'
    ).toThrow(/borrowed read-only/);
    expect(
      () => texture.copyElementImage({} as never),
      'borrowed wrapper rejects element uploads'
    ).toThrow(/borrowed read-only/);
    expect(
      () => texture.clone({width: 8, height: 4}),
      'borrowed wrapper rejects resize-like clones'
    ).toThrow(/resize borrowed read-only/);
    expect(methodCallCounts.generateMipmap, 'rejected mipmap generation does not touch GL').toBe(0);

    texture.destroy();
    expect(
      methodCallCounts.deleteTexture,
      'destroying wrapper does not delete borrowed handle'
    ).toBe(0);
  } finally {
    gl.deleteTexture = originalDeleteTexture;
    gl.generateMipmap = originalGenerateMipmap;
    gl.texParameteri = originalTexParameteri;
    gl.texStorage2D = originalTexStorage2D;
    originalDeleteTexture(textureHandle);
    device.destroy();
  }
});

it('rejects a non-identity swizzle before allocating a WebGL texture or view', async () => {
  const device = await getWebGLTestDevice();
  expect(() => device.createTexture({width: 1, height: 1, view: {swizzle: 'rrr1'}})).toThrow();

  const texture = device.createTexture({width: 1, height: 1, view: {swizzle: 'rgba'}});
  try {
    expect(() =>
      texture.createView({swizzle: 'rrr1', mipLevelCount: 1, arrayLayerCount: 1})
    ).toThrow();
  } finally {
    texture.destroy();
  }
});

it('samples compressed WebGL textures with a mipmap filter', async () => {
  const device = await getWebGLTestDevice();
  const format = (['bc1-rgb-unorm-webgl', 'etc2-rgb8unorm'] as const).find(candidate =>
    device.isTextureFormatSupported(candidate)
  );
  if (!format) {
    return;
  }
  const {gl} = device;

  // Solid red 4x4 blocks: BC1 with both endpoints red, ETC2 in individual mode with red bases.
  const redBlock =
    format === 'bc1-rgb-unorm-webgl'
      ? [0x00, 0xf8, 0x00, 0xf8, 0, 0, 0, 0]
      : [0xff, 0, 0, 0, 0, 0, 0, 0];
  const getRedBlocks = (size: number) => {
    const blockCount = Math.ceil(size / 4) ** 2;
    const data = new Uint8Array(blockCount * 8);
    for (let blockIndex = 0; blockIndex < blockCount; blockIndex++) {
      data.set(redBlock, blockIndex * 8);
    }
    return data;
  };

  const program = gl.createProgram()!;
  for (const [type, source] of [
    [
      GL.VERTEX_SHADER,
      `#version 300 es
in vec2 position;
out vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`
    ],
    [
      GL.FRAGMENT_SHADER,
      `#version 300 es
precision highp float;
uniform sampler2D colorTexture;
in vec2 uv;
out vec4 color;
void main() {
  color = texture(colorTexture, uv);
}`
    ]
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program, 0, 'position');
  gl.linkProgram(program);

  const vertexArray = gl.createVertexArray();
  const vertexBuffer = gl.createBuffer();
  const renderbuffer = gl.createRenderbuffer();
  const framebuffer = gl.createFramebuffer();
  try {
    // The device is shared between tests: withGLParameters restores the viewport, clear color
    // and bindings this test changes, so the deletes below leave no stale tracked binding.
    withGLParameters(
      gl,
      {[GL.VIEWPORT]: [0, 0, 4, 4], [GL.COLOR_CLEAR_VALUE]: [0, 0, 1, 1]},
      () => {
        gl.bindVertexArray(vertexArray);
        gl.bindBuffer(GL.ARRAY_BUFFER, vertexBuffer);
        gl.bufferData(
          GL.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
          GL.STATIC_DRAW
        );
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, GL.FLOAT, false, 0, 0);
        gl.bindRenderbuffer(GL.RENDERBUFFER, renderbuffer);
        gl.renderbufferStorage(GL.RENDERBUFFER, GL.RGBA8, 4, 4);
        gl.bindFramebuffer(GL.FRAMEBUFFER, framebuffer);
        gl.framebufferRenderbuffer(
          GL.FRAMEBUFFER,
          GL.COLOR_ATTACHMENT0,
          GL.RENDERBUFFER,
          renderbuffer
        );

        // A compressed chain stops at the block size, so a 16x16 texture has 16, 8 and 4 pixel levels.
        // Drawing it into 4x4 pixels samples the smallest level.
        for (const mipLevels of [1, 3]) {
          const texture = device.createTexture({
            format,
            width: 16,
            height: 16,
            mipLevels,
            data: getRedBlocks(16),
            sampler: {minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear'}
          });
          try {
            for (let mipLevel = 1; mipLevel < mipLevels; mipLevel++) {
              const size = 16 >> mipLevel;
              texture.writeData(getRedBlocks(size), {width: size, height: size, mipLevel});
            }

            // Sample through the texture's own parameters, not a sampler left on unit 0.
            gl.activeTexture(GL.TEXTURE0);
            gl.bindSampler(0, null);
            gl.bindTexture(GL.TEXTURE_2D, texture.handle);
            expect(
              gl.getTexParameter(GL.TEXTURE_2D, GL.TEXTURE_MAX_LEVEL),
              `${mipLevels} levels`
            ).toBe(mipLevels - 1);

            gl.useProgram(program);
            gl.uniform1i(gl.getUniformLocation(program, 'colorTexture'), 0);
            gl.clear(GL.COLOR_BUFFER_BIT);
            gl.drawArrays(GL.TRIANGLE_STRIP, 0, 4);
            const pixel = new Uint8Array(4);
            gl.readPixels(2, 2, 1, 1, GL.RGBA, GL.UNSIGNED_BYTE, pixel);
            expect(pixel[0], `${mipLevels} levels sample red, not black`).toBeGreaterThan(200);
            expect(pixel[1], `${mipLevels} levels sample red, not black`).toBeLessThan(32);
          } finally {
            gl.bindTexture(GL.TEXTURE_2D, null);
            texture.destroy();
          }
        }
      }
    );
  } finally {
    gl.deleteFramebuffer(framebuffer);
    gl.deleteRenderbuffer(renderbuffer);
    gl.deleteBuffer(vertexBuffer);
    gl.deleteVertexArray(vertexArray);
    gl.deleteProgram(program);
  }
});
