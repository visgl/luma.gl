// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Texture} from '@luma.gl/core/api';
import {ClipSpace, ComparisonSplitter, Model, OrbitControls} from '@luma.gl/engine/api';
import {ABufferRenderer, WBOITRenderer, aBufferPlugin, wboitPlugin} from '@luma.gl/anari/api';
import {Matrix4, radians} from '@math.gl/core/matrix';
import type {InlineGPUExampleRenderer, InlineGPUExampleRendererContext} from './inline-gpu-example';
import {bindInlineOrbitControls} from './inline-orbit-controls';
import type {TransparencySettings} from './transparency-inline-example';

const discs = {
  name: 'discs',
  uniformTypes: {
    viewProjection: 'mat4x4<f32>',
    order: 'vec3<u32>',
    opacity: 'f32'
  }
} as const;

// Parallel discs isolate draw order. Intersecting discs show where center sorting fails.
const DISC_SHADER = /* wgsl */ `
struct DiscUniforms {
  viewProjection: mat4x4f,
  order: vec3u,
  opacity: f32
};
@group(0) @binding(auto) var<uniform> discs: DiscUniforms;

struct FragmentInputs {
  @builtin(position) Position: vec4f,
  @location(0) local: vec2f,
  @location(1) color: vec3f
};

@vertex
fn vertexMain(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> FragmentInputs {
  let corners = array<vec2f, 4>(vec2f(-1,-1), vec2f(1,-1), vec2f(-1,1), vec2f(1,1));
  let local = corners[vertex];
  let index = discs.order[instance];
#if PARALLEL
  let depth = (f32(index) - 1.0) * 0.55;
  let position = discs.viewProjection * vec4f(local, depth, 1);
  let red = vec3f(1.0,0.21,0.32);
  let blue = vec3f(0.03,0.73,1.0);
#if INSTANCE_ORDER
  let color = array<vec3f, 3>(vec3f(1.0,0.72,0.08), blue, red)[index];
#else
  let color = select(red, blue, index == 1u);
#endif
  return FragmentInputs(position, local, color);
#else
  let centers = array<vec3f, 3>(vec3f(0.22,0,0), vec3f(0,0.22,0), vec3f(0,0,0.22));
  let offsets = array<vec3f, 3>(vec3f(0,local), vec3f(local.x,0,local.y), vec3f(local,0));
  let colors = array<vec3f, 3>(vec3f(1.0,0.21,0.32), vec3f(1.0,0.72,0.08), vec3f(0.03,0.73,1.0));
  let position = discs.viewProjection * vec4f(centers[index] + offsets[index], 1);
  return FragmentInputs(position, local, colors[index]);
#endif
}

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let radius = length(inputs.local);
  let edge = max(fwidth(radius), 0.0001);
  let coverage = 1.0 - smoothstep(1.0 - edge, 1.0, radius);
  if (coverage == 0.0) { discard; }
  let rim = smoothstep(1.0 - 3.0 * edge, 1.0 - edge, radius);
  let color = vec4f(mix(inputs.color, vec3f(1), 0.65 * rim), coverage * discs.opacity);
#if A_BUFFER
  return aBuffer_captureStraightColor(color, inputs.Position);
#else
#if WEIGHTED
  return wboit_captureStraightColor(color, inputs.Position);
#else
  return color;
#endif
#endif
}
`;

const comparison = {
  name: 'comparison',
  uniformTypes: {divider: 'f32'}
} as const;

const COMPARISON_SHADER = /* wgsl */ `
struct ComparisonUniforms { divider: f32 };
@group(0) @binding(auto) var<uniform> comparison: ComparisonUniforms;
@group(0) @binding(auto) var leftColor: texture_2d<f32>;
@group(0) @binding(auto) var rightColor: texture_2d<f32>;

@fragment
fn fragmentMain(inputs: FragmentInputs) -> @location(0) vec4f {
  let pixel = vec2i(inputs.Position.xy);
  if (inputs.Position.x < comparison.divider) {
    return textureLoad(leftColor, pixel, 0);
  }
  return textureLoad(rightColor, pixel, 0);
}
`;

