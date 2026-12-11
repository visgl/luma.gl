// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer, Device, Framebuffer} from '@luma.gl/core/api';
import {
  ComparisonSplitter,
  CubeGeometry,
  Geometry,
  Model,
  ShaderInputs,
  SphereGeometry
} from '@luma.gl/engine/api';
import {
  ShadowMapRenderer,
  type DirectionalShadowLight,
  type ShadowRenderView,
  type ShadowShaderProps
} from '@luma.gl/engine/lighting';
import {shadow} from '@luma.gl/shaders/modules';
import type {ShaderModule} from '@luma.gl/shaders/api';
import {Matrix4, radians} from '@math.gl/core/matrix';
import type {NumberArray3} from '@math.gl/core/types';
import {ContactRefinement} from './contact-refinement';
import {
  SCENE_VERTEX_GLSL,
  SCENE_FRAGMENT_GLSL,
  SHADOW_CASTER_VERTEX_GLSL,
  SHADOW_CASTER_FRAGMENT_GLSL
} from './shadow-glsl';

/** Near clip distance of the preview camera. */
const NEAR_PLANE = 0.1;
/** Far clip distance of the preview camera. */
const FAR_PLANE = 150;
/** Maximum number of directional cascade draws recorded per frame. */
const DIRECTIONAL_VIEW_COUNT = 4;
/** Number of components per instance position. */
const INSTANCE_COMPONENTS = 3;
/** Background values for shaded color, view normals, and directional-only light. */
const CONTACT_CLEAR_COLORS = [
  new Float32Array([0.003, 0.005, 0.009, 1]),
  new Float32Array([0.5, 0.5, 1, 1]),
  new Float32Array([0, 0, 0, 0])
];
/** Quality presets offered by the example controls. */
export const SHADOW_QUALITIES = ['low', 'balanced', 'cinematic'] as const;
/** Display modes offered by the full shadow example. */
export const DEBUG_VIEWS = ['Beauty', 'Visibility', 'Cascades', 'Cascade comparison'] as const;
/** Orbit center for the main shadow scene. */
export const SHADOW_SCENE_TARGET: [number, number, number] = [0, 1.8, 0];
/** Camera target keeps the sphere’s ground contact centered during orbit. */
export const CONTACT_SCENE_TARGET: [number, number, number] = [0, 1.4, 0];

/** Supported directional shadow quality preset. */
export type ShadowQuality = (typeof SHADOW_QUALITIES)[number];
/** Display mode used by the scene shader. */
export type DebugView = (typeof DEBUG_VIEWS)[number];

/** Creates a divider with an accessible description tailored to the two views being compared. */
export function createShadowComparisonSplitter(
  canvas: HTMLCanvasElement,
  container: HTMLElement | undefined,
  onChange: (value: number) => void,
  comparison: 'cascades' | 'contact' = 'cascades'
): ComparisonSplitter {
  const contact = comparison === 'contact';
  return new ComparisonSplitter({
    canvas,
    container,
    value: 0.5,
    label: contact ? 'Contact refinement off and on' : 'Shaded scene and cascade colors',
    formatValueText: value =>
      `${Math.round((1 - value) * 100)}% ${contact ? 'contact refinement' : 'cascade colors'}`,
    onChange
  });
}

/** Receiver camera, light, and display state shared by the scene shaders. */
type SceneUniforms = {
  viewProjectionMatrix: Matrix4;
  viewMatrix: Matrix4;
  sunDirection: NumberArray3;
  debugMode: number;
  cascadeDividerPixel: number;
};

/** Per-cascade view accepted by a depth-only caster model. */
type ShadowCasterUniforms = {
  viewProjectionMatrix: Matrix4;
};

/** Instance attributes owned by the scene and borrowed by the caster models. */
type SceneBuffers = {
  positions: Buffer;
  scales: Buffer;
  colors: Buffer;
};

/** Shader module describing the captured receiver uniforms. */
const sceneUniforms: ShaderModule<SceneUniforms> = {
  name: 'shadowMapScene',
  uniformTypes: {
    viewProjectionMatrix: 'mat4x4<f32>',
    viewMatrix: 'mat4x4<f32>',
    sunDirection: 'vec3<f32>',
    debugMode: 'f32',
    cascadeDividerPixel: 'f32'
  }
};

