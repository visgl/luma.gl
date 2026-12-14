// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {type Device, type Framebuffer, type RenderPass, Texture} from '@luma.gl/core/api';
import type {NumberArray4} from '@math.gl/core/types';
import {Matrix4} from '@math.gl/core/matrix';
import type {LightingProps} from '@luma.gl/shaders/modules';
import {GLTFPrimitiveModel} from './gltf-primitive-model';
import {ModelNode} from '../../scenegraph/model-node';
import {getScenegraphDepth} from '../../scenegraph/group-node';
import {compareSceneDrawOrder} from '../../scenegraph/scene-draw-order';
import {
  createScenegraphsFromGLTF,
  type CreateGLTFScenegraphsOptions,
  type GLTFScenegraphs
} from './create-scenegraph-from-gltf';
import type {GLTFPostprocessed} from '../types/gltf-postprocessed-schema';

const lightSources = {
  ambientLight: {
    color: [255, 255, 255],
    intensity: 0.35,
    type: 'ambient'
  },
  directionalLights: [
    {
      color: [255, 244, 235],
      direction: [0.6, -0.7, 0.5],
      intensity: 2.4,
      type: 'directional'
    },
    {
      color: [214, 232, 255],
      direction: [-0.45, -0.35, -0.7],
      intensity: 0.8,
      type: 'directional'
    }
  ]
} as const satisfies LightingProps;

/** Draws a glTF scene with authored lights, skinning, transmission and camera-sorted alpha blending. */
export class GLTFSceneRenderer {
  /** Owned scene resources, including animation and material variant controls. */
  readonly scenegraphs: GLTFScenegraphs;
  /** Transmission target when supplied. */
  private transmissionTarget?: Framebuffer;
  /** Inactive transmission texture when supplied. */
  private inactiveTransmissionTexture?: Texture;

  /** Creates a glTF scene renderer with the supplied inputs. */
  constructor(
    /** Device. */
    private readonly device: Device,
    gltf: GLTFPostprocessed,
    options: CreateGLTFScenegraphsOptions = {}
  ) {
    this.scenegraphs = createScenegraphsFromGLTF(device, gltf, {
      lights: true,
      useTangents: true,
      ...options,
      transmissionFramebuffer: true,
      modelOptions: {
        ...options.modelOptions,
        defines: {...options.modelOptions?.defines, USE_SCENE_COLOR_MANAGEMENT: true}
      }
    });
  }

  /** Release the scene and its intermediate render targets. */
  destroy(): void {
    this.scenegraphs.destroy();
    this.transmissionTarget?.destroy();
    this.inactiveTransmissionTexture?.destroy();
  }

  /** The capture owns both attachments and follows the physical canvas size. */
  private getTransmissionTarget(): Framebuffer {
    const [width, height] = this.device.getDefaultCanvasContext().getDrawingBufferSize();
    if (this.transmissionTarget?.width !== width || this.transmissionTarget.height !== height) {
      this.transmissionTarget?.destroy();
      const floatColor = this.device.getTextureFormatCapabilities('rgba16float');
      const color = this.device.createTexture({
        width,
        height,
        format: floatColor.render && floatColor.filter ? 'rgba16float' : 'rgba8unorm',
        usage: Texture.RENDER | Texture.SAMPLE,
        sampler: {minFilter: 'linear', magFilter: 'linear'}
      });
      this.transmissionTarget = this.device.createFramebuffer({
        width,
        height,
        colorAttachments: [color],
        depthStencilAttachment: 'depth24plus'
      });
      color.transferOwnershipTo(this.transmissionTarget);
    }
    return this.transmissionTarget;
  }

  /** Keep the shader binding valid without sampling the current capture attachment. */
  private getInactiveTransmissionTexture(): Texture {
    this.inactiveTransmissionTexture ??= this.device.createTexture({
      width: 1,
      height: 1,
      format: 'rgba8unorm',
      usage: Texture.SAMPLE
    });
    return this.inactiveTransmissionTexture;
  }

