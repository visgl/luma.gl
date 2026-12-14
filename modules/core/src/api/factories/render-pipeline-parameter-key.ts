// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Parameters, StencilFaceState} from '../adapter/types/parameters';

/** State shared by both backends. Attachment formats and topology have separate keys. */
const commonFields = (
  'cullMode frontFace unclippedDepth depthWriteEnabled depthCompare depthBias depthBiasSlopeScale ' +
  'depthBiasClamp stencilReadMask stencilWriteMask stencilCompare stencilPassOperation ' +
  'stencilFailOperation stencilDepthFailOperation'
).split(' ');
/** Color fields ignored by WebGPU when blending is explicitly disabled. */
const blendFields = (
  'blend blendColorOperation blendColorSrcFactor blendColorDstFactor ' +
  'blendAlphaOperation blendAlphaSrcFactor blendAlphaDstFactor'
).split(' ');
/** State for the first color attachment. */
const colorFields = ['colorMask', ...blendFields];
/** WebGPU pipeline multisample state. */
const multisampleFields = ['sampleCount', 'sampleMask', 'sampleAlphaToCoverageEnabled'];
/** WebGL state without a WebGPU pipeline equivalent. */
const webGLOnlyFields = (
  'clearDepth provokingVertex polygonMode polygonOffsetLine clipDistance0 clipDistance1 ' +
  'clipDistance2 clipDistance3 clipDistance4 clipDistance5 clipDistance6 clipDistance7'
).split(' ');
/** Canonical field order and the corresponding bit positions. */
const fieldNames = commonFields.concat(multisampleFields, colorFields, webGLOnlyFields);
/** Lookup for recognized fields supplied in any order. */
const fieldIndices: Record<string, number> = Object.create(null);
for (const [index, name] of fieldNames.entries()) fieldIndices[name] = index;
/** First field excluded on WebGPU. */
const webGLOnlyIndex = fieldIndices['clearDepth'];
/** First multisample field excluded on WebGL. */
const sampleIndex = fieldIndices['sampleCount'];
/** First field excluded when a WebGPU pipeline has no first color target. */
const colorIndex = fieldIndices['colorMask'];
/** First field excluded when a WebGPU pipeline disables blending. */
const blendIndex = fieldIndices['blend'];

/** Encodes backend state in field order without copying the caller's parameter bag. */
export function getRenderPipelineParameterKey(
  parameters: Parameters | undefined,
  webGL: boolean,
  hasColorTarget: boolean
): string {
  if (!parameters) return '//';

  // Set bits only for supplied fields, then visit them in declaration order regardless
  // of the order in the caller's object. Two words cover the WebGL extension fields.
  let lowerFields = 0;
  let upperFields = 0;
  for (const name in parameters) {
    const index = fieldIndices[name];
    if (index === undefined) continue;
    if (webGL) {
      if (index >= sampleIndex && index < colorIndex) continue;
    } else {
      if (
        index >= webGLOnlyIndex ||
        (!hasColorTarget && index >= colorIndex) ||
        (parameters.blend === false && index >= blendIndex)
      ) {
        continue;
      }
    }
    if (index < 32) lowerFields |= 1 << index;
    else upperFields |= 1 << (index - 32);
  }

  const key = encodeFields(parameters, lowerFields, 0) + encodeFields(parameters, upperFields, 32);
  return `${key}/${getStencilFaceKey(parameters.stencilFront)}/${getStencilFaceKey(parameters.stencilBack)}`;
}

/** Encodes the selected fields in one mask word, using their canonical positions. */
function encodeFields(parameters: Parameters, fields: number, offset: number): string {
  let key = '';
  // Clear the lowest set bit after reading its field.
  for (; fields; fields &= fields - 1) {
    const index = offset + 31 - Math.clz32(fields & -fields);
    const value = parameters[fieldNames[index] as keyof Parameters];
    if (value !== undefined) {
      key +=
        typeof value === 'string' ? `${index}=${value.length}:${value};` : `${index}=${value};`;
    }
  }
  return key;
}

/** Encodes per-face overrides and preserves the presence of an explicit empty face. */
function getStencilFaceKey(face?: StencilFaceState): string {
  return face ? `${face.compare}:${face.failOp}:${face.depthFailOp}:${face.passOp}` : '';
}
