// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Texture} from '@luma.gl/core/api';
import {ClipSpace, ComparisonSplitter, Model} from '@luma.gl/engine/api';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import type {AntialiasingSettings} from './antialiasing-inline-example';

const pattern = {
  name: 'pattern',
  uniformTypes: {angle: 'f32', aspect: 'f32'}
} as const;

const PATTERN_SHADER = /* wgsl */ `
struct Pattern { angle: f32, aspect: f32 };
@group(0) @binding(auto) var<uniform> pattern: Pattern;

struct VertexOutput {
  @builtin(position) position: vec4f,
  @location(0) local: vec2f,
  @location(1) color: vec3f
};

@vertex
fn vertexMain(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> VertexOutput {
  let corners = array<vec2f, 4>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(1,1));
  let local = corners[vertex];
  let angle = pattern.angle + f32(instance) * 6.2831853 / 12.0;
  let radial = vec2f(cos(angle), sin(angle));
  let tangent = vec2f(-radial.y, radial.x);
  let radius = 0.53 + 0.38 * local.x;
#if CUTOUT
  let point = radial * radius + tangent * local.y * 0.119;
#else
  let point = radial * radius + tangent * local.y * radius * 0.145;
#endif
  let colors = array<vec3f, 3>(vec3f(0.09,0.82,0.98),vec3f(0.88,0.98,1),vec3f(1,0.58,0.15));
  return VertexOutput(vec4f(point.x / pattern.aspect, point.y, 0, 1), local, colors[instance % 3u]);
}

@fragment
fn fragmentMain(inputs: VertexOutput) -> @location(0) vec4f {
  var coverage = 1.0;
#if CUTOUT
  let radius = length(inputs.local);
  let alpha = 1.0 - smoothstep(0.74, 0.98, radius);
#if COVERAGE
  coverage = alpha;
#else
  if (alpha < 0.5) { discard; }
#endif
#endif
  return vec4f(inputs.color, coverage);
}
`;

const comparison = {
  name: 'comparison',
  uniformTypes: {divider: 'f32', size: 'vec2<f32>'}
} as const;

const COMPARE_SHADER = /* wgsl */ `
struct Comparison { divider: f32, size: vec2f };
@group(0) @binding(auto) var<uniform> comparison: Comparison;
@group(0) @binding(auto) var leftColor: texture_2d<f32>;
@group(0) @binding(auto) var rightColor: texture_2d<f32>;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let position = inputs.Position.xy / comparison.size;
  let pixel = vec2i(position * vec2f(textureDimensions(leftColor)));
  let color = select(textureLoad(leftColor, pixel, 0), textureLoad(rightColor, pixel, 0),
    position.x >= comparison.divider);
  return vec4f(color.rgb, 1);
}
`;

/** Renders a common grid at low resolution to expose individual resolved pixels. */
export function createAntialiasingRenderer({
  device,
  canvas,
  initialSettings: {cutout},
  requestDraw
}: InlineGPUExampleRendererContext<AntialiasingSettings>): InlineGPUExampleRenderer<AntialiasingSettings> {
  const height = 80;
  const sides = [false, true].map(after => {
    const coverage = cutout && after;
    const color = device.createTexture({
      width: 1,
      height,
      format: 'rgba8unorm',
      usage: Texture.RENDER_ATTACHMENT | Texture.SAMPLE
    });
    const framebuffer = device.createFramebuffer({
      width: 1,
      height,
      samples: cutout || after ? 4 : 1,
      colorAttachments: [color],
      depthStencilAttachment: null
    });
    color.transferOwnershipTo(framebuffer);
    const model = new Model(device, {
      source: PATTERN_SHADER,
      modules: [pattern],
      defines: {CUTOUT: cutout ? 1 : 0, COVERAGE: coverage ? 1 : 0},
      topology: 'triangle-strip',
      vertexCount: 4,
      instanceCount: 12,
      parameters: {depthWriteEnabled: false, sampleAlphaToCoverageEnabled: coverage}
    });
    return {model, framebuffer};
  });
  const present = new ClipSpace(device, {
    source: COMPARE_SHADER,
    modules: [comparison],
    parameters: {depthWriteEnabled: false}
  });
  let divider = 0.5;
  const splitter = new ComparisonSplitter({
    canvas,
    container: canvas.parentElement ?? undefined,
    value: divider,
    label: cutout ? 'Alpha test and alpha-to-coverage' : 'Single sample and 4x MSAA',
    formatValueText: value =>
      Math.round((1 - value) * 100) + (cutout ? '% alpha-to-coverage' : '% 4x MSAA'),
    onChange(value) {
      divider = value;
      requestDraw();
    }
  });
  return {
    draw({angle}, framebuffer, aspect) {
      splitter.updateLayout();
      for (const side of sides) {
        side.framebuffer.resize({width: Math.max(1, Math.round(height * aspect)), height});
        side.model.shaderInputs.setProps({pattern: {angle: (angle * Math.PI) / 180, aspect}});
        side.model.predraw(device.commandEncoder);
        const pass = device.beginRenderPass({
          framebuffer: side.framebuffer,
          clearColor: [0.035, 0.055, 0.1, 1],
          clearDepth: false
        });
        side.model.draw(pass);
        pass.end();
      }
      present.setBindings({
        leftColor: sides[0].framebuffer.colorAttachments[0].texture,
        rightColor: sides[1].framebuffer.colorAttachments[0].texture
      });
      present.shaderInputs.setProps({
        comparison: {divider, size: [framebuffer.width, framebuffer.height]}
      });
      present.predraw(device.commandEncoder);
      const pass = device.beginRenderPass({framebuffer, clearDepth: false});
      present.draw(pass);
      pass.end();
    },
    destroy() {
      splitter.destroy();
      present.destroy();
      for (const {model, framebuffer} of sides) {
        model.destroy();
        framebuffer.destroy();
      }
    }
  };
}
