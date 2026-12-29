// luma.gl
// SPDX-License-Identifier: MIT AND Apache-2.0
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors
// SPDX-FileCopyrightText: Copyright (c) 2010-2026 three.js authors
// SPDX-FileCopyrightText: Copyright (c) The Android Open Source Project (Filament)

// AgX: adapted from three.js tonemapping_pars_fragment.glsl.js (MIT, Copyright 2010-2026 three.js
// authors), which is based on Filament (Apache-2.0, google/filament#7236) and Blender AgX by
// Troy Sobotka; sigmoid fit from iolite-engine.com "Minimal AgX implementation".
// Khronos PBR Neutral comes from the shared `toneMappingFunctions` module in @luma.gl/shaders.

import type {EffectDefinition} from '../../../../api/passes/effect-renderer';
import {toneMappingFunctions} from '@luma.gl/shaders/modules';
import type {FullscreenEffectModule} from '../../../../api/passes/fullscreen-effect-module';

/** Tone-mapping curves. ACES stays the default so that existing output does not change. */
export const TONE_MAPPING_CURVE = {
  ACES: 0,
  AGX: 1,
  KHRONOS_PBR_NEUTRAL: 2
} as const;

/** Numeric `toneMapping.curve` value, one of `TONE_MAPPING_CURVE`. */
export type ToneMappingCurve = (typeof TONE_MAPPING_CURVE)[keyof typeof TONE_MAPPING_CURVE];

const source = /* wgsl */ `\
struct toneMappingUniforms {
  exposure: f32,
  maximumLuminance: f32,
  curve: i32,
};

@group(0) @binding(auto) var<uniform> toneMapping: toneMappingUniforms;

const TONE_MAPPING_SRGB_TO_REC2020 = mat3x3f(
  vec3f(0.6274, 0.0691, 0.0164),
  vec3f(0.3293, 0.9195, 0.0880),
  vec3f(0.0433, 0.0113, 0.8956)
);
const TONE_MAPPING_REC2020_TO_SRGB = mat3x3f(
  vec3f(1.6605, -0.1246, -0.0182),
  vec3f(-0.5876, 1.1329, -0.1006),
  vec3f(-0.0728, -0.0083, 1.1187)
);
const TONE_MAPPING_AGX_INSET = mat3x3f(
  vec3f(0.856627153315983, 0.137318972929847, 0.11189821299995),
  vec3f(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
  vec3f(0.0482516061458583, 0.101439036467562, 0.811302368396859)
);
const TONE_MAPPING_AGX_OUTSET = mat3x3f(
  vec3f(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
  vec3f(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
  vec3f(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405)
);

fn toneMapping_aces(exposedColor: vec3f) -> vec3f {
  let numerator = exposedColor * (2.51 * exposedColor + vec3f(0.03));
  let denominator = exposedColor * (2.43 * exposedColor + vec3f(0.59)) + vec3f(0.14);
  let maximumLuminance = max(toneMapping.maximumLuminance, 1.0);
  let sceneLuminance = max(exposedColor.r, max(exposedColor.g, exposedColor.b));
  let highlightWeight = smoothstep(0.72, 1.7, sceneLuminance);
  let extendedScale = mix(1.0, maximumLuminance, highlightWeight);
  return clamp(numerator / denominator * extendedScale, vec3f(0.0), vec3f(maximumLuminance));
}

fn toneMapping_agx(exposedColor: vec3f) -> vec3f {
  let minimumEv = -12.47393;
  let maximumEv = 4.026069;
  var color = TONE_MAPPING_AGX_INSET * (TONE_MAPPING_SRGB_TO_REC2020 * exposedColor);
  color = clamp((log2(max(color, vec3f(1e-10))) - minimumEv) / (maximumEv - minimumEv), vec3f(0.0), vec3f(1.0));
  let color2 = color * color;
  let color4 = color2 * color2;
  color = 15.5 * color4 * color2 - 40.14 * color4 * color + 31.96 * color4 - 6.868 * color2 * color +
    0.4298 * color2 + 0.1191 * color - 0.00232;
  color = TONE_MAPPING_AGX_OUTSET * color;
  color = TONE_MAPPING_REC2020_TO_SRGB * pow(max(color, vec3f(0.0)), vec3f(2.2));
  return clamp(color, vec3f(0.0), vec3f(1.0));
}

fn toneMapping_filterColor_ext(color: vec4f, texSize: vec2f, texCoords: vec2f) -> vec4f {
  let exposedColor = max(color.rgb * toneMapping.exposure, vec3f(0.0));
  var mappedColor: vec3f;
  if (toneMapping.curve == 1) {
    mappedColor = toneMapping_agx(exposedColor);
  } else if (toneMapping.curve == 2) {
    mappedColor = toneMapKhronosPBRNeutral(exposedColor);
  } else {
    mappedColor = toneMapping_aces(exposedColor);
  }
  return vec4f(mappedColor, color.a);
}
`;

