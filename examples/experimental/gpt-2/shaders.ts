// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Width of the visualization grid in cells. */
export const VISUALIZATION_COLUMN_COUNT = 640;
/** Height of the visualization grid in cells. */
export const VISUALIZATION_ROW_COUNT = 360;

/** Build compute and visualization shaders for the transformer. */
export function getShaderSources() {
  const LAYER_NORM_SOURCE = /* wgsl */ `
@group(0) @binding(0) var<storage, read> inputData: array<f32>;
@group(0) @binding(1) var<storage, read> scaleData: array<f32>;
@group(0) @binding(2) var<storage, read> biasData: array<f32>;
@group(0) @binding(3) var<storage, read_write> outputData: array<f32>;
@group(0) @binding(4) var<storage, read> parameters: array<u32>;

@compute @workgroup_size(1)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let rowIndex = globalInvocationId.x;
  let rowCount = parameters[0];
  let channelCount = parameters[1];
  let inputOffset = parameters[2];
  let outputOffset = parameters[3];

  if (rowIndex >= rowCount) {
    return;
  }

  let rowInputOffset = inputOffset + rowIndex * channelCount;
  let rowOutputOffset = outputOffset + rowIndex * channelCount;
  var mean = 0.0;

  for (var channelIndex = 0u; channelIndex < channelCount; channelIndex = channelIndex + 1u) {
    mean = mean + inputData[rowInputOffset + channelIndex];
  }
  mean = mean / f32(channelCount);

  var variance = 0.0;
  for (var channelIndex = 0u; channelIndex < channelCount; channelIndex = channelIndex + 1u) {
    let centeredValue = inputData[rowInputOffset + channelIndex] - mean;
    variance = variance + centeredValue * centeredValue;
  }
  let inverseStandardDeviation = inverseSqrt(variance / f32(channelCount) + 0.00001);

  for (var channelIndex = 0u; channelIndex < channelCount; channelIndex = channelIndex + 1u) {
    let normalizedValue = (inputData[rowInputOffset + channelIndex] - mean) * inverseStandardDeviation;
    outputData[rowOutputOffset + channelIndex] = normalizedValue * scaleData[channelIndex] + biasData[channelIndex];
  }
}
`;

  const MATRIX_MULTIPLY_SOURCE = /* wgsl */ `
@group(0) @binding(0) var<storage, read> inputData: array<f32>;
@group(0) @binding(1) var<storage, read> weightData: array<f32>;
@group(0) @binding(2) var<storage, read> biasData: array<f32>;
@group(0) @binding(3) var<storage, read_write> outputData: array<f32>;
@group(0) @binding(4) var<storage, read> parameters: array<u32>;

@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let outputColumnIndex = globalInvocationId.x;
  let rowIndex = globalInvocationId.y;
  let rowCount = parameters[0];
  let inputColumnCount = parameters[1];
  let outputColumnCount = parameters[2];
  let inputOffset = parameters[3];
  let outputOffset = parameters[4];
  let hasBias = parameters[5];

  if (rowIndex >= rowCount || outputColumnIndex >= outputColumnCount) {
    return;
  }

  var accumulator = 0.0;
  if (hasBias == 1u) {
    accumulator = biasData[outputColumnIndex];
  }
  for (var inputColumnIndex = 0u; inputColumnIndex < inputColumnCount; inputColumnIndex = inputColumnIndex + 1u) {
    accumulator = accumulator +
      inputData[inputOffset + rowIndex * inputColumnCount + inputColumnIndex] *
      weightData[outputColumnIndex * inputColumnCount + inputColumnIndex];
  }

  outputData[outputOffset + rowIndex * outputColumnCount + outputColumnIndex] = accumulator;
}
`;

  const ATTENTION_SOURCE = /* wgsl */ `
@group(0) @binding(0) var<storage, read> queryKeyValueData: array<f32>;
@group(0) @binding(1) var<storage, read_write> outputData: array<f32>;
@group(0) @binding(2) var<storage, read> parameters: array<u32>;

@compute @workgroup_size(8, 8, 1)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let channelIndex = globalInvocationId.x;
  let tokenIndex = globalInvocationId.y;
  let sequenceLength = parameters[0];
  let channelCount = parameters[1];
  let headSize = parameters[2];

  if (tokenIndex >= sequenceLength || channelIndex >= channelCount) {
    return;
  }

  let headIndex = channelIndex / headSize;
  let channelWithinHead = channelIndex - headIndex * headSize;
  let queryOffset = tokenIndex * 3u * channelCount + headIndex * headSize;
  let scale = inverseSqrt(f32(headSize));

  var maximumValue = -10000.0;
  for (var previousTokenIndex = 0u; previousTokenIndex <= tokenIndex; previousTokenIndex = previousTokenIndex + 1u) {
    let keyOffset = previousTokenIndex * 3u * channelCount + channelCount + headIndex * headSize;
    var score = 0.0;
    for (var elementIndex = 0u; elementIndex < headSize; elementIndex = elementIndex + 1u) {
      score = score + queryKeyValueData[queryOffset + elementIndex] * queryKeyValueData[keyOffset + elementIndex];
    }
    score = score * scale;
    maximumValue = max(maximumValue, score);
  }

  var scoreSum = 0.0;
  for (var previousTokenIndex = 0u; previousTokenIndex <= tokenIndex; previousTokenIndex = previousTokenIndex + 1u) {
    let keyOffset = previousTokenIndex * 3u * channelCount + channelCount + headIndex * headSize;
    var score = 0.0;
    for (var elementIndex = 0u; elementIndex < headSize; elementIndex = elementIndex + 1u) {
      score = score + queryKeyValueData[queryOffset + elementIndex] * queryKeyValueData[keyOffset + elementIndex];
    }
    scoreSum = scoreSum + exp(score * scale - maximumValue);
  }

  var outputValue = 0.0;
  for (var previousTokenIndex = 0u; previousTokenIndex <= tokenIndex; previousTokenIndex = previousTokenIndex + 1u) {
    let keyOffset = previousTokenIndex * 3u * channelCount + channelCount + headIndex * headSize;
    let valueOffset = previousTokenIndex * 3u * channelCount + 2u * channelCount + headIndex * headSize;
    var score = 0.0;
    for (var elementIndex = 0u; elementIndex < headSize; elementIndex = elementIndex + 1u) {
      score = score + queryKeyValueData[queryOffset + elementIndex] * queryKeyValueData[keyOffset + elementIndex];
    }
    let attentionWeight = exp(score * scale - maximumValue) / scoreSum;
    outputValue = outputValue + attentionWeight * queryKeyValueData[valueOffset + channelWithinHead];
  }

  outputData[tokenIndex * channelCount + channelIndex] = outputValue;
}
`;

  const RESIDUAL_ADD_SOURCE = /* wgsl */ `
@group(0) @binding(0) var<storage, read> leftData: array<f32>;
@group(0) @binding(1) var<storage, read> rightData: array<f32>;
@group(0) @binding(2) var<storage, read_write> outputData: array<f32>;
@group(0) @binding(3) var<storage, read> parameters: array<u32>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let elementIndex = globalInvocationId.x;
  let elementCount = parameters[0];

  if (elementIndex >= elementCount) {
    return;
  }

  outputData[elementIndex] = leftData[elementIndex] + rightData[elementIndex];
}
`;

  const GELU_SOURCE = /* wgsl */ `
@group(0) @binding(0) var<storage, read> inputData: array<f32>;
@group(0) @binding(1) var<storage, read_write> outputData: array<f32>;
@group(0) @binding(2) var<storage, read> parameters: array<u32>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) globalInvocationId: vec3<u32>) {
  let elementIndex = globalInvocationId.x;
  let elementCount = parameters[0];

  if (elementIndex >= elementCount) {
    return;
  }

  let inputValue = inputData[elementIndex];
  let cubicValue = 0.044715 * inputValue * inputValue * inputValue;
  let tanhInput = clamp(0.7978845608028654 * (inputValue + cubicValue), -10.0, 10.0);
  outputData[elementIndex] = 0.5 * inputValue * (1.0 + tanh(tanhInput));
}
`;

  const VISUALIZATION_SOURCE = /* wgsl */ `
struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) color: vec3<f32>
};

@vertex
fn vertexMain(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
  @location(0) cellData: vec2<f32>
) -> VertexOutput {
  let columnCount = ${VISUALIZATION_COLUMN_COUNT}u;
  let rowCount = ${VISUALIZATION_ROW_COUNT}u;
  let columnIndex = instanceIndex % columnCount;
  let rowIndex = instanceIndex / columnCount;
  let cellWidth = 1.86 / f32(columnCount);
  let cellHeight = 1.72 / f32(rowCount);
  let center = vec2<f32>(
    -0.93 + (f32(columnIndex) + 0.5) * cellWidth,
    0.86 - (f32(rowIndex) + 0.5) * cellHeight
  );
  let halfSize = vec2<f32>(cellWidth * 0.5, cellHeight * 0.5);
  let corners = array<vec2<f32>, 6>(
    vec2<f32>(-halfSize.x, -halfSize.y),
    vec2<f32>(halfSize.x, -halfSize.y),
    vec2<f32>(halfSize.x, halfSize.y),
    vec2<f32>(-halfSize.x, -halfSize.y),
    vec2<f32>(halfSize.x, halfSize.y),
    vec2<f32>(-halfSize.x, halfSize.y)
  );
  let intensity = clamp(cellData.x, 0.0, 1.0);
  let state = cellData.y;
  var color = vec3<f32>(0.025, 0.035, 0.055);

  if (state > 2.5) {
    color = mix(vec3<f32>(0.24, 0.0, 0.06), vec3<f32>(1.0, 0.04, 0.18), max(intensity, 0.35));
  } else if (state > 1.5) {
    color = mix(vec3<f32>(0.02, 0.12, 0.30), vec3<f32>(0.00, 0.78, 1.00), max(intensity, 0.08));
  } else if (state > 0.5) {
    color = mix(vec3<f32>(0.18, 0.10, 0.02), vec3<f32>(1.00, 0.82, 0.10), max(intensity, 0.08));
  } else if (state > 0.0) {
    color = vec3<f32>(0.06, 0.07, 0.09);
  }

  var output: VertexOutput;
  output.position = vec4<f32>(center + corners[vertexIndex], 0.0, 1.0);
  output.color = color;
  return output;
}

@fragment
fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
  return vec4<f32>(input.color, 1.0);
}
`;

  return {
    LAYER_NORM_SOURCE,
    MATRIX_MULTIPLY_SOURCE,
    ATTENTION_SOURCE,
    RESIDUAL_ADD_SOURCE,
    GELU_SOURCE,
    VISUALIZATION_SOURCE
  } as const;
}
