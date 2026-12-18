import {ShadersDocsTabs} from '@site/src/components/docs/shaders-docs-tabs';

# Overview

<ShadersDocsTabs group="starting" active="shaders-guide" />

A **shader** is a program that runs on the GPU. A vertex shader can place a triangle on the screen, and a fragment shader can give it a color. Write WGSL for WebGPU or GLSL for WebGL 2.

## Reuse shader code

A **shader module** packages a calculation and the inputs it needs. Try [Shader Modules](/docs/tutorials/shader-modules) to see two shapes share a color function while keeping different colors. Then use [Shader Injection](/docs/tutorials/shader-injection) to change where each shape appears.

For a complete lighting example, follow the [Lighting tutorial](/docs/tutorials/lighting). To attach an optional feature to an existing model, try [Shader Plugins](/docs/tutorials/shader-plugins).

## Find a guide or reference

The [shaders package](/docs/packages/shaders) provides the building blocks for assembling a program. Use this table to find the API for a particular task.

| Question | Guide page | Main reference pages |
| --- | --- | --- |
| How does luma.gl combine application source with reusable shader code? | [Shader Assembly](/docs/api-guide/shaders/shader-assembly) | [`ShaderAssembler`](/docs/packages/shaders/api/shader-assembler), [`ShaderModule`](/docs/packages/shaders/api/shader-module), [`ShaderPlugin`](/docs/packages/shaders/api/shader-plugin) |
| How do I let optional features customize a base shader without copying it? | [Shader Injection](/docs/api-guide/shaders/shader-injection) | [`ShaderPlugin`](/docs/packages/shaders/api/shader-plugin), [`ShaderAssembler`](/docs/packages/shaders/api/shader-assembler) |
| How do I keep one rendering feature available on WebGPU and WebGL 2? | [Writing Portable Shaders](/docs/api-guide/shaders/writing-portable-shaders) | [`Model`](/docs/packages/engine/api/model), [`WGSL Support`](/docs/api-guide/shaders/wgsl-bindings) |
| How do I preserve more than `f32` precision across WebGPU and WebGL 2? | [GPU Floating-Point Precision Techniques](/docs/api-guide/shaders/gpu-floating-point-precision) | [`fp64`](/docs/packages/shaders/modules/fp64), [`fp64arithmetic`](/docs/packages/shaders/modules/fp64-arithmetic) |

Related reference topics:

- [Core Shader Types](/docs/packages/core/shadertypes) defines the
  descriptors used by `ShaderModule.uniformTypes`.
- [Shader Inputs](/docs/api-guide/engine/shader-inputs) explains the engine-side
  bridge from module props to uniform buffers and bindings.
- [Bind Groups and Bindings](/docs/api-guide/gpu/gpu-bindings) explains named
  shader resources and logical bind groups.
