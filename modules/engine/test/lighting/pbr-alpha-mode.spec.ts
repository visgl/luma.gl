// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {Model, ShaderInputs} from '@luma.gl/engine/api';
import {createPBRMaterial} from '@luma.gl/engine/materials';
import {pbrMaterial, pbrScene} from '@luma.gl/shaders';

/** Base color alpha of the test material. It reads back as 64 when the shader passes it through. */
const BASE_COLOR_ALPHA = 0.25;

/** Alpha the target is cleared to. A discarded fragment leaves it in place. */
const CLEAR_ALPHA = 128;

/** One alpha mode to draw, and the alpha it must leave in the target. */
type AlphaModeTestCase = {
  /** Describes the glTF alpha mode the defines stand for. */
  title: string;
  /** Shader defines that select the alpha mode. */
  defines: Record<string, boolean>;
  /** Value of the `alphaCutoff` uniform. */
  alphaCutoff: number;
  /** Value of the `alphaCutoffEnabled` uniform, which a glTF MASK material sets. */
  alphaCutoffEnabled?: boolean;
  /** Alpha of the vertex color the fragment shader passes in. Defaults to 1. */
  vertexColorAlpha?: number;
  /** Alpha expected in the target after the draw. */
  expectedAlpha: number;
};

/** Alpha modes drawn on each backend. Base color alpha is 0.25 in all of them. */
const ALPHA_MODE_TEST_CASES: AlphaModeTestCase[] = [
  {title: 'OPAQUE', defines: {ALPHA_OPAQUE: true}, alphaCutoff: 0.5, expectedAlpha: 255},
  {
    title: 'OPAQUE with a vertex color alpha of 0.75',
    defines: {ALPHA_OPAQUE: true},
    alphaCutoff: 0.5,
    vertexColorAlpha: 0.75,
    expectedAlpha: 191
  },
  {
    title: 'MASK above the cutoff with a vertex color alpha of 0.75',
    defines: {ALPHA_CUTOFF: true},
    alphaCutoff: 0.1,
    alphaCutoffEnabled: true,
    vertexColorAlpha: 0.75,
    expectedAlpha: 191
  },
  {
    title: 'MASK above the cutoff',
    defines: {ALPHA_CUTOFF: true},
    alphaCutoff: 0.1,
    alphaCutoffEnabled: true,
    expectedAlpha: 255
  },
  {
    title: 'MASK below the cutoff',
    defines: {ALPHA_CUTOFF: true},
    alphaCutoff: 0.5,
    alphaCutoffEnabled: true,
    expectedAlpha: CLEAR_ALPHA
  },
  {
    title: 'ALPHA_CUTOFF without alphaCutoffEnabled, above the cutoff',
    defines: {ALPHA_CUTOFF: true},
    alphaCutoff: 0.1,
    expectedAlpha: 64
  },
  {title: 'neither define', defines: {}, alphaCutoff: 0.5, expectedAlpha: 64}
];

/**
 * Draws a full-target triangle with `pbrMaterial` into an `rgba8unorm` target with blending off.
 * @param device - Device to draw with.
 * @param testCase - Alpha mode defines and cutoff to draw with.
 * @returns The alpha of the first pixel.
 */
async function renderPBRAlpha(device: Device, testCase: AlphaModeTestCase): Promise<number> {
  const vertexColorAlpha = (testCase.vertexColorAlpha ?? 1).toFixed(2);
  using target = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
  });
  using framebuffer = device.createFramebuffer({colorAttachments: [target]});
  using readback = device.createBuffer({
    byteLength: 256,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  using material = createPBRMaterial(device, {
    uniforms: {
      baseColorFactor: [1, 1, 1, BASE_COLOR_ALPHA],
      alphaCutoff: testCase.alphaCutoff,
      alphaCutoffEnabled: Boolean(testCase.alphaCutoffEnabled)
    }
  });
  using model = new Model(device, {
    vertexCount: 3,
    vertexEntryPoint: 'vertexMain',
    fragmentEntryPoint: 'fragmentMain',
    material,
    shaderInputs: new ShaderInputs({pbrMaterial, pbrScene}),
    colorAttachmentFormats: ['rgba8unorm'],
    modules: [pbrMaterial, pbrScene],
    defines: {HAS_NORMALS: true, ...testCase.defines},
    parameters: {depthWriteEnabled: false, blend: false},
    source: `@vertex fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> @builtin(position) vec4f {
      let vertices = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
      return vec4f(vertices[vertexIndex], 0, 1);
    }
    @fragment fn fragmentMain(@builtin(position) position: vec4f) -> @location(0) vec4f {
      pbr_setSurfaceInputs(vec3f(position.xy, 0), vec3f(0, 0, 1), mat3x3f(), position.xy, position.xy);
      let basis = mat3x3f(vec3f(1, 0, 0), vec3f(0, 1, 0), vec3f(0, 0, 1));
      return pbr_filterColorWithView(vec4f(1, 1, 1, ${vertexColorAlpha}), vec3f(0, 0, 1), basis);
    }`,
    vs: `#version 300 es
    void main() {
      vec2 vertices[3] = vec2[3](vec2(-1, -1), vec2(3, -1), vec2(-1, 3));
      vec2 position = vertices[gl_VertexID];
      pbr_setSurfaceInputs(vec3(position, 0), vec3(0, 0, 1), mat3(1), position, position);
      gl_Position = vec4(position, 0, 1);
    }`,
    fs: `#version 300 es
    out vec4 fragmentColor;
    void main() {
      fragmentColor = pbr_filterColorWithView(vec4(1, 1, 1, ${vertexColorAlpha}), vec3(0, 0, 1), mat3(1.0));
    }`
  });
  const pass = device.beginRenderPass({
    framebuffer,
    clearColor: [0, 0, 0, CLEAR_ALPHA / 255],
    parameters: {viewport: [0, 0, 1, 1]}
  });
  try {
    expect(model.draw(pass), device.type).toBe(true);
  } finally {
    pass.end();
  }
  device.submit();
  target.readBuffer({width: 1, height: 1}, readback);
  const pixels = await readback.readAsync();
  return pixels[3];
}

for (const backend of ['webgl', 'webgpu'] as const) {
  it(`pbrMaterial writes the alpha of each glTF alpha mode on ${backend}`, async context => {
    const device = await getTestDevice(backend);
    if (!device) return context.skip(`${backend} unavailable`);

    for (const testCase of ALPHA_MODE_TEST_CASES) {
      const alpha = await renderPBRAlpha(device, testCase);
      expect
        .soft(
          Math.abs(alpha - testCase.expectedAlpha),
          `${backend} ${testCase.title}: alpha ${alpha}, expected ${testCase.expectedAlpha}`
        )
        .toBeLessThanOrEqual(1);
    }
  });
}