/** Shader module describing a single light-space camera. */
const shadowCasterUniforms: ShaderModule<ShadowCasterUniforms> = {
  name: 'shadowMapCaster',
  uniformTypes: {viewProjectionMatrix: 'mat4x4<f32>'}
};

/** Shader variants for the shaded scene, contact capture, and depth-only draws. */
const {SCENE_SHADER, CONTACT_SCENE_SHADER, SHADOW_CASTER_SHADER} = getShaderSources();

/** One instanced scene keeps the quality comparison focused on shadow-map behavior. */
class ShadowMapScene {
  /** Opaque receiver model that renders the example geometry. */
  readonly model: Model;
  /** Shared buffers released with the receiver model. */
  readonly buffers: SceneBuffers;
  /** Number of visible instances submitted by each scene draw. */
  readonly instanceCount: number;

  /** Builds a receiver model with the output layout for the selected scene. */
  constructor(device: Device, geometry: Geometry, contactRefinement: boolean) {
    const instances = contactRefinement
      ? {
          positions: new Float32Array([0, 0, 0]),
          scales: new Float32Array([1, 1, 1]),
          colors: new Uint8Array([255, 255, 255, 255]),
          instanceCount: 1
        }
      : makeSceneInstances();
    this.buffers = {
      positions: device.createBuffer(instances.positions),
      scales: device.createBuffer(instances.scales),
      colors: device.createBuffer(instances.colors)
    };
    this.instanceCount = instances.instanceCount;
    this.model = new Model(device, {
      id: 'shadow-map-quality-scene',
      ...(device.type === 'webgl'
        ? {vs: SCENE_VERTEX_GLSL, fs: SCENE_FRAGMENT_GLSL}
        : {source: contactRefinement ? CONTACT_SCENE_SHADER : SCENE_SHADER}),
      ...(contactRefinement
        ? {
            colorAttachmentFormats: ['rgba16float', 'rgba8unorm', 'rgba16float'],
            depthStencilAttachmentFormat: 'depth24plus'
          }
        : {}),
      geometry,
      instanceCount: instances.instanceCount,
      modules: [shadow],
      shaderInputs: new ShaderInputs({shadowMapScene: sceneUniforms, shadow}),
      bufferLayout: [
        {name: 'instancePositions', format: 'float32x3'},
        {name: 'instanceScales', format: 'float32x3'},
        {name: 'instanceColors', format: 'unorm8x4'}
      ],
      attributes: {
        instancePositions: this.buffers.positions,
        instanceScales: this.buffers.scales,
        instanceColors: this.buffers.colors
      },
      parameters: {depthWriteEnabled: true, depthCompare: 'less-equal', cullMode: 'back'}
    });
  }

  /** Updates the receiver camera and display parameters. */
  setSceneUniforms(uniforms: SceneUniforms): void {
    this.model.shaderInputs.setProps({shadowMapScene: uniforms});
  }

  /** Binds shadow maps for the next receiver draw. */
  setShadowProps(props: ShadowShaderProps): void {
    this.model.shaderInputs.setProps({shadow: props});
  }

  /** Disposes the receiver model and the instance buffers it owns. */
  destroy(): void {
    this.model.destroy();
    for (const buffer of Object.values(this.buffers)) {
      buffer.destroy();
    }
  }
}

/**
 * Each recorded cascade needs independent uniform storage until command submission.
 * The scene buffers are borrowed from the visible model.
 */
class ShadowMapCasterModels {
  /** Depth-only model instances, one for each directional cascade. */
  readonly models: Model[];

  /** Creates depth-only models that borrow the receiver’s instance buffers. */
  constructor(device: Device, geometry: Geometry, buffers: SceneBuffers, instanceCount: number) {
    this.models = Array.from({length: DIRECTIONAL_VIEW_COUNT}, (_, viewIndex) => {
      return new Model(device, {
        id: 'shadow-map-quality-caster-' + viewIndex,
        ...(device.type === 'webgl'
          ? {vs: SHADOW_CASTER_VERTEX_GLSL, fs: SHADOW_CASTER_FRAGMENT_GLSL}
          : {source: SHADOW_CASTER_SHADER}),
        geometry,
        instanceCount,
        shaderInputs: new ShaderInputs({shadowMapCaster: shadowCasterUniforms}),
        bufferLayout: [
          {name: 'instancePositions', format: 'float32x3'},
          {name: 'instanceScales', format: 'float32x3'}
        ],
        attributes: {
          instancePositions: buffers.positions,
          instanceScales: buffers.scales
        },
        colorAttachmentFormats: [],
        depthStencilAttachmentFormat: 'depth32float',
        parameters: {depthWriteEnabled: true, depthCompare: 'less-equal', cullMode: 'back'}
      });
    });
  }