const fs = /* glsl */ `\
layout(std140) uniform toneMappingUniforms {
  float exposure;
  float maximumLuminance;
  int curve;
} toneMapping;

const mat3 TONE_MAPPING_SRGB_TO_REC2020 = mat3(
  vec3(0.6274, 0.0691, 0.0164),
  vec3(0.3293, 0.9195, 0.0880),
  vec3(0.0433, 0.0113, 0.8956)
);
const mat3 TONE_MAPPING_REC2020_TO_SRGB = mat3(
  vec3(1.6605, -0.1246, -0.0182),
  vec3(-0.5876, 1.1329, -0.1006),
  vec3(-0.0728, -0.0083, 1.1187)
);
const mat3 TONE_MAPPING_AGX_INSET = mat3(
  vec3(0.856627153315983, 0.137318972929847, 0.11189821299995),
  vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
  vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859)
);
const mat3 TONE_MAPPING_AGX_OUTSET = mat3(
  vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
  vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
  vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405)
);

vec3 toneMapping_aces(vec3 exposedColor) {
  vec3 numerator = exposedColor * (2.51 * exposedColor + vec3(0.03));
  vec3 denominator = exposedColor * (2.43 * exposedColor + vec3(0.59)) + vec3(0.14);
  float maximumLuminance = max(toneMapping.maximumLuminance, 1.0);
  float sceneLuminance = max(exposedColor.r, max(exposedColor.g, exposedColor.b));
  float highlightWeight = smoothstep(0.72, 1.7, sceneLuminance);
  float extendedScale = mix(1.0, maximumLuminance, highlightWeight);
  return clamp(numerator / denominator * extendedScale, vec3(0.0), vec3(maximumLuminance));
}

vec3 toneMapping_agx(vec3 exposedColor) {
  const float minimumEv = -12.47393;
  const float maximumEv = 4.026069;
  vec3 color = TONE_MAPPING_AGX_INSET * (TONE_MAPPING_SRGB_TO_REC2020 * exposedColor);
  color = clamp((log2(max(color, vec3(1e-10))) - minimumEv) / (maximumEv - minimumEv), 0.0, 1.0);
  vec3 color2 = color * color;
  vec3 color4 = color2 * color2;
  color = 15.5 * color4 * color2 - 40.14 * color4 * color + 31.96 * color4 - 6.868 * color2 * color +
    0.4298 * color2 + 0.1191 * color - 0.00232;
  color = TONE_MAPPING_AGX_OUTSET * color;
  color = TONE_MAPPING_REC2020_TO_SRGB * pow(max(color, vec3(0.0)), vec3(2.2));
  return clamp(color, 0.0, 1.0);
}

vec4 toneMapping_filterColor_ext(vec4 color, vec2 texSize, vec2 texCoords) {
  vec3 exposedColor = max(color.rgb * toneMapping.exposure, vec3(0.0));
  vec3 mappedColor;
  if (toneMapping.curve == 1) {
    mappedColor = toneMapping_agx(exposedColor);
  } else if (toneMapping.curve == 2) {
    mappedColor = toneMapKhronosPBRNeutral(exposedColor);
  } else {
    mappedColor = toneMapping_aces(exposedColor);
  }
  return vec4(mappedColor, color.a);
}
`;

export type ToneMappingProps = {
  /** Linear exposure multiplier applied before the tone-mapping curve. */
  exposure?: number;
  /** Maximum output luminance (ACES only); values above one preserve highlights on HDR displays. */
  maximumLuminance?: number;
  /** Tone-mapping curve. Defaults to `TONE_MAPPING_CURVE.ACES`. */
  curve?: ToneMappingCurve;
};

export type ToneMappingUniforms = {
  exposure: number;
  maximumLuminance: number;
  curve: number;
};

/** Maps high-dynamic-range scene colors into display range with ACES, AgX or Khronos PBR Neutral. */
export const toneMapping = {
  name: 'toneMapping',
  dependencies: [toneMappingFunctions],
  source,
  fs,

  props: {} as ToneMappingProps,
  uniforms: {} as ToneMappingUniforms,
  uniformTypes: {
    exposure: 'f32',
    maximumLuminance: 'f32',
    curve: 'i32'
  },
  defaultUniforms: {
    exposure: 1,
    maximumLuminance: 1,
    curve: TONE_MAPPING_CURVE.ACES
  },
  propTypes: {
    exposure: {format: 'f32', value: 1, min: 0, max: 10},
    maximumLuminance: {format: 'f32', value: 1, min: 1, max: 4},
    curve: {value: TONE_MAPPING_CURVE.ACES, min: 0, max: 2}
  },

  passes: [{filter: true}]
} as const satisfies FullscreenEffectModule<ToneMappingProps, ToneMappingUniforms>;

/** HDR tone mapping for the fullscreen effect chain. */
export const toneMappingEffect = {
  name: 'toneMapping',
  resources: {},
  passes: [{kind: 'fullscreen', shaderPass: toneMapping, output: 'previous'}]
} as const satisfies EffectDefinition<never>;
