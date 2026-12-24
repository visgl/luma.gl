// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Model} from '@luma.gl/engine/api';
import {fp64arithmetic, fp64ify} from '@luma.gl/shaders';

const CASE_COUNT = 64;

const SOURCE = /* wgsl */ `\
struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) result: vec4f
};

@vertex fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @location(0) a: vec2f,
  @location(1) b: vec2f
) -> VertexOutput {
  let x = (f32(vertexIndex) + 0.5) / ${CASE_COUNT}.0 * 2.0 - 1.0;
  // The sum cancels the leading digits, so a lost rounding error is visible in the result.
  let product = mul_fp64(a, b);
  return VertexOutput(vec4f(x, 0.0, 0.0, 1.0), vec4f(sub_fp64(product, a), product));
}

@fragment fn fragmentMain(inputs: VertexOutput) -> @location(0) vec4f {
  return inputs.result;
}
`;

// Automatic selection covers the integer barrier on Apple GPUs. The forced case covers it elsewhere.
test.for([
  {label: 'automatic arithmetic', defines: {}},
  {
    label: 'classic arithmetic with the integer barrier',
    defines: {LUMA_FP64_INTEGER_ARITHMETIC: false, LUMA_FP64_CODE_ELIMINATION_WORKAROUND: true}
  }
])('fp64 WGSL#vertex shader keeps double-single precision with $label', async ({
  defines
}, context) => {
  const device = await getWebGPUTestDevice();
  if (!device) return context.skip('WebGPU unavailable');

  const cases = Array.from({length: CASE_COUNT}, (_, index) => {
    const a = fromFP64(fp64ify(-122.4 - index * 0.123456789));
    const b = fromFP64(fp64ify(1 + (index + 1) * 1.23456789e-7));
    return {a, b};
  });
  using aBuffer = device.createBuffer({
    data: new Float32Array(cases.flatMap(({a}) => fp64ify(a))),
    usage: Buffer.VERTEX
  });
  using bBuffer = device.createBuffer({
    data: new Float32Array(cases.flatMap(({b}) => fp64ify(b))),
    usage: Buffer.VERTEX
  });
  using target = device.createTexture({
    width: CASE_COUNT,
    height: 1,
    format: 'rgba32float',
    usage: Texture.RENDER_ATTACHMENT | Texture.COPY_SRC
  });
  using framebuffer = device.createFramebuffer({colorAttachments: [target]});
  using readback = device.createBuffer({
    byteLength: CASE_COUNT * 16,
    usage: Buffer.COPY_DST | Buffer.MAP_READ
  });
  using model = new Model(device, {
    source: SOURCE,
    modules: [fp64arithmetic],
    defines,
    topology: 'point-list',
    vertexCount: CASE_COUNT,
    vertexEntryPoint: 'vertexMain',
    fragmentEntryPoint: 'fragmentMain',
    colorAttachmentFormats: ['rgba32float'],
    parameters: {depthWriteEnabled: false},
    attributes: {a: aBuffer, b: bBuffer},
    bufferLayout: [
      {name: 'a', format: 'float32x2'},
      {name: 'b', format: 'float32x2'}
    ]
  });

  const pass = device.beginRenderPass({
    framebuffer,
    clearColor: [0, 0, 0, 0],
    parameters: {viewport: [0, 0, CASE_COUNT, 1]}
  });
  try {
    expect(model.draw(pass)).toBe(true);
  } finally {
    pass.end();
  }
  device.submit();
  target.readBuffer({width: CASE_COUNT, height: 1}, readback);
  const bytes = await readback.readAsync();
  const results = new Float32Array(bytes.slice().buffer);

  cases.forEach(({a, b}, index) => {
    const [differenceHigh, differenceLow, productHigh, productLow] = results.subarray(index * 4);
    const product = a * b;
    // Float32 arithmetic has a relative error near 2^-24 for the product, and loses the difference.
    expect(Math.abs(productHigh + productLow - product) / Math.abs(product)).toBeLessThan(2 ** -44);
    expect(Math.abs(differenceHigh + differenceLow - (product - a))).toBeLessThan(
      Math.abs(a) * 2 ** -44
    );
  });
});

function fromFP64([high, low]: ArrayLike<number> & Iterable<number>): number {
  return high + low;
}