  /** Draws the casters into one open light-space pass. */
  draw(view: ShadowRenderView): void {
    const model = this.models[view.cascadeIndex || 0];
    model.shaderInputs.setProps({
      shadowMapCaster: {viewProjectionMatrix: view.viewProjectionMatrix as Matrix4}
    });
    model.setParameters(view.rasterParameters);
    model.draw(view.renderPass);
  }

  /** Disposes the caster models and leaves their borrowed instance buffers to the scene. */
  destroy(): void {
    for (const model of this.models) {
      model.destroy();
    }
  }
}

/** Camera, output, and comparison options for a single scene draw. */
export type DirectionalShadowSceneDrawOptions = {
  /** Width divided by height of the destination framebuffer. */
  aspect: number;
  /** Fraction of the view occupied by shaded color to the left of the cascade divider. */
  cascadeSplit?: number;
  /** Fraction of the view that keeps the unrefined lighting to the left of the contact divider. */
  contactSplit?: number;
  /** Determines whether the main shadow scene shows beauty, visibility, or cascade colors. */
  debugView: DebugView;
  /** World-space camera location. */
  eye: NumberArray3;
  /** Borrowed destination. Required for contact refinement. Other views default to the device canvas. */
  framebuffer?: Framebuffer;
  /** Directional light angular radius in radians. */
  sourceAngularRadius: number;
  /** Time in seconds used by the animated directional light in the main scene. */
  sunTime: number;
};

/** Owns the GPU resources for one orbitable scene and its directional-shadow passes. */
export class DirectionalShadowScene {
  /** Receiver geometry and shared instance buffers. */
  private readonly scene: ShadowMapScene;
  /** Directional shadow-map allocator and pass scheduler. */
  private readonly shadowRenderer: ShadowMapRenderer;
  /** Per-cascade depth-only models that borrow the scene’s instance buffers. */
  private readonly shadowCasters: ShadowMapCasterModels;
  /** WebGPU-only contact effect and its offscreen targets, when enabled. */
  private readonly contactRefinement: ContactRefinement | null;

  /**
   * Creates a scene on a borrowed device.
   *
   * @param device - Device used to allocate and record the scene resources.
   * @param quality - Initial directional shadow quality preset.
   * @param contactRefinement - Use the sphere scene and contact comparison on WebGPU. Contact draws require an explicit destination framebuffer.
   */
  constructor(
    private readonly device: Device,
    quality: ShadowQuality,
    contactRefinement = false
  ) {
    const useContactRefinement = contactRefinement && device.type === 'webgpu';
    const geometry = useContactRefinement
      ? makeContactSceneGeometry()
      : new CubeGeometry({indices: true});
    this.scene = new ShadowMapScene(device, geometry, useContactRefinement);
    this.shadowRenderer = new ShadowMapRenderer(device, {quality});
    this.shadowCasters = new ShadowMapCasterModels(
      device,
      geometry,
      this.scene.buffers,
      this.scene.instanceCount
    );
    this.contactRefinement = useContactRefinement ? new ContactRefinement(device) : null;
  }

  /** Changes the directional map quality for subsequent draws. */
  setQuality(quality: ShadowQuality): void {
    this.shadowRenderer.setProps({quality});
  }