  /** Render to the device canvas. A pending frame can be retried once pipelines are ready. */
  render({
    viewMatrix,
    projectionMatrix,
    camera,
    clearColor,
    lighting: lightingOverride,
    sceneIndex = this.scenegraphs.defaultSceneIndex
  }: {
    /** Transform from world space into camera space. */
    viewMatrix: Matrix4;
    /** Projection matrix. */
    projectionMatrix: Matrix4;
    /** Camera. */
    camera: number[];
    /** Clear color. */
    clearColor: NumberArray4;
    /** Override authored or default lighting, for example to view a baked lightmap alone. */
    lighting?: LightingProps;
    /** Index of the scene. */
    sceneIndex?: number;
  }): 'pending' | 'ready' | Error {
    const device = this.device;
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return 'pending';
    const scene = this.scenegraphs.scenes[sceneIndex];
    if (!scene) return new Error('The glTF asset contains no scene to render.');
    const sceneLights = lightingOverride
      ? []
      : this.scenegraphs.punctualLights.getSceneLights(scene);
    const lighting =
      lightingOverride ?? (sceneLights.length ? {lights: sceneLights} : lightSources);
    const entries: {
      /** Node. */
      node: ModelNode;
      /** Model matrix. */
      modelMatrix: Matrix4;
      /** Whether this material transmits scene light. */
      transmissive: boolean;
      /** Whether the drawable supports a transmission pass. */
      transmissionCapable: boolean;
      /** Controls whether materials use opaque rendering, alpha testing, or blending. */
      alphaMode: 'OPAQUE' | 'BLEND';
      /** Depth. */
      depth: number;
    }[] = [];
    scene.traverse((node, {worldMatrix}) => {
      if (!(node instanceof ModelNode)) return;
      const modelMatrix = new Matrix4(worldMatrix).multiplyRight(node.matrix);
      const transmissionCapable = Boolean(node.userData['gltfTransmissionFramebuffer']);
      const factor =
        transmissionCapable &&
        node.model.material?.shaderInputs.getUniformValues()['pbrMaterial']?.['transmissionFactor'];
      const transmissive = typeof factor === 'number' && factor > 0;
      const blended = Boolean(node.model.parameters.blend);
      const sortBounds =
        node.model instanceof GLTFPrimitiveModel ? node.model.windingBatchBounds : undefined;
      entries.push({
        node,
        modelMatrix,
        transmissive,
        transmissionCapable,
        alphaMode: blended ? 'BLEND' : 'OPAQUE',
        depth: blended
          ? getScenegraphDepth(sortBounds ?? node.getBounds(), modelMatrix, viewMatrix)
          : 0
      });
    });
    entries.sort(compareSceneDrawOrder);
    const target = entries.some(entry => entry.transmissive)
      ? this.getTransmissionTarget()
      : undefined;
    let ready = false;
    let hasPendingModel = false;
    let failureMessage = 'The glTF scene contains no model to render.';
    const drawScene = (renderPass: RenderPass, capture: boolean) => {
      for (const {node, modelMatrix, transmissionCapable, transmissive, alphaMode} of entries) {
        if (capture && (transmissive || alphaMode === 'BLEND')) continue;
        const {model} = node;
        const modelViewProjectionMatrix = new Matrix4(projectionMatrix)
          .multiplyRight(viewMatrix)
          .multiplyRight(modelMatrix);

        model.shaderInputs.setProps({
          lighting,
          pbrScene: {
            toneMapMode: 0,
            outputEncoding: capture ? 0 : 1,
            ...(transmissionCapable
              ? {
                  projectionMatrix,
                  viewMatrix,
                  framebufferSize: [target?.width ?? 1, target?.height ?? 1],
                  pbr_transmissionFramebufferSampler: transmissive
                    ? target!.colorAttachments[0].texture
                    : this.getInactiveTransmissionTexture()
                }
              : {})
          },
          pbrProjection: {
            camera,
            modelViewProjectionMatrix,
            modelMatrix,
            normalMatrix: new Matrix4(modelMatrix).invert().transpose()
          }
        });
        const drew = model.draw(renderPass);
        if (capture) continue;
        if (
          drew &&
          !model.pipeline.isErrored &&
          (device.type === 'webgl' || !model.pipeline.isPending)
        ) {
          ready = true;
        } else {
          const failure = model.pipeline.isErrored
            ? 'The glTF render pipeline failed to initialize.'
            : model.vertexArray.getDrawValidationError();
          if (failure) {
            failureMessage = failure;
          } else {
            hasPendingModel = true;
          }
        }
      }
    };
    if (target) {
      const linear = (value: number) =>
        value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      const capture = device.beginRenderPass({
        framebuffer: target,
        clearColor: [
          linear(clearColor[0]),
          linear(clearColor[1]),
          linear(clearColor[2]),
          clearColor[3]
        ],
        clearDepth: 1
      });
      drawScene(capture, true);
      capture.end();
      // Complete encoding before updating the same opaque models' output-encoding uniforms.
      device.submit();
    }
    const renderPass = device.beginRenderPass({framebuffer, clearColor, clearDepth: 1});
    drawScene(renderPass, false);
    renderPass.end();
    return ready ? 'ready' : hasPendingModel ? 'pending' : new Error(failureMessage);
  }
}
