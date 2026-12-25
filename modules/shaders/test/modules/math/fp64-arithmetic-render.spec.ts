// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Model} from '@luma.gl/engine/api';
import {fp64arithmetic, fp64ify} from '@luma.gl/shaders';

const CASE_COUNT = 64;

/** The shader stage that does the arithmetic. */
type Stage = 'vertex' | 'fragment';

/** A pair of double-single operands. */
type Operands = {a: [number, number]; b: [number, number]};

/** Returns a shader that evaluates `expression` for the operands `a` and `b` in one stage. */
function getSource(stage: Stage, expression: string): string {
  return /* wgsl */ `\
struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) @interpolate(flat) value: vec4f
};

fn evaluate(a: vec2f, b: vec2f) -> vec4f {
  ${expression}
}

@vertex fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @location(0) a: vec2f,
  @location(1) b: vec2f
) -> VertexOutput {
  let x = (f32(vertexIndex) + 0.5) / ${CASE_COUNT}.0 * 2.0 - 1.0;
  let value = ${stage === 'vertex' ? 'evaluate(a, b)' : 'vec4f(a, b)'};
  return VertexOutput(vec4f(x, 0.0, 0.0, 1.0), value);
}

@fragment fn fragmentMain(inputs: VertexOutput) -> @location(0) vec4f {
  return ${stage === 'vertex' ? 'inputs.value' : 'evaluate(inputs.value.xy, inputs.value.zw)'};
}
`;
}

// Automatic selection covers the integer barrier on Apple GPUs. The forced case covers it elsewhere.
const ARITHMETIC: {label: string; defines: Record<string, boolean>}[] = [
  {label: 'automatic arithmetic', defines: {}},
  {
    label: 'classic arithmetic with the integer barrier',
    defines: {LUMA_FP64_INTEGER_ARITHMETIC: false, LUMA_FP64_CODE_ELIMINATION_WORKAROUND: true}
  }
];
const CASES = ARITHMETIC.flatMap(arithmetic => [
  {...arithmetic, stage: 'vertex' as Stage},
  {...arithmetic, stage: 'fragment' as Stage}
]);

test.for(CASES)('fp64 WGSL#$stage shader keeps double-single precision with $label', async ({
  stage,
  defines
}, context) => {
  const device = await getWebGPUTestDevice();
  if (!device) return context.skip('WebGPU unavailable');

  const operands = Array.from({length: CASE_COUNT}, (_, index) => ({
    a: toFP64(-122.4 - index * 0.123456789),
    b: toFP64(1 + (index + 1) * 1.23456789e-7)
  }));
  // The difference cancels the leading digits, so a lost rounding error is visible in the result.
  const source = getSource(
    stage,
    'let product = mul_fp64(a, b); return vec4f(sub_fp64(product, a), product);'
  );
  const results = await draw(device, source, defines, operands);

  operands.forEach((pair, index) => {
    const a = fromFP64(pair.a);
    const product = a * fromFP64(pair.b);
    const [differenceHigh, differenceLow, productHigh, productLow] = results.subarray(index * 4);
    // Float32 arithmetic has a relative error near 2^-24 for the product, and loses the difference.
    expect(Math.abs(productHigh + productLow - product) / Math.abs(product)).toBeLessThan(2 ** -44);
    expect(Math.abs(differenceHigh + differenceLow - (product - a))).toBeLessThan(
      Math.abs(a) * 2 ** -44
    );
  });
});

test.for(
  CASES
)('fp64 WGSL#$stage shader multiplies and divides large operands with $label', async ({
  stage,
  defines
}, context) => {
  const device = await getWebGPUTestDevice();
  if (!device) return context.skip('WebGPU unavailable');
  // Without the barrier, `split` multiplies by 4097 and overflows above about 2^116.
  if (!defines.LUMA_FP64_CODE_ELIMINATION_WORKAROUND && device.info.gpu !== 'apple') {
    return context.skip('Automatic arithmetic uses the barrier only on Apple GPUs');
  }

  // `a` goes from 2^64 to almost 2^128, the end of the f32 range. The results stay in the range.
  const operands = Array.from({length: CASE_COUNT}, (_, index) => ({
    a: toFP64((index % 2 ? -1 : 1) * (1 + (index + 1) / 65.4321) * 2 ** (64 + index)),
    b: toFP64((1 + (index + 1) / 76.54321) * 2 ** 60)
  }));
  const source = getSource(
    stage,
    'return vec4f(mul_fp64(a, vec2f(b.x * 0x1p-120f, b.y * 0x1p-120f)), div_fp64(a, b));'
  );
  const results = await draw(device, source, defines, operands);

  operands.forEach((pair, index) => {
    const a = fromFP64(pair.a);
    const b = fromFP64(pair.b);
    const [productHigh, productLow, quotientHigh, quotientLow] = results.subarray(index * 4);
    const product = a * b * 2 ** -120;
    const label = `a = ${a}`;
    expect(Math.abs((productHigh + productLow) / product - 1), label).toBeLessThan(2 ** -44);
    expect(Math.abs((quotientHigh + quotientLow) / (a / b) - 1), label).toBeLessThan(2 ** -42);
  });
});

/** Draws one point for each pair of operands and returns the four floats that each point writes. */
async function draw(
  device: Device,
  source: string,
  defines: Record<string, boolean>,
  operands: Operands[]
): Promise<Float32Array> {
  using aBuffer = device.createBuffer({
    data: new Float32Array(operands.flatMap(({a}) => a)),
    usage: Buffer.VERTEX
  });
  using bBuffer = device.createBuffer({
    data: new Float32Array(operands.flatMap(({b}) => b)),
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
    source,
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
  return new Float32Array(bytes.slice().buffer);
}

function toFP64(value: number): [number, number] {
  const [high, low] = fp64ify(value);
  return [high, low];
}

function fromFP64([high, low]: [number, number]): number {
  return high + low;
}