  /**
   * Records the shadow maps, receiver shading, and optional contact comparison.
   *
   * The caller supplies and presents the destination framebuffer and submits the device.
   */
  draw({
    aspect,
    cascadeSplit = 0.5,
    contactSplit = 0.5,
    debugView,
    eye,
    framebuffer,
    sourceAngularRadius,
    sunTime
  }: DirectionalShadowSceneDrawOptions): void {
    const sunDirection = this.contactRefinement
      ? normalize3([-0.8, 1, -0.65])
      : normalize3([
          -0.48 + Math.sin(sunTime * 0.7) * 0.35,
          0.78,
          -0.34 + Math.cos(sunTime * 0.7) * 0.35
        ]);
    const projectionMatrix = new Matrix4().perspective({
      fovy: radians(45),
      aspect,
      near: NEAR_PLANE,
      far: FAR_PLANE
    });
    const viewMatrix = new Matrix4().lookAt({
      eye,
      center: this.contactRefinement ? CONTACT_SCENE_TARGET : SHADOW_SCENE_TARGET,
      up: [0, 1, 0]
    });
    const viewProjectionMatrix = new Matrix4(projectionMatrix).multiplyRight(viewMatrix);
    const light: DirectionalShadowLight = {
      direction: sunDirection,
      shadowDistance: 100,
      casterDistance: 100,
      sourceAngularRadius,
      cascadeSplitLambda: 0.62,
      cascadeBlendFraction: 0.12,
      farFadeFraction: 0.08,
      normalBias: this.contactRefinement ? 0.25 : 0.04,
      depthBias: 2,
      depthBiasSlopeScale: 2,
      // Keep the map shadow light enough to show the additional contact occlusion.
      strength: this.contactRefinement ? 0.5 : 1
    };
    const shadowProps = this.shadowRenderer.render({
      camera: {
        viewMatrix,
        projectionMatrix,
        near: NEAR_PLANE,
        far: FAR_PLANE
      },
      directionalLights: [light],
      drawShadowCasters: view => this.shadowCasters.draw(view)
    });
    this.scene.setShadowProps(shadowProps);
    const width =
      framebuffer?.width ?? this.device.getDefaultCanvasContext().getDrawingBufferSize()[0];
    this.scene.setSceneUniforms({
      viewProjectionMatrix,
      viewMatrix,
      sunDirection,
      debugMode: getDebugMode(debugView),
      cascadeDividerPixel: debugView === 'Cascade comparison' ? width * cascadeSplit : -1
    });

    const contactRefinement = framebuffer ? this.contactRefinement : null;
    if (framebuffer) {
      contactRefinement?.resize(framebuffer.width, framebuffer.height);
    }
    const renderPass = this.device.beginRenderPass({
      framebuffer: contactRefinement?.targets.framebuffer ?? framebuffer,
      clearColor: [0.02, 0.03, 0.05, 1],
      clearColors: contactRefinement ? CONTACT_CLEAR_COLORS : undefined,
      clearDepth: 1
    });
    this.scene.model.draw(renderPass);
    renderPass.end();
    if (framebuffer && contactRefinement) {
      contactRefinement.draw(
        framebuffer,
        projectionMatrix,
        normalize3(viewMatrix.transformAsVector(sunDirection) as NumberArray3),
        contactSplit
      );
    }
  }

  /** Releases all resources owned by the scene, including the contact effect when present. */
  destroy(): void {
    this.contactRefinement?.destroy();
    this.shadowCasters.destroy();
    this.shadowRenderer.destroy();
    this.scene.destroy();
  }
}

/** Builds one mesh so the sphere and ground share the same camera and shadow passes. */
function makeContactSceneGeometry(): Geometry {
  const radius = 2.1;
  const sphere = new SphereGeometry({radius, nlat: 48, nlong: 64});
  const spherePositions = sphere.attributes.POSITION.value;
  const sphereNormals = sphere.attributes.NORMAL.value;
  const sphereIndices = sphere.indices!.value;
  const groundVertexOffset = spherePositions.length / 3;
  const positions = new Float32Array(spherePositions.length + 12);
  const normals = new Float32Array(positions.length);
  const colors = new Float32Array(positions.length);
  const indices = new Uint16Array(sphereIndices.length + 6);

  positions.set(spherePositions);
  normals.set(sphereNormals);
  indices.set(sphereIndices);
  for (let component = 0; component < spherePositions.length; component += 3) {
    positions[component + 1] += radius;
    colors.set([0.32, 0.56, 0.74], component);
  }

  const groundExtent = 96;
  positions.set(
    [
      -groundExtent,
      0,
      -groundExtent,
      -groundExtent,
      0,
      groundExtent,
      groundExtent,
      0,
      groundExtent,
      groundExtent,
      0,
      -groundExtent
    ],
    spherePositions.length
  );
  for (let component = spherePositions.length; component < positions.length; component += 3) {
    normals.set([0, 1, 0], component);
    colors.set([0.53, 0.56, 0.61], component);
  }
  indices.set(
    [0, 1, 2, 0, 2, 3].map(index => index + groundVertexOffset),
    sphereIndices.length
  );

  return new Geometry({
    topology: 'triangle-list',
    indices,
    attributes: {
      POSITION: {size: 3, value: positions},
      NORMAL: {size: 3, value: normals},
      COLOR_0: {size: 3, value: colors}
    }
  });
}