/** Renders both transparency methods at full resolution with one orbit camera. */
export function createTransparencyRenderer({
  device,
  canvas,
  requestDraw,
  initialSettings
}: InlineGPUExampleRendererContext<TransparencySettings>): InlineGPUExampleRenderer<TransparencySettings> {
  const instances = initialSettings.method === 'instances';
  const material = initialSettings.method === 'material';
  const compareABuffer = initialSettings.method === 'weighted';
  const orbit = new OrbitControls(canvas, {
    yaw: instances ? -0.52 : 0.78,
    pitch: material ? 0.18 : 0.52,
    distance: 3.4,
    minDistance: 1.7,
    maxDistance: 7,
    wheelZoomRequiresModifier: true
  });
  const releaseOrbit = bindInlineOrbitControls(canvas, orbit, requestDraw);
  let split = 0.5;
  const splitter = new ComparisonSplitter({
    canvas,
    container: canvas.parentElement ?? undefined,
    value: split,
    label: {
      instances: 'Unsorted and depth-sorted instances',
      material: 'Material order and depth order',
      weighted: 'Weighted blending and A-buffer',
      sorted: 'Sorted alpha and weighted blending'
    }[initialSettings.method],
    formatValueText: value =>
      Math.round((1 - value) * 100) +
      (material || instances
        ? '% depth order'
        : compareABuffer
          ? '% A-buffer'
          : '% weighted blending'),
    onChange(value) {
      split = value;
      requestDraw();
    }
  });

  const geometry = {
    source: DISC_SHADER,
    vertexCount: 4,
    instanceCount: 3,
    topology: 'triangle-strip' as const,
    modules: [discs]
  };
  const alphaParameters = {
    depthWriteEnabled: false,
    blend: true,
    blendColorSrcFactor: 'src-alpha',
    blendColorDstFactor: 'one-minus-src-alpha',
    blendAlphaSrcFactor: 'one',
    blendAlphaDstFactor: 'one-minus-src-alpha'
  } as const;

  function getViewProjection(eye: ReturnType<OrbitControls['getEyePosition']>, aspect: number) {
    return new Matrix4()
      .perspective({fovy: radians(42), aspect, near: 0.1, far: 20})
      .multiplyRight(new Matrix4().lookAt({eye, center: [0, 0, 0], up: orbit.getUpDirection()}));
  }

  if (material || instances) {
    // Separate uniform buffers let both orders share a single render pass.
    const props = {
      ...geometry,
      defines: {PARALLEL: 1, INSTANCE_ORDER: instances ? 1 : 0, A_BUFFER: 0, WEIGHTED: 0},
      parameters: alphaParameters
    };
    const leftModel = new Model(device, props);
    const sorted = new Model(device, props);
    return {
      draw({opacity}, framebuffer, aspect) {
        splitter.updateLayout();
        const {width, height} = framebuffer;
        const divider = Math.round(split * width);
        const eye = orbit.getEyePosition();
        const viewProjection = getViewProjection(eye, aspect);
        // The centers lie along Z, so their camera depths differ only by the Z projection.
        const depth = [eye[2], 0, -eye[2]];
        const unsorted = [2, 0, 1];
        const order = [...unsorted].sort((first, second) => depth[second] - depth[first]);
        const [far, middle, near] = order;
        leftModel.shaderInputs.setProps({
          discs: {viewProjection, opacity, order: instances ? unsorted : [far, near, middle]}
        });
        sorted.shaderInputs.setProps({discs: {viewProjection, opacity, order}});
        leftModel.predraw(device.commandEncoder);
        sorted.predraw(device.commandEncoder);
        const pass = device.beginRenderPass({
          framebuffer,
          clearColor: [0.035, 0.055, 0.1, 1],
          clearDepth: 1
        });
        if (divider > 0) {
          pass.setParameters({scissorRect: [0, 0, divider, height]});
          leftModel.draw(pass);
        }
        if (divider < width) {
          pass.setParameters({scissorRect: [divider, 0, width - divider, height]});
          sorted.draw(pass);
        }
        pass.end();
      },
      destroy() {
        splitter.destroy();
        releaseOrbit();
        leftModel.destroy();
        sorted.destroy();
      }
    };
  }

  const color = device.createTexture({
    width: 1,
    height: 1,
    format: 'rgba8unorm',
    usage: Texture.SAMPLE | Texture.RENDER
  });
  const background = device.createFramebuffer({
    width: 1,
    height: 1,
    colorAttachments: [color],
    depthStencilAttachment: 'depth24plus'
  });
  color.transferOwnershipTo(background);
  const approximate = new WBOITRenderer(device);
  const weightedModel = new Model(device, {
    ...geometry,
    defines: {PARALLEL: 0, A_BUFFER: 0, WEIGHTED: 1},
    plugins: [wboitPlugin]
  });
  const exact = compareABuffer
    ? new ABufferRenderer(device, {averageFragmentsPerPixel: 3, maxFragmentsPerPixel: 3})
    : null;
  const referenceModel = new Model(device, {
    ...geometry,
    defines: {PARALLEL: 0, A_BUFFER: exact ? 1 : 0, WEIGHTED: 0},
    plugins: exact ? [aBufferPlugin] : [],
    parameters: exact ? ABufferRenderer.captureParameters : alphaParameters
  });
  const present = new ClipSpace(device, {
    source: COMPARISON_SHADER,
    modules: [comparison],
    parameters: {depthWriteEnabled: false}
  });

  return {
    draw({opacity}, framebuffer, aspect) {
      splitter.updateLayout();
      const {width, height} = framebuffer;
      background.resize({width, height});
      const sourceTexture = background.colorAttachments[0].texture;
      device
        .beginRenderPass({
          framebuffer: background,
          clearColor: [0.035, 0.055, 0.1, 1],
          clearDepth: 1
        })
        .end();
      const eye = orbit.getEyePosition();
      const viewProjection = getViewProjection(eye, aspect);
      // Equal offsets along X, Y and Z make the eye components proportional to projected center depth.
      const order = [0, 1, 2].sort((first, second) => eye[first] - eye[second]);
      const uniforms = {viewProjection, order, opacity};
      const weightedColor = approximate.render({
        sourceTexture,
        // The scene contains only transparent surfaces.
        drawOpaqueDepth() {},
        prepareTranslucent({commandEncoder, shaderModuleProps, captureParameters}) {
          weightedModel.shaderInputs.setProps({discs: uniforms, wboit: shaderModuleProps});
          weightedModel.setParameters(captureParameters);
          weightedModel.predraw(commandEncoder);
        },
        drawTranslucent: pass => weightedModel.draw(pass)
      });
      if (exact) {
        const rightColor = exact.render({
          sourceTexture,
          opaqueDepthTexture: background.depthStencilAttachment!,
          prepareTranslucent({commandEncoder, shaderModuleProps}) {
            referenceModel.shaderInputs.setProps({discs: uniforms, aBuffer: shaderModuleProps});
            referenceModel.predraw(commandEncoder);
          },
          drawTranslucent: pass => referenceModel.draw(pass)
        });
        present.setBindings({leftColor: weightedColor, rightColor});
      } else {
        referenceModel.shaderInputs.setProps({discs: uniforms});
        referenceModel.predraw(device.commandEncoder);
        const pass = device.beginRenderPass({
          framebuffer: background,
          clearColor: false,
          clearDepth: false
        });
        referenceModel.draw(pass);
        pass.end();
        present.setBindings({leftColor: sourceTexture, rightColor: weightedColor});
      }
      present.shaderInputs.setProps({comparison: {divider: split * width}});
      present.predraw(device.commandEncoder);
      const pass = device.beginRenderPass({framebuffer, clearDepth: false});
      present.draw(pass);
      pass.end();
    },
    destroy() {
      splitter.destroy();
      releaseOrbit();
      present.destroy();
      weightedModel.destroy();
      referenceModel.destroy();
      approximate.destroy();
      exact?.destroy();
      background.destroy();
    }
  };
}
