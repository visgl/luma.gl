// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture} from '@luma.gl/core/api';
import {Model} from '@luma.gl/engine/api';
import {debugText} from '@luma.gl/shaders/modules';
import {getTestDevice} from '@luma.gl/core/test-utils';
import {DEBUG_TEXT_FONT} from '../../../src/modules/debug/debug-text/debug-text';

/** One shader call, in WGSL and in GLSL. `PEN` is replaced by `&pen` or `pen`. */
type DebugTextCall = {wgsl: string; glsl: string};

/** A line of text, the calls that print it and the text that it must show. */
type DebugTextCase = {calls: DebugTextCall[]; expected: string; scale?: number};

const WIDTH = 128;
/** Left edge and first top edge. Must be at least the largest scale (the box border). */
const LEFT = 4;
const LINE_SPACING = 10;

function printFloat(bits: number, decimals: number): DebugTextCall {
  const hex = `0x${bits.toString(16).padStart(8, '0')}u`;
  // `zero` is a value that the compiler cannot fold. WGSL rejects a constant NaN or Inf.
  return {
    wgsl: `debugText_float(PEN, bitcast<f32>(${hex} + zero), ${decimals}u);`,
    glsl: `debugText_float(PEN, uintBitsToFloat(${hex} + zero), ${decimals}u);`
  };
}

function printInt(value: number): DebugTextCall {
  const literal = value === -2147483648 ? '(-2147483647 - 1)' : `${value}`;
  return {
    wgsl: `debugText_int(PEN, ${literal} + i32(zero));`,
    glsl: `debugText_int(PEN, ${literal} + int(zero));`
  };
}

function printUint(value: number): DebugTextCall {
  return {
    wgsl: `debugText_uint(PEN, ${value}u + zero);`,
    glsl: `debugText_uint(PEN, ${value}u + zero);`
  };
}

function printText(text: string): DebugTextCall {
  const calls = Array.from(text, character => `debugText_char(PEN, ${character.charCodeAt(0)}u);`);
  return {wgsl: calls.join(' '), glsl: calls.join(' ')};
}

function printVector(values: number[], decimals: number): DebugTextCall {
  const size = values.length;
  const list = values.map(value => value.toFixed(4)).join(', ');
  return {
    wgsl: `debugText_vec${size}(PEN, vec${size}<f32>(${list}) + f32(zero), ${decimals}u);`,
    glsl: `debugText_vec${size}(PEN, vec${size}(${list}) + float(zero), ${decimals}u);`
  };
}

const TEST_CASES: DebugTextCase[] = [
  {calls: [printFloat(0x00000000, 3)], expected: '0.000'},
  {calls: [printFloat(0x80000000, 3)], expected: '0.000'},
  {calls: [printFloat(0x3f800000, 0)], expected: '1'},
  {calls: [printFloat(0xbf800000, 3)], expected: '-1.000'},
  {calls: [printFloat(0x40490fdb, 3)], expected: '3.142'},
  {calls: [printFloat(0xbf000000, 1)], expected: '-0.5'},
  {calls: [printFloat(0x3e000000, 2)], expected: '0.13'},
  {calls: [printFloat(0x40200000, 0)], expected: '3'},
  {calls: [printFloat(0x411fff97, 3)], expected: '10.000'},
  {calls: [printFloat(0x3f000000, 9)], expected: '0.500000'},
  {calls: [printFloat(0x47f12065, 3)], expected: '123456.789'},
  {calls: [printFloat(0xc2f6e979, 3)], expected: '-123.456'},
  {calls: [printFloat(0x4b18967f, 1)], expected: '9999999.0'},
  {calls: [printFloat(0x3a83126f, 3)], expected: '0.001'},
  {calls: [printFloat(0x4b189680, 3)], expected: '1.000E7'},
  {calls: [printFloat(0x4e6e6b28, 3)], expected: '1.000E9'},
  {calls: [printFloat(0x66fef4f9, 3)], expected: '6.020E23'},
  {calls: [printFloat(0x3983126f, 3)], expected: '2.500E-4'},
  {calls: [printFloat(0x377ba882, 3)], expected: '1.500E-5'},
  {calls: [printFloat(0x33d6bf95, 3)], expected: '1.000E-7'},
  {calls: [printFloat(0x33d6bd62, 3)], expected: '1.000E-7'},
  {calls: [printFloat(0xb3d6bf95, 2)], expected: '-1.00E-7'},
  // The smallest normal f32. Its power of ten (1e-38) is subnormal.
  {calls: [printFloat(0x00800000, 3)], expected: '1.175E-38'},
  {calls: [printFloat(0x7f7fffff, 3)], expected: '3.403E38'},
  {calls: [printFloat(0x7fc00000, 3)], expected: 'NAN'},
  {calls: [printFloat(0x7f800000, 3)], expected: 'INF'},
  {calls: [printFloat(0xff800000, 3)], expected: '-INF'},
  {
    calls: [printInt(0), printText(' '), printInt(7), printText(' '), printInt(-7)],
    expected: '0 7 -7'
  },
  {calls: [printInt(2147483647)], expected: '2147483647'},
  {calls: [printInt(-2147483648)], expected: '-2147483648'},
  {calls: [printInt(1000000), printText(' '), printInt(-42)], expected: '1000000 -42'},
  {calls: [printUint(0), printText(' '), printUint(12345)], expected: '0 12345'},
  {calls: [printUint(4294967295)], expected: '4294967295'},
  {calls: [printUint(1000000000)], expected: '1000000000'},
  {calls: [printText('AZ-.& 09az!')], expected: 'AZ-.& 09AZ '},
  {
    calls: [printText('ID '), printUint(42), printText(' '), printFloat(0xbfc00000, 1)],
    expected: 'ID 42 -1.5'
  },
  {calls: [printVector([0.5, -0.25], 2)], expected: '0.50 -0.25'},
  {calls: [printVector([1, -2.5, 0.125], 2)], expected: '1.00 -2.50 0.13'},
  {calls: [printVector([0, 1, 2, 3], 0)], expected: '0 1 2 3'},
  {calls: [printUint(42)], expected: '42', scale: 2},
  {calls: [printInt(-7)], expected: '-7', scale: 3}
];