/** Builds the block, fence, and stair instances of the main shadow study. */
function makeSceneInstances(): {
  positions: Float32Array;
  scales: Float32Array;
  colors: Uint8Array;
  instanceCount: number;
} {
  const positions: number[] = [];
  const scales: number[] = [];
  const colors: number[] = [];
  const addInstance = (
    position: [number, number, number],
    scale: [number, number, number],
    color: [number, number, number, number]
  ) => {
    positions.push(...position);
    scales.push(...scale);
    colors.push(...color);
  };

  // A broad, neutral receiver makes filter noise and cascade transitions easy to see.
  addInstance([0, -1, 0], [42, 1, 42], [110, 114, 120, 255]);

  // Thin slats expose map resolution, blocker search, and PCSS filtering quality.
  for (let index = 0; index < 15; index++) {
    addInstance(
      [-9 + index * 1.25, 2.2, -7],
      [0.16, 4.4, 0.42],
      [244, 184 + (index % 3) * 15, 72, 255]
    );
  }
  addInstance([0, 4.7, -7], [19, 0.22, 0.5], [82, 102, 122, 255]);

  // Tall, differently sized casters create readable penumbra growth across the receiver.
  addInstance([-11, 4, 4], [3.8, 8, 3.8], [220, 96, 74, 255]);
  addInstance([-4, 2.5, 4.5], [2.6, 5, 2.6], [77, 154, 214, 255]);
  addInstance([3, 1.5, 5], [2.4, 3, 2.4], [88, 184, 134, 255]);
  addInstance([10, 3, 5.5], [3, 6, 3], [182, 116, 226, 255]);

  // A receding stair lane crosses cascade boundaries and shows their blend region.
  for (let index = 0; index < 9; index++) {
    const height = 0.5 + index * 0.32;
    addInstance(
      [12, height, -13 + index * 2.7],
      [4.2, height * 2, 1.7],
      [70 + index * 12, 118 + index * 8, 178 + index * 5, 255]
    );
  }

  // Small near-contact blocks make receiver bias and shadow attachment visible.
  for (let index = 0; index < 6; index++) {
    addInstance([-12 + index * 2.1, 0.35, 12], [1.2, 0.7, 1.2], [188, 200, 214, 255]);
  }

  return {
    positions: new Float32Array(positions),
    scales: new Float32Array(scales),
    colors: new Uint8Array(colors),
    instanceCount: positions.length / INSTANCE_COMPONENTS
  };
}

/** Maps the example’s view names onto the receiver shader’s display modes. */
function getDebugMode(debugView: DebugView): number {
  switch (debugView) {
    case 'Visibility':
      return 1;
    case 'Cascades':
      return 2;
    default:
      return 0;
  }
}

