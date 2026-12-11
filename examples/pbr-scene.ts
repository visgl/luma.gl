// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer, Device, RenderPass, TextureFormatColor} from '@luma.gl/core/api';
import {GroupNode, ModelNode} from '@luma.gl/engine/scenegraph';
import type {DynamicTexture} from '@luma.gl/graph/api';
import type {Geometry} from '@luma.gl/engine/api';
import {createPBRModel, getPBRProjectionProps} from '@luma.gl/engine/lighting';
import {createPBRMaterial} from '@luma.gl/engine/materials';
import type {PBRMaterialUniforms} from '@luma.gl/shaders/modules';
import type {LightingProps, PBRProjectionProps} from '@luma.gl/shaders/modules';
import {Matrix4} from '@math.gl/core/matrix';

/** Creates a lit mesh from geometry with positions, normals, and a UV set. */
export function createPBRMesh(
  device: Device,
  geometry: Geometry,
  materialProps: PBRMaterialUniforms,
  {
    baseColorTexture,
    instances,
    colorAttachmentFormat
  }: {
    baseColorTexture?: DynamicTexture;
    instances?: {buffer: Buffer; count: number};
    colorAttachmentFormat?: TextureFormatColor;
  } = {}
): ModelNode {
  const material = createPBRMaterial(device, {
    bindings: baseColorTexture ? {pbr_baseColorSampler: baseColorTexture} : {},
    uniforms: materialProps
  });
  const model = createPBRModel(device, {
    geometry,
    material,
    colorAttachmentFormats: colorAttachmentFormat ? [colorAttachmentFormat] : undefined,
    instanceMatrices: instances,
    defines: {
      MANUAL_SRGB: true,
      USE_LIGHTS: true
    },
    parameters: {
      depthFormat: 'depth24plus',
      depthCompare: 'less-equal',
      depthWriteEnabled: true,
      cullMode: 'back'
    }
  });

  const node = new ModelNode({model});
  node.takeOwnershipOf(material);
  return node;
}

/** Draws the PBR meshes with a shared camera and world-space lights. */
export function drawPBRScene(
  scene: GroupNode,
  renderPass: RenderPass,
  viewProjectionMatrix: Matrix4,
  camera: PBRProjectionProps['camera'],
  lighting: LightingProps
): void {
  scene.traverse((node, {worldMatrix}) => {
    if (node instanceof ModelNode) {
      const modelMatrix = new Matrix4(worldMatrix).multiplyRight(node.matrix);
      node.model.shaderInputs.setProps({
        lighting,
        pbrScene: {outputEncoding: 1},
        pbrProjection: getPBRProjectionProps(modelMatrix, viewProjectionMatrix, camera)
      });
      node.draw(renderPass);
    }
  });
}