/** Top edge of each line of text, in pixels from the top of the image. */
const TOPS: number[] = [];
let nextTop = LEFT;
for (const testCase of TEST_CASES) {
  TOPS.push(nextTop);
  nextTop += LINE_SPACING * (testCase.scale ?? 1);
}
const HEIGHT = nextTop;

const COVERAGE_NONE = 0;
const COVERAGE_BACKGROUND = 1;
const COVERAGE_GLYPH = 2;

function getGlyphIndex(character: string): number {
  const code = character.charCodeAt(0);
  if (code >= 48 && code <= 57) return code - 48;
  if (code >= 65 && code <= 90) return 14 + code - 65;
  return {'-': 10, '.': 11, '&': 13}[character] ?? 12;
}

/** CPU reference: the coverage of each pixel (none, background box or glyph). */
function getExpectedCoverage(): Uint8Array {
  const coverage = new Uint8Array(WIDTH * HEIGHT);
  TEST_CASES.forEach((testCase, caseIndex) => {
    const scale = testCase.scale ?? 1;
    const top = TOPS[caseIndex];
    const cellWidth = 6 * scale;
    const right = LEFT + testCase.expected.length * cellWidth;
    for (let y = top - scale; y < top + 7 * scale; y++) {
      for (let x = LEFT - scale; x < right; x++) {
        coverage[y * WIDTH + x] = COVERAGE_BACKGROUND;
      }
    }
    Array.from(testCase.expected).forEach((character, characterIndex) => {
      const glyph = DEBUG_TEXT_FONT[getGlyphIndex(character)];
      for (let row = 0; row < 6; row++) {
        for (let column = 0; column < 5; column++) {
          if ((glyph >>> (row * 5 + column)) & 1) {
            for (let offset = 0; offset < scale * scale; offset++) {
              const x = LEFT + characterIndex * cellWidth + column * scale + (offset % scale);
              const y = top + row * scale + Math.floor(offset / scale);
              coverage[y * WIDTH + x] = COVERAGE_GLYPH;
            }
          }
        }
      }
    });
  });
  return coverage;
}

/** One text line of the coverage map as ASCII art, for readable failures. */
function getLineArt(coverage: Uint8Array, caseIndex: number): string {
  const scale = TEST_CASES[caseIndex].scale ?? 1;
  const top = TOPS[caseIndex];
  const lines: string[] = [];
  for (let y = top - scale; y < top + 7 * scale; y++) {
    let line = '';
    for (let x = 0; x < WIDTH; x++) {
      line += ' .#'[coverage[y * WIDTH + x]];
    }
    lines.push(line.trimEnd());
  }
  return lines.join('\n');
}

