// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Build the shaders used to simulate and display packet traffic. */
export function getShaderSources() {
  const WGSL_SHADER = /* wgsl */ `\
struct AppUniforms {
  cameraPosition: vec3<f32>,
  projectionMatrix: mat4x4<f32>,
  viewMatrix: mat4x4<f32>,
};

@group(0) @binding(auto) var<uniform> app: AppUniforms;

struct VertexInputs {
  @location(0) positions: vec3<f32>,
  @location(1) normals: vec3<f32>,
  @location(2) instanceModelMatrixCol0: vec4<f32>,
  @location(3) instanceModelMatrixCol1: vec4<f32>,
  @location(4) instanceModelMatrixCol2: vec4<f32>,
  @location(5) instanceModelMatrixCol3: vec4<f32>,
  @location(6) instanceColor: vec4<f32>,
};

struct VertexOutputs {
  @builtin(position) position: vec4<f32>,
  @location(0) normal: vec3<f32>,
  @location(1) color: vec4<f32>,
  @location(2) worldPosition: vec3<f32>,
  @location(3) localPosition: vec3<f32>,
};

@vertex
fn vertexMain(inputs: VertexInputs) -> VertexOutputs {
  let modelMatrix = mat4x4<f32>(
    inputs.instanceModelMatrixCol0,
    inputs.instanceModelMatrixCol1,
    inputs.instanceModelMatrixCol2,
    inputs.instanceModelMatrixCol3
  );
  let worldPosition = modelMatrix * vec4<f32>(inputs.positions, 1.0);

  var outputs: VertexOutputs;
  outputs.position = app.projectionMatrix * app.viewMatrix * worldPosition;
  let normalMatrix = mat3x3<f32>(
    cross(modelMatrix[1].xyz, modelMatrix[2].xyz),
    cross(modelMatrix[2].xyz, modelMatrix[0].xyz),
    cross(modelMatrix[0].xyz, modelMatrix[1].xyz)
  );
  outputs.normal = normalize(normalMatrix * inputs.normals);
  outputs.color = inputs.instanceColor;
  outputs.worldPosition = worldPosition.xyz;
  outputs.localPosition = inputs.positions;
  return outputs;
}

@fragment
fn fragmentMain(inputs: VertexOutputs) -> @location(0) vec4<f32> {
  let lightDirection = normalize(vec3<f32>(0.4, 0.8, 0.65));
  let light = 0.28 + 0.72 * max(dot(normalize(inputs.normal), lightDirection), 0.0);
  return vec4<f32>(inputs.color.rgb * light, inputs.color.a);
}
`;

  const REFLECTIVE_WGSL_SHADER = /* wgsl */ `${WGSL_SHADER}
@fragment
fn fragmentReflective(inputs: VertexOutputs) -> @location(0) vec4<f32> {
  let reflectiveColor = reflectiveMaterial_getIlluminatedColor(
    inputs.normal,
    inputs.worldPosition,
    inputs.color,
    app.cameraPosition
  );
  let causticColor = opticalCaustics_getColor(
    inputs.normal,
    inputs.worldPosition,
    app.cameraPosition
  );
  let color = vec4<f32>(reflectiveColor.rgb + causticColor, reflectiveColor.a);
#if OPAQUE_REFLECTIVE
  return vec4<f32>(color.rgb, inputs.color.a);
#else
  return color;
#endif
}
`;

  const EMISSIVE_WGSL_SHADER = /* wgsl */ `${WGSL_SHADER}
@fragment
fn fragmentEmissive(inputs: VertexOutputs) -> @location(0) vec4<f32> {
  return emissiveMaterial_getColor(
    inputs.normal,
    inputs.worldPosition,
    inputs.color,
    app.cameraPosition
  );
}
`;

  const TRAIL_WGSL_SHADER = /* wgsl */ `${WGSL_SHADER}
@fragment
fn fragmentTrail(inputs: VertexOutputs) -> @location(0) vec4<f32> {
  return emissiveMaterial_getTrailColor(
    inputs.normal,
    inputs.worldPosition,
    inputs.color,
    app.cameraPosition,
    inputs.localPosition.y + 0.5,
    1.0
  );
}
`;

  const GLASS_WGSL_SHADER = /* wgsl */ `${WGSL_SHADER}
@fragment
fn fragmentGlass(inputs: VertexOutputs) -> @location(0) vec4<f32> {
  let glassColor = glassTransmission_getIlluminatedColor(
    inputs.normal,
    inputs.worldPosition,
    inputs.color,
    app.cameraPosition,
    inputs.position
  );
  let failureTint = smoothstep(0.44, 0.54, inputs.color.a);
  let viewDirection = normalize(app.cameraPosition - inputs.worldPosition);
  let viewAlignment = abs(dot(normalize(inputs.normal), viewDirection));
  let focusRim = pow(1.0 - clamp(viewAlignment, 0.0, 1.0), 1.8);
  let focusSignal = max(inputs.color.g - inputs.color.b * 0.6, 0.0);
  let focusStrength = smoothstep(0.008, 0.05, focusSignal) * (1.0 - failureTint);
  let focusColor = vec3<f32>(0.12, 0.34, 0.72) *
    focusStrength * (0.05 + focusRim * 0.55);
  let color = vec4<f32>(
    glassColor.rgb + inputs.color.rgb * failureTint * 0.46 + focusColor,
    glassColor.a
  );
#if A_BUFFER_ENABLED
  return aBuffer_captureStraightColor(color, inputs.position);
#else
#if WBOIT_ENABLED
  return wboit_captureStraightColor(color, inputs.position);
#else
  return color;
#endif
#endif
}
`;

  const GLASS_BACKFACE_WGSL_SHADER = /* wgsl */ `${WGSL_SHADER}
@fragment
fn fragmentGlassBackface(inputs: VertexOutputs) -> @location(0) vec4<f32> {
  let encodedNormal = normalize(inputs.normal) * 0.5 + vec3<f32>(0.5);
  return vec4<f32>(encodedNormal, inputs.position.z);
}
`;

  const PICKING_WGSL_SHADER = /* wgsl */ `${WGSL_SHADER}
@fragment
fn fragmentPicking(inputs: VertexOutputs) -> @location(0) vec4<f32> {
  return picking_getPickingColor(i32(inputs.color.r));
}
`;

  const VERTEX_SHADER = /* glsl */ `\
#version 300 es

in vec3 positions;
in vec3 normals;
in vec4 instanceModelMatrixCol0;
in vec4 instanceModelMatrixCol1;
in vec4 instanceModelMatrixCol2;
in vec4 instanceModelMatrixCol3;
in vec4 instanceColor;

uniform appUniforms {
  vec3 cameraPosition;
  mat4 projectionMatrix;
  mat4 viewMatrix;
} app;

out vec3 vNormal;
out vec4 vColor;
out vec3 vWorldPosition;
out vec3 vLocalPosition;

void main(void) {
  mat4 modelMatrix = mat4(
    instanceModelMatrixCol0,
    instanceModelMatrixCol1,
    instanceModelMatrixCol2,
    instanceModelMatrixCol3
  );
  vec4 worldPosition = modelMatrix * vec4(positions, 1.0);
  gl_Position = app.projectionMatrix * app.viewMatrix * worldPosition;
  mat3 normalMatrix = mat3(
    cross(modelMatrix[1].xyz, modelMatrix[2].xyz),
    cross(modelMatrix[2].xyz, modelMatrix[0].xyz),
    cross(modelMatrix[0].xyz, modelMatrix[1].xyz)
  );
  vNormal = normalize(normalMatrix * normals);
  vColor = instanceColor;
  vWorldPosition = worldPosition.xyz;
  vLocalPosition = positions;
}
`;

  const PICKING_VERTEX_SHADER = /* glsl */ `\
#version 300 es
precision highp float;
precision highp int;

in vec3 positions;
in vec4 instanceModelMatrixCol0;
in vec4 instanceModelMatrixCol1;
in vec4 instanceModelMatrixCol2;
in vec4 instanceModelMatrixCol3;
in vec4 instanceColor;

uniform appUniforms {
  vec3 cameraPosition;
  mat4 projectionMatrix;
  mat4 viewMatrix;
} app;

void main(void) {
  mat4 modelMatrix = mat4(
    instanceModelMatrixCol0,
    instanceModelMatrixCol1,
    instanceModelMatrixCol2,
    instanceModelMatrixCol3
  );
  gl_Position = app.projectionMatrix * app.viewMatrix * modelMatrix * vec4(positions, 1.0);
  picking_setObjectIndex(int(instanceColor.r));
}
`;

  const PICKING_FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;
precision highp int;

out vec4 fragColor;

void main(void) {
  fragColor = picking_getPickingColor();
}
`;

  const GLASS_FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;

uniform appUniforms {
  vec3 cameraPosition;
  mat4 projectionMatrix;
  mat4 viewMatrix;
} app;

in vec3 vNormal;
in vec4 vColor;
in vec3 vWorldPosition;
out vec4 fragColor;

void main(void) {
#if !WBOIT_ENABLED
  // The sorted pass shares scene color and tests opaque depth from the detached texture.
  if (gl_FragCoord.z > texelFetch(glassSceneDepthTexture, ivec2(gl_FragCoord.xy), 0).r) {
    discard;
  }
#endif
  vec4 glassColor = glassTransmission_getIlluminatedColor(
    vNormal,
    vWorldPosition,
    vColor,
    app.cameraPosition,
    gl_FragCoord
  );
  float failureTint = smoothstep(0.44, 0.54, vColor.a);
  vec3 viewDirection = normalize(app.cameraPosition - vWorldPosition);
  float viewAlignment = abs(dot(normalize(vNormal), viewDirection));
  float focusRim = pow(1.0 - clamp(viewAlignment, 0.0, 1.0), 1.8);
  float focusSignal = max(vColor.g - vColor.b * 0.6, 0.0);
  float focusStrength = smoothstep(0.008, 0.05, focusSignal) * (1.0 - failureTint);
  vec3 focusColor = vec3(0.12, 0.34, 0.72) * focusStrength * (0.05 + focusRim * 0.55);
  vec4 color = vec4(
    glassColor.rgb + vColor.rgb * failureTint * 0.46 + focusColor,
    glassColor.a
  );
#if WBOIT_ENABLED
  fragColor = wboit_captureStraightColor(color, gl_FragCoord);
#else
  fragColor = color;
#endif
}
`;

  const GLASS_BACKFACE_FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;

in vec3 vNormal;
out vec4 fragColor;

void main(void) {
  fragColor = vec4(normalize(vNormal) * 0.5 + vec3(0.5), gl_FragCoord.z);
}
`;

  const FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;

in vec3 vNormal;
in vec4 vColor;
out vec4 fragColor;

void main(void) {
  vec3 lightDirection = normalize(vec3(0.4, 0.8, 0.65));
  float light = 0.28 + 0.72 * max(dot(normalize(vNormal), lightDirection), 0.0);
  fragColor = vec4(vColor.rgb * light, vColor.a);
}
`;

  const REFLECTIVE_FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;

uniform appUniforms {
  vec3 cameraPosition;
  mat4 projectionMatrix;
  mat4 viewMatrix;
} app;

in vec3 vNormal;
in vec4 vColor;
in vec3 vWorldPosition;
out vec4 fragColor;

void main(void) {
  vec4 reflectiveColor = reflectiveMaterial_getIlluminatedColor(
    vNormal,
    vWorldPosition,
    vColor,
    app.cameraPosition
  );
  vec3 causticColor = opticalCaustics_getColor(
    vNormal,
    vWorldPosition,
    app.cameraPosition
  );
  vec4 color = vec4(reflectiveColor.rgb + causticColor, reflectiveColor.a);
#if OPAQUE_REFLECTIVE
  fragColor = vec4(color.rgb, vColor.a);
#else
  fragColor = color;
#endif
}
`;

  const EMISSIVE_FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;

uniform appUniforms {
  vec3 cameraPosition;
  mat4 projectionMatrix;
  mat4 viewMatrix;
} app;

in vec3 vNormal;
in vec4 vColor;
in vec3 vWorldPosition;
out vec4 fragColor;

void main(void) {
  fragColor = emissiveMaterial_getColor(vNormal, vWorldPosition, vColor, app.cameraPosition);
}
`;

  const TRAIL_FRAGMENT_SHADER = /* glsl */ `\
#version 300 es
precision highp float;

uniform appUniforms {
  vec3 cameraPosition;
  mat4 projectionMatrix;
  mat4 viewMatrix;
} app;

in vec3 vNormal;
in vec4 vColor;
in vec3 vWorldPosition;
in vec3 vLocalPosition;
out vec4 fragColor;

void main(void) {
  fragColor = emissiveMaterial_getTrailColor(
    vNormal,
    vWorldPosition,
    vColor,
    app.cameraPosition,
    vLocalPosition.y + 0.5,
    1.0
  );
}
`;

  return {
    WGSL_SHADER,
    REFLECTIVE_WGSL_SHADER,
    EMISSIVE_WGSL_SHADER,
    TRAIL_WGSL_SHADER,
    GLASS_WGSL_SHADER,
    GLASS_BACKFACE_WGSL_SHADER,
    PICKING_WGSL_SHADER,
    VERTEX_SHADER,
    PICKING_VERTEX_SHADER,
    PICKING_FRAGMENT_SHADER,
    GLASS_FRAGMENT_SHADER,
    GLASS_BACKFACE_FRAGMENT_SHADER,
    FRAGMENT_SHADER,
    REFLECTIVE_FRAGMENT_SHADER,
    EMISSIVE_FRAGMENT_SHADER,
    TRAIL_FRAGMENT_SHADER
  } as const;
}
