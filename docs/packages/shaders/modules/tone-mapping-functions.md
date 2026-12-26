# toneMappingFunctions

The `toneMappingFunctions` shader module injects tone-mapping curves that other modules share.
It does not define any uniforms or bindings.

`pbrMaterial` scene color management and the
[`toneMapping`](../../engine/effects/passes/tone-mapping.mdx) effect use this module, so both
apply the same Khronos PBR Neutral curve.

## Usage

```ts
import {toneMappingFunctions} from '@luma.gl/shaders/modules';

const modules = [toneMappingFunctions];
```

The module provides one function in WGSL and GLSL:

```wgsl
let displayColor = toneMapKhronosPBRNeutral(exposedSceneColor);
```

```glsl
vec3 displayColor = toneMapKhronosPBRNeutral(exposedSceneColor);
```

## Uniforms

None.

## Remarks

- `toneMapKhronosPBRNeutral(color)` keeps colors below about 0.8 almost unchanged and compresses
  only the highlights. The input is scene-linear color after exposure. The output is linear
  display color.
- The curve is adapted from the
  [KhronosGroup/ToneMapping](https://github.com/KhronosGroup/ToneMapping) PBR Neutral reference
  (Apache-2.0).
