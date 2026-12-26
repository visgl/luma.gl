// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// SPDX-FileCopyrightText: Copyright (c) 2021, NVIDIA CORPORATION
// Adapted from NVIDIA MathLib `ml.hlsli`, namespace `Text`. See THIRD-PARTY-NOTICES.md.
//
// The 5x6 glyph bitmaps and the pen state with a foreground and a background come from
// NVIDIA MathLib (https://github.com/NVIDIA-RTX/MathLib, commit f8a21ea270). MathLib license:
//
//   Copyright (c) 2021, NVIDIA CORPORATION. All rights reserved.
//
//   Permission is hereby granted, free of charge, to any person obtaining a
//   copy of this software and associated documentation files (the "Software"),
//   to deal in the Software without restriction, including without limitation
//   the rights to use, copy, modify, merge, publish, distribute, sublicense,
//   and/or sell copies of the Software, and to permit persons to whom the
//   Software is furnished to do so, subject to the following conditions:
//
//   The above copyright notice and this permission notice shall be included in
//   all copies or substantial portions of the Software.
//
//   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
//   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
//   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.  IN NO EVENT SHALL
//   THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
//   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
//   FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
//   DEALINGS IN THE SOFTWARE.
//
// Changes from MathLib: left-to-right layout, one glyph lookup per pixel (MathLib loops over
// all digits), early exit, zero / NaN / Inf / exponent formats, WGSL and GLSL ES 3.00 versions.

import type {ShaderModule} from '../../../api/shader-module/shader-module';

/**
 * 5x6 glyph bitmaps from NVIDIA MathLib. Bit `row * 5 + column` is set when the pixel is on.
 * Row 0 is the top row. Glyph order: `0`-`9`, `-`, `.`, space, `&`, `A`-`Z`.
 * @internal Exported for tests.
 */
export const DEBUG_TEXT_FONT = [
  0x1d18c62e, 0x21084310, 0x3e10fe0f, 0x1f087a0f, 0x21087e31, 0x1f087c2f, 0x1f18fc3e, 0x2108420e,
  0x1d18fe2e, 0x1f087e2e, 0x00007c00, 0x08000000, 0x00000000, 0x2c951144, 0x231fc65c, 0x1f18be2f,
  0x3c10843e, 0x1f18c62f, 0x3e10bc3f, 0x0210bc3f, 0x3d1c843e, 0x2318fe31, 0x1c42108e, 0x1d184210,
  0x23149d31, 0x3e108421, 0x2318d771, 0x231cd671, 0x1d18c62e, 0x0217c62f, 0x2c9ac62e, 0x2297c62f,
  0x1f08383e, 0x0842109f, 0x1d18c631, 0x08a8c631, 0x15fad631, 0x23151151, 0x08422951, 0x3e11111f
];
/** Font bitmaps as a WGSL / GLSL `u32` list. */
const FONT_LIST = DEBUG_TEXT_FONT.map(value => `0x${value.toString(16).padStart(8, '0')}u`).join(
  ', '
);
/** 10^0 to 10^9 as a WGSL / GLSL `u32` list. */
const POWERS_OF_TEN = Array.from({length: 10}, (_, index) => `${10 ** index}u`).join(', ');

/**
 * WGSL. Text grows to +x and down the screen (fragment coordinates, origin top-left).
 * Everything is inside `#ifdef SHADER_DEBUG`: without the define the module adds no code.
 */