function getShaderCases(language: 'wgsl' | 'glsl'): string {
  const pen = language === 'wgsl' ? '&pen' : 'pen';
  return TEST_CASES.map((testCase, caseIndex) => {
    const scale = (testCase.scale ?? 1).toFixed(1);
    const top = TOPS[caseIndex];
    // WGSL fragment y grows down. GLSL gl_FragCoord.y grows up, so the origin is HEIGHT - top.
    const begin =
      language === 'wgsl'
        ? `pen = debugText_begin(position.xy, vec2<f32>(${LEFT}.0, ${top}.0), ${scale});`
        : `pen = debugText_begin(gl_FragCoord.xy, vec2(${LEFT}.0, ${HEIGHT - top}.0), ${scale});`;
    const calls = testCase.calls.map(call => call[language].replaceAll('PEN', pen)).join('\n  ');
    return `  ${begin}\n  ${calls}\n  color = debugText_apply(color, pen);`;
  }).join('\n');
}

const SOURCE = /* wgsl */ `
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4<f32> {
  let positions = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  return vec4<f32>(positions[index], 0.0, 1.0);
}
@fragment fn fragmentMain(@builtin(position) position: vec4<f32>) -> @location(0) vec4<f32> {
  let zero = select(0u, 1u, position.x < 0.0);
  var color = vec4<f32>(0.2, 0.2, 0.2, 0.0);
  var pen: DebugTextPen;
${getShaderCases('wgsl')}
  return color;
}
`;
const VERTEX_SHADER = /* glsl */ `#version 300 es
void main() {
  vec2 positions[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
  gl_Position = vec4(positions[gl_VertexID], 0.0, 1.0);
}
`;
const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  uint zero = gl_FragCoord.x < 0.0 ? 1u : 0u;
  vec4 color = vec4(0.2, 0.2, 0.2, 0.0);
  DebugTextPen pen;
${getShaderCases('glsl')}
  fragColor = color;
}
`;

for (const backend of ['webgpu', 'webgl'] as const) {
  test(`${backend}: debugText prints ints, floats, NaN, Inf, exponents and labels`, async context => {
    const device = await getTestDevice(backend);
    if (!device) {
      context.skip(`${backend} is unavailable`);
      return;
    }
    const texture = device.createTexture({
      width: WIDTH,
      height: HEIGHT,
      format: 'rgba8unorm',
      usage: Texture.RENDER | Texture.COPY_SRC
    });
    const framebuffer = device.createFramebuffer({
      width: WIDTH,
      height: HEIGHT,
      colorAttachments: [texture]
    });
    const pixels = device.createBuffer({
      byteLength: WIDTH * HEIGHT * 4,
      usage: Buffer.COPY_DST | Buffer.MAP_READ
    });
    const model = new Model(device, {
      source: SOURCE,
      vs: VERTEX_SHADER,
      fs: FRAGMENT_SHADER,
      modules: [debugText],
      defines: {SHADER_DEBUG: true},
      vertexCount: 3,
      parameters: {blend: false}
    });
    try {
      const renderPass = device.beginRenderPass({framebuffer, clearColor: [0, 0, 0, 0]});
      try {
        expect(model.draw(renderPass)).toBe(true);
      } finally {
        renderPass.end();
        renderPass.destroy();
      }
      device.submit();
      texture.readBuffer({width: WIDTH, height: HEIGHT}, pixels);
      const data = await pixels.readAsync();

      const coverage = new Uint8Array(WIDTH * HEIGHT);
      for (let y = 0; y < HEIGHT; y++) {
        // WebGL stores the bottom row first. Flip it, so both backends compare top-down.
        const sourceRow = backend === 'webgl' ? HEIGHT - 1 - y : y;
        for (let x = 0; x < WIDTH; x++) {
          const alpha = data[(sourceRow * WIDTH + x) * 4 + 3];
          coverage[y * WIDTH + x] =
            alpha === 255 ? COVERAGE_GLYPH : alpha > 0 ? COVERAGE_BACKGROUND : COVERAGE_NONE;
        }
      }
      const expected = getExpectedCoverage();
      TEST_CASES.forEach((testCase, caseIndex) => {
        expect(getLineArt(coverage, caseIndex), `"${testCase.expected}"`).toBe(
          getLineArt(expected, caseIndex)
        );
      });
      expect(coverage).toEqual(expected);
    } finally {
      model.destroy();
      framebuffer.destroy();
      texture.destroy();
      pixels.destroy();
    }
  });
}
