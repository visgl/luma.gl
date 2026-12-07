// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Parameters, StencilFaceState} from '../adapter/types/parameters';

// Depth format is keyed with the attachments. Topology is keyed with the pipeline props.
const commonFields = (
  'cullMode frontFace unclippedDepth depthWriteEnabled depthCompare depthBias depthBiasSlopeScale ' +
  'depthBiasClamp stencilReadMask stencilWriteMask stencilCompare stencilPassOperation ' +
  'stencilFailOperation stencilDepthFailOperation'
).split(' ');
const blendFields = (
  'blend blendColorOperation blendColorSrcFactor blendColorDstFactor ' +
  'blendAlphaOperation blendAlphaSrcFactor blendAlphaDstFactor'
).split(' ');
const colorFields = ['colorMask', ...blendFields];
const multisampleFields = ['sampleCount', 'sampleMask', 'sampleAlphaToCoverageEnabled'];
const webGLOnlyFields = (
  'clearDepth provokingVertex polygonMode polygonOffsetLine clipDistance0 clipDistance1 ' +
  'clipDistance2 clipDistance3 clipDistance4 clipDistance5 clipDistance6 clipDistance7'
).split(' ');
const fieldNames = commonFields.concat(multisampleFields, colorFields, webGLOnlyFields);
const fieldIndices: Record<string, number> = Object.create(null);
for (const [index, name] of fieldNames.entries()) fieldIndices[name] = index;
const webGLOnlyIndex = fieldIndices['clearDepth'];
const sampleIndex = fieldIndices['sampleCount'];
const colorIndex = fieldIndices['colorMask'];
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

function getStencilFaceKey(face?: StencilFaceState): string {
  return face ? `${face.compare}:${face.failOp}:${face.depthFailOp}:${face.passOp}` : '';
}