const source = /* wgsl */ `\
#ifdef SHADER_DEBUG
const DEBUG_TEXT_GLYPH_MINUS: u32 = 10u;
const DEBUG_TEXT_GLYPH_DOT: u32 = 11u;
const DEBUG_TEXT_GLYPH_SPACE: u32 = 12u;
const DEBUG_TEXT_GLYPH_AMPERSAND: u32 = 13u;
const DEBUG_TEXT_GLYPH_A: u32 = 14u;

const debugText_font = array<u32, 40>(${FONT_LIST});
const debugText_powersOfTen = array<u32, 10>(${POWERS_OF_TEN});

/** position: pixel relative to the pen (y down). coverage: 0 none, 1 background, 2 glyph. */
struct DebugTextPen {
  position: vec2i,
  scale: i32,
  coverage: u32,
};

fn debugText_beginLocal(localPixel: vec2f, scale: f32) -> DebugTextPen {
  return DebugTextPen(vec2i(floor(localPixel)), max(i32(scale), 1), 0u);
}

/** origin: top-left corner of the text, in fragment coordinates. */
fn debugText_begin(fragCoord: vec2f, origin: vec2f, scale: f32) -> DebugTextPen {
  return debugText_beginLocal(fragCoord - origin, scale);
}

fn debugText_lineHeight(scale: f32) -> f32 {
  return 8.0 * max(floor(scale), 1.0);
}

fn debugText_isForeground(pen: DebugTextPen) -> bool {
  return pen.coverage == 2u;
}

/** Opaque white glyphs on a dark box. */
fn debugText_apply(color: vec4f, pen: DebugTextPen) -> vec4f {
  if (pen.coverage == 2u) {
    return vec4f(1.0);
  }
  if (pen.coverage == 1u) {
    return vec4f(mix(color.rgb, vec3f(0.0), 0.8), max(color.a, 0.85));
  }
  return color;
}

/** Marks the background box of a run of glyphs. Returns the cell under the pixel or -1. */
fn debugText_cell(pen: ptr<function, DebugTextPen>, glyphCount: u32) -> i32 {
  let scale = (*pen).scale;
  let position = (*pen).position;
  let width = i32(glyphCount) * 6 * scale;
  if (position.x >= -scale && position.x < width && position.y >= -scale && position.y < 7 * scale) {
    (*pen).coverage = max((*pen).coverage, 1u);
  }
  if (position.x >= 0 && position.x < width && position.y >= 0 && position.y < 6 * scale) {
    return position.x / (6 * scale);
  }
  return -1;
}

fn debugText_drawCell(pen: ptr<function, DebugTextPen>, glyph: u32, cell: i32) {
  let scale = (*pen).scale;
  let local = vec2i((*pen).position.x - cell * 6 * scale, (*pen).position.y) / scale;
  if (local.x < 5 && ((debugText_font[glyph] >> u32(local.y * 5 + local.x)) & 1u) != 0u) {
    (*pen).coverage = 2u;
  }
}

fn debugText_advance(pen: ptr<function, DebugTextPen>, glyphCount: u32) {
  (*pen).position.x -= i32(glyphCount) * 6 * (*pen).scale;
}

/** True when no later glyph on this line can cover the pixel: skip the formatting work. */
fn debugText_isPast(pen: ptr<function, DebugTextPen>) -> bool {
  let scale = (*pen).scale;
  return (*pen).position.x < -scale || (*pen).position.y < -scale || (*pen).position.y >= 7 * scale;
}

fn debugText_digitCount(value: u32) -> u32 {
  var count = 1u;
  for (var index = 1u; index < 10u; index++) {
    if (value >= debugText_powersOfTen[index]) {
      count = index + 1u;
    }
  }
  return count;
}

/** Decimal digit at index (0 = leftmost) of a value printed with digitCount digits. */
fn debugText_digitAt(value: u32, digitCount: u32, index: u32) -> u32 {
  return (value / debugText_powersOfTen[digitCount - 1u - index]) % 10u;
}

fn debugText_glyph(pen: ptr<function, DebugTextPen>, glyph: u32) {
  let cell = debugText_cell(pen, 1u);
  if (cell >= 0) {
    debugText_drawCell(pen, glyph, cell);
  }
  debugText_advance(pen, 1u);
}

/** ASCII: digits, A-Z, a-z (shown as capitals), '-', '.', ' ', '&'. */
fn debugText_char(pen: ptr<function, DebugTextPen>, ascii: u32) {
  var glyph = DEBUG_TEXT_GLYPH_SPACE;
  if (ascii >= 48u && ascii <= 57u) { glyph = ascii - 48u; }
  else if (ascii >= 65u && ascii <= 90u) { glyph = DEBUG_TEXT_GLYPH_A + ascii - 65u; }
  else if (ascii >= 97u && ascii <= 122u) { glyph = DEBUG_TEXT_GLYPH_A + ascii - 97u; }
  else if (ascii == 45u) { glyph = DEBUG_TEXT_GLYPH_MINUS; }
  else if (ascii == 46u) { glyph = DEBUG_TEXT_GLYPH_DOT; }
  else if (ascii == 38u) { glyph = DEBUG_TEXT_GLYPH_AMPERSAND; }
  debugText_glyph(pen, glyph);
}

fn debugText_uint(pen: ptr<function, DebugTextPen>, value: u32) {
  if (debugText_isPast(pen)) { return; }
  let count = debugText_digitCount(value);
  let cell = debugText_cell(pen, count);
  if (cell >= 0) {
    debugText_drawCell(pen, debugText_digitAt(value, count, u32(cell)), cell);
  }
  debugText_advance(pen, count);
}

fn debugText_int(pen: ptr<function, DebugTextPen>, value: i32) {
  if (debugText_isPast(pen)) { return; }
  let negative = select(0u, 1u, value < 0);
  let magnitude = select(u32(value), 0u - u32(value), value < 0);
  let digits = debugText_digitCount(magnitude);
  let count = digits + negative;
  let cell = debugText_cell(pen, count);
  if (cell >= 0) {
    var glyph = DEBUG_TEXT_GLYPH_MINUS;
    if (u32(cell) >= negative) {
      glyph = debugText_digitAt(magnitude, digits, u32(cell) - negative);
    }
    debugText_drawCell(pen, glyph, cell);
  }
  debugText_advance(pen, count);
}

/** Fixed point with decimals (0-6) digits; exponent form for very large or very small values. */
fn debugText_float(pen: ptr<function, DebugTextPen>, value: f32, decimals: u32) {
  if (debugText_isPast(pen)) { return; }
  let bits = bitcast<u32>(value);
  if ((bits & 0x7f800000u) == 0x7f800000u) {
    if ((bits & 0x007fffffu) != 0u) {
      debugText_char(pen, 78u); debugText_char(pen, 65u); debugText_char(pen, 78u);
    } else {
      if ((bits >> 31u) != 0u) { debugText_glyph(pen, DEBUG_TEXT_GLYPH_MINUS); }
      debugText_char(pen, 73u); debugText_char(pen, 78u); debugText_char(pen, 70u);
    }
    return;
  }
  let fractionDigits = min(decimals, 6u);
  let fractionScale = debugText_powersOfTen[fractionDigits];
  let magnitude = abs(value);
  let negative = select(0u, 1u, value < 0.0);
  var mantissa = magnitude;
  var exponent = 0;
  // f32 integers are exact up to 2^24: use the exponent form above 1e7 and below the last decimal.
  let useExponent = magnitude >= 1.0e7 || (magnitude > 0.0 && magnitude * f32(fractionScale) < 0.5);
  if (useExponent) {
    exponent = i32(floor(log2(magnitude) * 0.30103));
    // Divide in two steps outside 1e-30..1e30. pow(10.0, -38.0) is subnormal, and a GPU can
    // flush it to 0. pow() is also less accurate near the ends of the f32 range.
    var scaled = magnitude;
    var scaledExponent = exponent;
    if (exponent < -30) { scaled = magnitude * 1.0e30; scaledExponent = exponent + 30; }
    if (exponent > 30) { scaled = magnitude * 1.0e-30; scaledExponent = exponent - 30; }
    mantissa = scaled / pow(10.0, f32(scaledExponent));
    if (mantissa >= 10.0) { mantissa = mantissa / 10.0; exponent = exponent + 1; }
    if (mantissa < 1.0) { mantissa = mantissa * 10.0; exponent = exponent - 1; }
  }
  // Split before scaling, so the fraction keeps its precision (fract() is exact in f32).
  var integerPart = u32(floor(mantissa));
  var fractionPart = u32(floor(fract(mantissa) * f32(fractionScale) + 0.5));
  if (fractionPart >= fractionScale) { fractionPart = 0u; integerPart = integerPart + 1u; }
  if (useExponent && integerPart >= 10u) { integerPart = 1u; exponent = exponent + 1; }
  let integerDigits = debugText_digitCount(integerPart);
  let dotCount = select(0u, 1u, fractionDigits > 0u);
  let count = negative + integerDigits + dotCount + fractionDigits;
  let cell = debugText_cell(pen, count);
  if (cell >= 0) {
    var index = u32(cell);
    var glyph = DEBUG_TEXT_GLYPH_MINUS;
    if (index >= negative) {
      index = index - negative;
      if (index < integerDigits) {
        glyph = debugText_digitAt(integerPart, integerDigits, index);
      } else if (index == integerDigits) {
        glyph = DEBUG_TEXT_GLYPH_DOT;
      } else {
        glyph = debugText_digitAt(fractionPart, fractionDigits, index - integerDigits - 1u);
      }
    }
    debugText_drawCell(pen, glyph, cell);
  }
  debugText_advance(pen, count);
  if (useExponent) {
    debugText_char(pen, 69u);
    debugText_int(pen, exponent);
  }
}

fn debugText_vec2(pen: ptr<function, DebugTextPen>, value: vec2f, decimals: u32) {
  debugText_float(pen, value.x, decimals); debugText_glyph(pen, DEBUG_TEXT_GLYPH_SPACE);
  debugText_float(pen, value.y, decimals);
}

fn debugText_vec3(pen: ptr<function, DebugTextPen>, value: vec3f, decimals: u32) {
  debugText_vec2(pen, value.xy, decimals); debugText_glyph(pen, DEBUG_TEXT_GLYPH_SPACE);
  debugText_float(pen, value.z, decimals);
}

fn debugText_vec4(pen: ptr<function, DebugTextPen>, value: vec4f, decimals: u32) {
  debugText_vec3(pen, value.xyz, decimals); debugText_glyph(pen, DEBUG_TEXT_GLYPH_SPACE);
  debugText_float(pen, value.w, decimals);
}
#endif
`;

