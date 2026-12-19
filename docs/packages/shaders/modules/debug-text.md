# debugText

`debugText` draws numbers and short labels into the image from a fragment shader. Use it to
read shader values on the screen while you debug, for example an elevation, an instance index
or a normal. The module supports WGSL (WebGPU) and GLSL ES 3.00 (WebGL2). Both backends show
the same digits.

The module has no uniforms and no bindings. All of its code is inside `#ifdef SHADER_DEBUG`.
When the `SHADER_DEBUG` define is not set, the module adds no code to the shader, so it has no
cost. Put your calls inside `#ifdef SHADER_DEBUG` too.

## Usage

```ts
import {debugText} from '@luma.gl/shaders/modules';

const model = new Model(device, {
  source,
  modules: [debugText],
  defines: {SHADER_DEBUG: true} // Remove the define to compile the debug text out.
});
```

WGSL:

```wgsl
@fragment fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4<f32> {
  var color = shade(inputs);
#ifdef SHADER_DEBUG
  // Top-left corner of the text at pixel (10, 10). Each font pixel is 2 x 2 screen pixels.
  var pen = debugText_begin(inputs.position.xy, vec2<f32>(10.0, 10.0), 2.0);
  debugText_char(&pen, 73u); // 'I'
  debugText_char(&pen, 32u); // ' '
  debugText_uint(&pen, inputs.instanceIndex);
  debugText_char(&pen, 32u);
  debugText_float(&pen, inputs.elevation, 2u);
  color = debugText_apply(color, pen);
#endif
  return color;
}
```

GLSL:

```glsl
void main() {
  vec4 color = shade();
#ifdef SHADER_DEBUG
  // gl_FragCoord.y grows up: give the y of the top edge of the text in gl_FragCoord units.
  DebugTextPen pen = debugText_begin(gl_FragCoord.xy, vec2(10.0, viewportHeight - 10.0), 2.0);
  debugText_float(pen, elevation, 2u);
  color = debugText_apply(color, pen);
#endif
  fragColor = color;
}
```

Each fragment shader invocation finds the glyph that covers its own pixel. It does one glyph
lookup per value, and it stops early when the pixel cannot be on the line of text.

## Font

The font has 5 x 6 pixel glyphs in a 6 x 8 pixel cell. It has these characters: `0`-`9`, `A`-`Z`,
`-`, `.`, space and `&`. Lowercase letters show as capitals. Other characters show as a space.
Text grows to the right and down the screen. Each run of glyphs has a dark background box with a
border of one font pixel.

## Number formats

| Value | Output |
| --- | --- |
| `u32`, `i32` | All digits: `4294967295`, `-2147483648` |
| `f32`, 3 decimals | `-123.456`, `0.001`, `10.000` |
| `f32` from 1e7, or smaller than half of the last decimal | Exponent form: `6.020E23`, `1.500E-5` |
| NaN, infinity | `NAN`, `INF`, `-INF` |

Floats round half up: `0.125` with 2 decimals shows `0.13` on both backends. Negative zero shows
as `0`.

## Functions

The functions have the same names in WGSL and GLSL. In WGSL, pass the pen as a pointer
(`&pen`). In GLSL, the pen is an `inout` argument.

### debugText_begin

```wgsl
fn debugText_begin(fragCoord: vec2<f32>, origin: vec2<f32>, scale: f32) -> DebugTextPen
```

Starts a line of text. `fragCoord` is the fragment position (`@builtin(position).xy` or
`gl_FragCoord.xy`). `origin` is the top-left corner of the text, in the same units. `scale` is the
size of one font pixel in screen pixels (an integer, minimum 1).

In GLSL, `gl_FragCoord.y` grows up. Give the y of the top edge of the text in `gl_FragCoord`
units. The text still grows down the screen.

### debugText_beginLocal

```wgsl
fn debugText_beginLocal(localPixel: vec2<f32>, scale: f32) -> DebugTextPen
```

Starts a line of text in a local frame, for example the pixel position inside a quad or a
circle. `localPixel` is the pixel position relative to the top-left corner of the text, with y
down.

### debugText_uint

```wgsl
fn debugText_uint(pen: ptr<function, DebugTextPen>, value: u32)
```

Prints an unsigned integer.

### debugText_int

```wgsl
fn debugText_int(pen: ptr<function, DebugTextPen>, value: i32)
```

Prints a signed integer.

### debugText_float

```wgsl
fn debugText_float(pen: ptr<function, DebugTextPen>, value: f32, decimals: u32)
```

Prints a float with `decimals` digits after the point (0 to 6).

### debugText_vec2, debugText_vec3, debugText_vec4

```wgsl
fn debugText_vec3(pen: ptr<function, DebugTextPen>, value: vec3<f32>, decimals: u32)
```

Prints the components of a vector, with a space between them.

### debugText_char

```wgsl
fn debugText_char(pen: ptr<function, DebugTextPen>, ascii: u32)
```

Prints one ASCII character.

### debugText_apply

```wgsl
fn debugText_apply(color: vec4<f32>, pen: DebugTextPen) -> vec4<f32>
```

Returns the color with the text on it: opaque white glyphs on a dark box. Pixels that are not
on the text keep `color`.

### debugText_isForeground

```wgsl
fn debugText_isForeground(pen: DebugTextPen) -> bool
```

Returns `true` when the pixel is on a glyph. Use it to write your own text colors.

### debugText_lineHeight

```wgsl
fn debugText_lineHeight(scale: f32) -> f32
```

Returns the line height in pixels (8 font pixels). To start the next line, add it to the y of
`origin` in WGSL, or subtract it in GLSL (`gl_FragCoord.y` increases upward).

## Remarks

- Debug text is for development. It is not a text renderer. For text in an application, use the
  text models in `@luma.gl/engine/text`.
- The GLSL version sets `precision highp int` because the digit math needs 32-bit integers.
- Float formatting uses `f32` math. Values from 1e7 use the exponent form, because `f32` holds
  integers exactly only up to 2^24.

## Attribution

The 5 x 6 glyph bitmaps come from [NVIDIA MathLib](https://github.com/NVIDIA-RTX/MathLib)
(MIT, Copyright (c) 2021, NVIDIA CORPORATION). The source file keeps the MIT notice. See the
`@luma.gl/shaders` third-party notices.
