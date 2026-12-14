// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  AnimationLoopTemplate,
  SphereGeometry,
  type AnimationProps,
  type Model
} from '@luma.gl/engine/api';
import {
  createPBRModel,
  getPBREnvironmentBindings,
  getPBREnvironmentUniforms,
  type PrefilteredEnvironment
} from '@luma.gl/engine/lighting';
import {createPBRMaterial, type PBRMaterial} from '@luma.gl/engine/materials';
import {Matrix4} from '@math.gl/core/matrix';
import {createStudioEnvironment} from './studio-environment';
import {createLightingControls, getLights} from './app-ui';

/** Compare direct illumination and reflections on the same curved surface. */
export default class Lighting extends AnimationLoopTemplate {
  /** Prefiltered reflections shared by all material settings. */
  readonly environment: PrefilteredEnvironment;
  /** Surface properties updated without rebuilding the model. */
  readonly material: PBRMaterial;
  /** Sphere with a continuous range of surface normals. */
  readonly sphere: Model;
  /** Independent controls for this canvas, including inline docs previews. */
  readonly controls = createLightingControls();

  /** Create one shader specialization for all lighting presets. */
  constructor({device}: AnimationProps) {
    super();
    this.environment = createStudioEnvironment(device);
    this.material = createPBRMaterial(device, {
      uniforms: {baseColorFactor: [0.9, 0.31, 0.09, 1], IBLenabled: true}
    });
    this.sphere = createPBRModel(device, {
      geometry: new SphereGeometry({nlat: 64, nlong: 96}),
      material: this.material,
      defines: {USE_LIGHTS: true, USE_IBL: true, USE_SCENE_ENVIRONMENT: true, USE_TEX_LOD: true},
      bindings: getPBREnvironmentBindings(this.environment.textures),
      parameters: {depthWriteEnabled: true, depthCompare: 'less-equal'}
    });
  }

  /** Keep the controls beside the canvas in standalone and embedded examples. */
  override async onInitialize({canvas}: AnimationProps): Promise<void> {
    if (canvas instanceof HTMLCanvasElement) canvas.parentElement?.append(this.controls.element);
  }

  /** Hold the camera still so each change is attributable to lighting or material. */
  override onRender({aspect, device, time}: AnimationProps): void {
    const {settings} = this.controls;
    const camera: [number, number, number] = [0, 0, 3.8 / Math.min(1, aspect)];
    const projection = new Matrix4().perspective({fovy: Math.PI / 4, aspect, near: 0.1, far: 100});
    const view = new Matrix4().lookAt({eye: camera});
    this.material.setProps({
      pbrMaterial: {metallicRoughnessValues: [settings.metallic, settings.roughness]}
    });
    this.sphere.shaderInputs.setProps({
      pbrProjection: {camera, modelViewProjectionMatrix: projection.multiplyRight(view)},
      lighting: {lights: getLights(settings.preset, time), useByteColors: false},
      pbrScene: {
        ...getPBREnvironmentUniforms(this.environment.textures),
        environmentIntensity: settings.reflections ? 0.85 : 0,
        toneMapMode: 2,
        outputEncoding: 1
      }
    });
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const pass = device.beginRenderPass({
      framebuffer,
      clearColor: [0.035, 0.055, 0.105, 1],
      clearDepth: 1
    });
    this.sphere.draw(pass);
    pass.end();
  }

  /** Dispose consumers before their borrowed material and textures. */
  override onFinalize(): void {
    this.controls.element.remove();
    this.sphere.destroy();
    this.material.destroy();
    this.environment.destroy();
  }
}