/**
 * GLSL ES 3.00. gl_FragCoord has its origin at the bottom-left, so `debugText_begin`
 * flips y: text still grows to +x and down the screen.
 */
const fs = /* glsl */ `\
#ifdef SHADER_DEBUG
// The digit math needs 32-bit integers. The default int precision of a fragment shader is mediump.
precision highp int;

const uint DEBUG_TEXT_GLYPH_MINUS = 10u;
const uint DEBUG_TEXT_GLYPH_DOT = 11u;
const uint DEBUG_TEXT_GLYPH_SPACE = 12u;
const uint DEBUG_TEXT_GLYPH_AMPERSAND = 13u;
const uint DEBUG_TEXT_GLYPH_A = 14u;

const uint debugText_font[40] = uint[40](${FONT_LIST});
const uint debugText_powersOfTen[10] = uint[10](${POWERS_OF_TEN});

struct DebugTextPen {
  ivec2 position;
  int scale;
  uint coverage;
};

DebugTextPen debugText_beginLocal(vec2 localPixel, float scale) {
  return DebugTextPen(ivec2(floor(localPixel)), max(int(scale), 1), 0u);
}

/** origin: top-left corner of the text, in gl_FragCoord units. */
DebugTextPen debugText_begin(vec2 fragCoord, vec2 origin, float scale) {
  return debugText_beginLocal(vec2(fragCoord.x - origin.x, origin.y - fragCoord.y), scale);
}

float debugText_lineHeight(float scale) {
  return 8.0 * max(floor(scale), 1.0);
}

bool debugText_isForeground(DebugTextPen pen) {
  return pen.coverage == 2u;
}

vec4 debugText_apply(vec4 color, DebugTextPen pen) {
  if (pen.coverage == 2u) {
    return vec4(1.0);
  }
  if (pen.coverage == 1u) {
    return vec4(mix(color.rgb, vec3(0.0), 0.8), max(color.a, 0.85));
  }
  return color;
}

int debugText_cell(inout DebugTextPen pen, uint glyphCount) {
  int scale = pen.scale;
  ivec2 position = pen.position;
  int width = int(glyphCount) * 6 * scale;
  if (position.x >= -scale && position.x < width && position.y >= -scale && position.y < 7 * scale) {
    pen.coverage = max(pen.coverage, 1u);
  }
  if (position.x >= 0 && position.x < width && position.y >= 0 && position.y < 6 * scale) {
    return position.x / (6 * scale);
  }
  return -1;
}

void debugText_drawCell(inout DebugTextPen pen, uint glyph, int cell) {
  int scale = pen.scale;
  ivec2 local = ivec2(pen.position.x - cell * 6 * scale, pen.position.y) / scale;
  if (local.x < 5 && ((debugText_font[glyph] >> uint(local.y * 5 + local.x)) & 1u) != 0u) {
    pen.coverage = 2u;
  }
}

void debugText_advance(inout DebugTextPen pen, uint glyphCount) {
  pen.position.x -= int(glyphCount) * 6 * pen.scale;
}

bool debugText_isPast(DebugTextPen pen) {
  return pen.position.x < -pen.scale || pen.position.y < -pen.scale || pen.position.y >= 7 * pen.scale;
}

uint debugText_digitCount(uint value) {
  uint count = 1u;
  for (uint index = 1u; index < 10u; index++) {
    if (value >= debugText_powersOfTen[index]) {
      count = index + 1u;
    }
  }
  return count;
}

uint debugText_digitAt(uint value, uint digitCount, uint index) {
  return (value / debugText_powersOfTen[digitCount - 1u - index]) % 10u;
}

void debugText_glyph(inout DebugTextPen pen, uint glyph) {
  int cell = debugText_cell(pen, 1u);
  if (cell >= 0) {
    debugText_drawCell(pen, glyph, cell);
  }
  debugText_advance(pen, 1u);
}

void debugText_char(inout DebugTextPen pen, uint ascii) {
  uint glyph = DEBUG_TEXT_GLYPH_SPACE;
  if (ascii >= 48u && ascii <= 57u) { glyph = ascii - 48u; }
  else if (ascii >= 65u && ascii <= 90u) { glyph = DEBUG_TEXT_GLYPH_A + ascii - 65u; }
  else if (ascii >= 97u && ascii <= 122u) { glyph = DEBUG_TEXT_GLYPH_A + ascii - 97u; }
  else if (ascii == 45u) { glyph = DEBUG_TEXT_GLYPH_MINUS; }
  else if (ascii == 46u) { glyph = DEBUG_TEXT_GLYPH_DOT; }
  else if (ascii == 38u) { glyph = DEBUG_TEXT_GLYPH_AMPERSAND; }
  debugText_glyph(pen, glyph);
}

void debugText_uint(inout DebugTextPen pen, uint value) {
  if (debugText_isPast(pen)) { return; }
  uint count = debugText_digitCount(value);
  int cell = debugText_cell(pen, count);
  if (cell >= 0) {
    debugText_drawCell(pen, debugText_digitAt(value, count, uint(cell)), cell);
  }
  debugText_advance(pen, count);
}

void debugText_int(inout DebugTextPen pen, int value) {
  if (debugText_isPast(pen)) { return; }
  uint negative = value < 0 ? 1u : 0u;
  uint magnitude = value < 0 ? 0u - uint(value) : uint(value);
  uint digits = debugText_digitCount(magnitude);
  uint count = digits + negative;
  int cell = debugText_cell(pen, count);
  if (cell >= 0) {
    uint glyph = DEBUG_TEXT_GLYPH_MINUS;
    if (uint(cell) >= negative) {
      glyph = debugText_digitAt(magnitude, digits, uint(cell) - negative);
    }
    debugText_drawCell(pen, glyph, cell);
  }
  debugText_advance(pen, count);
}

void debugText_float(inout DebugTextPen pen, float value, uint decimals) {
  if (debugText_isPast(pen)) { return; }
  uint bits = floatBitsToUint(value);
  if ((bits & 0x7f800000u) == 0x7f800000u) {
    if ((bits & 0x007fffffu) != 0u) {
      debugText_char(pen, 78u); debugText_char(pen, 65u); debugText_char(pen, 78u);
    } else {
      if ((bits >> 31u) != 0u) { debugText_glyph(pen, DEBUG_TEXT_GLYPH_MINUS); }
      debugText_char(pen, 73u); debugText_char(pen, 78u); debugText_char(pen, 70u);
    }
    return;
  }
  uint fractionDigits = min(decimals, 6u);
  uint fractionScale = debugText_powersOfTen[fractionDigits];
  float magnitude = abs(value);
  uint negative = value < 0.0 ? 1u : 0u;
  float mantissa = magnitude;
  int exponent = 0;
  bool useExponent = magnitude >= 1.0e7 || (magnitude > 0.0 && magnitude * float(fractionScale) < 0.5);
  if (useExponent) {
    exponent = int(floor(log2(magnitude) * 0.30103));
    float scaled = magnitude;
    int scaledExponent = exponent;
    if (exponent < -30) { scaled = magnitude * 1.0e30; scaledExponent = exponent + 30; }
    if (exponent > 30) { scaled = magnitude * 1.0e-30; scaledExponent = exponent - 30; }
    mantissa = scaled / pow(10.0, float(scaledExponent));
    if (mantissa >= 10.0) { mantissa /= 10.0; exponent += 1; }
    if (mantissa < 1.0) { mantissa *= 10.0; exponent -= 1; }
  }
  uint integerPart = uint(floor(mantissa));
  uint fractionPart = uint(floor(fract(mantissa) * float(fractionScale) + 0.5));
  if (fractionPart >= fractionScale) { fractionPart = 0u; integerPart += 1u; }
  if (useExponent && integerPart >= 10u) { integerPart = 1u; exponent += 1; }
  uint integerDigits = debugText_digitCount(integerPart);
  uint dotCount = fractionDigits > 0u ? 1u : 0u;
  uint count = negative + integerDigits + dotCount + fractionDigits;
  int cell = debugText_cell(pen, count);
  if (cell >= 0) {
    uint index = uint(cell);
    uint glyph = DEBUG_TEXT_GLYPH_MINUS;
    if (index >= negative) {
      index -= negative;
      if (index < integerDigits) {
        glyph = debugText_digitAt(integerPart, integerDigits, index);
      } else if (index == integerDigits) {
        glyph = DEBUG_TEXT_GLYPH_DOT;
      } else {
        glyph = debugText_digitAt(fractionPart, fractionDigits, index - integerDigits - 1u);
      }
    }
    debugText_drawCell(pen, glyph, cell);
  }
  debugText_advance(pen, count);
  if (useExponent) {
    debugText_char(pen, 69u);
    debugText_int(pen, exponent);
  }
}

void debugText_vec2(inout DebugTextPen pen, vec2 value, uint decimals) {
  debugText_float(pen, value.x, decimals); debugText_glyph(pen, DEBUG_TEXT_GLYPH_SPACE);
  debugText_float(pen, value.y, decimals);
}

void debugText_vec3(inout DebugTextPen pen, vec3 value, uint decimals) {
  debugText_vec2(pen, value.xy, decimals); debugText_glyph(pen, DEBUG_TEXT_GLYPH_SPACE);
  debugText_float(pen, value.z, decimals);
}

void debugText_vec4(inout DebugTextPen pen, vec4 value, uint decimals) {
  debugText_vec3(pen, value.xyz, decimals); debugText_glyph(pen, DEBUG_TEXT_GLYPH_SPACE);
  debugText_float(pen, value.w, decimals);
}
#endif
`;

/**
 * Draws numbers and short labels into the image from any fragment shader (WGSL and GLSL ES 3.00).
 * Compiled out unless the `SHADER_DEBUG` define is set. Wrap call sites in `#ifdef SHADER_DEBUG`.
 */
export const debugText = {
  name: 'debugText',
  source,
  fs
} as const satisfies ShaderModule<{}, {}>;