/** Normalizes a nonzero light direction. */
function normalize3(vector: NumberArray3): NumberArray3 {
  const length = Math.hypot(vector[0], vector[1], vector[2]);
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

/** Builds shared vertex and lighting code with the selected source of material colors. */
function getVertexShader(withVertexColors: boolean): string {
  return /* wgsl */ `
struct ShadowMapSceneUniforms {
  viewProjectionMatrix: mat4x4f,
  viewMatrix: mat4x4f,
  sunDirection: vec3f,
  debugMode: f32,
  cascadeDividerPixel: f32,
};
@group(0) @binding(auto) var<uniform> shadowMapScene: ShadowMapSceneUniforms;

struct VertexInputs {
  @location(0) positions: vec3f,
  @location(1) normals: vec3f,
  @location(2) instancePositions: vec3f,
  @location(3) instanceScales: vec3f,
  @location(4) instanceColors: vec4f,
  ${withVertexColors ? '@location(5) colors: vec3f,' : ''}
};

struct FragmentInputs {
  @builtin(position) position: vec4f,
  @location(0) worldPosition: vec3f,
  @location(1) worldNormal: vec3f,
  @location(2) viewPosition: vec3f,
  @location(3) color: vec3f,
};

@vertex
fn vertexMain(inputs: VertexInputs) -> FragmentInputs {
  let worldPosition = inputs.positions * inputs.instanceScales + inputs.instancePositions;
  var output: FragmentInputs;
  output.position = shadowMapScene.viewProjectionMatrix * vec4f(worldPosition, 1.0);
  output.worldPosition = worldPosition;
  output.worldNormal = normalize(inputs.normals);
  output.viewPosition = (shadowMapScene.viewMatrix * vec4f(worldPosition, 1.0)).xyz;
  output.color = ${withVertexColors ? 'inputs.colors * inputs.instanceColors.rgb' : 'inputs.instanceColors.rgb'};
  return output;
}

fn getDirectLight(inputs: FragmentInputs, visibility: f32) -> vec3f {
  let diffuse = max(dot(normalize(inputs.worldNormal), normalize(shadowMapScene.sunDirection)), 0.0);
  return inputs.color * (diffuse * visibility * 1.4);
}

fn getAmbientLight(inputs: FragmentInputs) -> vec3f {
  let up = max(normalize(inputs.worldNormal).y, 0.0);
  return inputs.color * (0.07 + 0.09 * up) + vec3f(0.08, 0.11, 0.16) * up;
}
`;
}

/** Builds the WGSL receiver and caster variants for the two scenes. */
function getShaderSources() {
  const SCENE_SHADER =
    getVertexShader(false) +
    /* wgsl */ `

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let worldNormal = normalize(inputs.worldNormal);
  let viewDepth = -inputs.viewPosition.z;
  let visibility = shadow_getDirectionalFactor(inputs.worldPosition, worldNormal, viewDepth);
  if (shadowMapScene.debugMode > 0.5 && shadowMapScene.debugMode < 1.5) {
    return vec4f(vec3f(visibility), 1.0);
  }
  let divider = shadowMapScene.cascadeDividerPixel;
  if (shadowMapScene.debugMode > 1.5 || (divider >= 0.0 && inputs.position.x >= divider)) {
    let colors = array<vec3f, 4>(
      vec3f(0.16, 0.54, 1.0),
      vec3f(0.18, 0.86, 0.42),
      vec3f(1.0, 0.67, 0.12),
      vec3f(1.0, 0.22, 0.33)
    );
    let cascadeIndex = clamp(shadow_getDirectionalCascadeIndex(viewDepth), 0, 3);
    return vec4f(colors[cascadeIndex] * (0.32 + visibility * 0.68), 1.0);
  }

  let color = getAmbientLight(inputs) + getDirectLight(inputs, visibility);
  let gammaCorrected = pow(color, vec3f(1.0 / 2.2));
  return vec4f(gammaCorrected, 1.0);
}
`;

  const CONTACT_SCENE_SHADER =
    getVertexShader(true) +
    /* wgsl */ `
struct ContactSceneOutputs {
  @location(0) color: vec4f,
  @location(1) viewNormal: vec4f,
  @location(2) directionalDirect: vec4f,
};

@fragment
fn fragmentMain(inputs: FragmentInputs) -> ContactSceneOutputs {
  let normal = normalize(inputs.worldNormal);
  let visibility = shadow_getDirectionalFactor(inputs.worldPosition, normal, -inputs.viewPosition.z);
  let direct = getDirectLight(inputs, visibility);
  let viewNormal = (shadowMapScene.viewMatrix * vec4f(normal, 0.0)).xyz;
  return ContactSceneOutputs(
    vec4f(getAmbientLight(inputs) + direct, 1.0),
    vec4f(viewNormal * 0.5 + 0.5, 1.0),
    vec4f(direct, 1.0)
  );
}
`;

  const SHADOW_CASTER_SHADER = /* wgsl */ `
struct ShadowMapCasterUniforms {
  viewProjectionMatrix: mat4x4f,
};
@group(0) @binding(auto) var<uniform> shadowMapCaster: ShadowMapCasterUniforms;

struct VertexInputs {
  @location(0) positions: vec3f,
  @location(1) instancePositions: vec3f,
  @location(2) instanceScales: vec3f,
};

@vertex
fn vertexMain(inputs: VertexInputs) -> @builtin(position) vec4f {
  let worldPosition = inputs.positions * inputs.instanceScales + inputs.instancePositions;
  return shadowMapCaster.viewProjectionMatrix * vec4f(worldPosition, 1.0);
}

@fragment
fn fragmentMain() {}
`;

  return {SCENE_SHADER, CONTACT_SCENE_SHADER, SHADOW_CASTER_SHADER} as const;
}
