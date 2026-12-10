// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device, Framebuffer} from '@luma.gl/core/api';
import {ClipSpace, ShaderInputs, EffectRenderer} from '@luma.gl/engine/api';
import {GBuffer} from '@luma.gl/anari/api';
import {contactShadows} from '@luma.gl/engine/lighting';
import type {ShaderModule} from '@luma.gl/shaders/api';
import {Matrix4} from '@math.gl/core/matrix';
import type {NumberArray3} from '@math.gl/core/types';

/** Uniform module for the normalized contact comparison divider. */
const contactComparison = {
  name: 'contactComparison',
  uniformTypes: {split: 'f32'}
} as const satisfies ShaderModule<{split: number}>;

/** Selects the original or refined color at matching destination pixels. */
const CONTACT_COMPARISON_SHADER = /* wgsl */ `
struct ContactComparisonUniforms { split: f32 };
@group(0) @binding(auto) var<uniform> contactComparison: ContactComparisonUniforms;
@group(0) @binding(auto) var originalColor: texture_2d<f32>;
@group(0) @binding(auto) var refinedColor: texture_2d<f32>;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let pixel = vec2i(inputs.Position.xy);
  var color = textureLoad(originalColor, pixel, 0);
  if (inputs.Position.x >= contactComparison.split * f32(textureDimensions(originalColor).x)) {
    color = textureLoad(refinedColor, pixel, 0);
  }
  return vec4f(pow(max(color.rgb, vec3f(0.0)), vec3f(1.0 / 2.2)), color.a);
}
`;

/** Owns the offscreen targets, contact effect, and synchronized comparison draw. */
export class ContactRefinement {
  /** Shared camera depth, view normals, shaded color, and directional light. */
  readonly targets: GBuffer;
  /** Traces and composites contact shadows into a texture. */
  private readonly renderer: EffectRenderer;
  /** Presents either side of the comparison into the preview framebuffer. */
  private readonly comparison: ClipSpace;

  /** Creates a standalone set of resources on the caller’s device. */
  constructor(private readonly device: Device) {
    this.targets = new GBuffer(device, {
      width: 1,
      height: 1,
      colorFormat: 'rgba16float',
      velocity: false,
      extraColorAttachments: [{name: 'directionalDirect', format: 'rgba16float'}]
    });
    this.renderer = new EffectRenderer(device, {
      colorFormat: 'rgba16float',
      effects: [{effect: contactShadows, options: {quality: 'cinematic'}}]
    });
    this.comparison = new ClipSpace(device, {
      source: CONTACT_COMPARISON_SHADER,
      modules: [contactComparison],
      shaderInputs: new ShaderInputs({contactComparison}),
      parameters: {depthWriteEnabled: false}
    });
  }

  /** Keeps the effect chain and source attachments at the preview size. */
  resize(width: number, height: number): void {
    if (this.targets.resize({width, height})) {
      this.renderer.resize([width, height]);
    }
  }

  /** Records the contact effect and compares its output to the original scene. */
  draw(
    framebuffer: Framebuffer,
    projectionMatrix: Matrix4,
    lightDirectionView: NumberArray3,
    split: number
  ): void {
    const originalColor = this.targets.colorTexture;
    const refinedColor = this.renderer.renderToTexture({
      sourceTexture: originalColor,
      bindings: {
        depthTexture: this.targets.depthTexture,
        normalTexture: this.targets.normalRoughnessTexture,
        directionalDirectTexture: this.targets.getExtraColorTexture('directionalDirect'),
        // Only sampled by the composite's diagnostic mode.
        shadowDebugTexture: originalColor
      },
      uniforms: {
        contactShadowTrace: {
          projectionMatrix,
          inverseProjectionMatrix: new Matrix4(projectionMatrix).invert(),
          lightDirectionView,
          maxDistance: 2.4,
          thickness: 0.14
        },
        contactShadowComposite: {strength: 0.8}
      }
    });
    if (!refinedColor) {
      return;
    }

    this.comparison.setBindings({originalColor, refinedColor});
    this.comparison.shaderInputs.setProps({contactComparison: {split}});
    this.comparison.predraw(this.device.commandEncoder);
    const renderPass = this.device.beginRenderPass({framebuffer, clearDepth: false});
    this.comparison.draw(renderPass);
    renderPass.end();
  }

  /** Releases the comparison model, effect resources, and scene attachments. */
  destroy(): void {
    this.comparison.destroy();
    this.renderer.destroy();
    this.targets.destroy();
  }
}
