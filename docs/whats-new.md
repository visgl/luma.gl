# News

## Upcoming

- [Device creation](./packages/core/api/luma.md#lumacreatedevice) accepts `disabledFeatures` to
  test fallback paths. WebGL polls for completion by default when creating pipelines asynchronously
  on browsers with `KHR_parallel_shader_compile`.

- [CanvasContext](./packages/core/api/canvas-context.md) picks up canvas resizes made by
  other renderers between frames. Attached WebGL overlays no longer need to forward
  the host's dimensions on every frame. `getCurrentFramebuffer()` now returns `null` for an empty target.
  [Framebuffer.getViewport()](./packages/core/api/resources/framebuffer.md) returns the full viewport for restoring it after drawing into a subregion.

- WebGPU mipmap generation writes up to four levels in each compute dispatch for 2D textures
  with power-of-two sizes, `Texture.STORAGE` usage and a filterable storage format. Other textures
  keep the render path, which now reuses its pipelines and submits once for each texture.
  See [Mipmaps](/docs/api-guide/gpu/gpu-textures#filter-and-mip-level-settings).

- [Persistent GPU Graph executables](./packages/graph/api/gpu-graph-executable.md) retain output
  storage and a compiled schedule across frames. Update scalars, rebind compatible resources
  and record computation and drawing in one submission.

## Version 10.0

- **Compose computations on the GPU.** Connect operations through named inputs and outputs, branch or loop on GPU values, and reuse a compiled graph with new data. [GPU Graph](./packages/graph/README.md) includes operations for vector and table analytics, geometry, and simulation.
- **Build rendering effects from passes.** Describe the textures and passes an effect needs, then apply it with an `EffectRenderer`. The [effects guide](./api-guide/engine/declarative-effects.md) shows how to compose built-in and custom effects.
- **Share shader functionality across backends.** The [Shaders package](./packages/shaders/README.md) provides WGSL and GLSL assemblers, reusable modules, and plugins for application shaders.
- **Animate glTF scenes on the GPU.** Scenegraphs can sample baked transforms, skinning, and morph animations on the GPU. See [GPU animation](./packages/engine/api/animation/scenegraph-gpu-animation.md).

Moving from v9? See [Upgrading](./upgrade-guide.md#upgrading-to-v100).

## Version 9.4

Expanded GPU computation, text rendering, and scene and shader tools.

## Version 9.3

Expanded WebGPU coverage and standardized shader types and layouts.

## Version 9.2

Improved WebGPU rendering, shader assembly, and engine integration.

## Version 9.1

Expanded device and resource APIs and added more WebGPU support.

## Version 9.0

Introduced a device API spanning WebGL2 and WebGPU. See the
[archived v9 Porting Guide](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/porting-guide.md) for the architecture changes.

## Versions 8 and earlier

Older release notes are available in the [v9.4.2 archive](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md).

[v8.5](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-85) · [v8.4](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-84) · [v8.3](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-83) · [v8.1](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-81) · [v8.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-80) · [v7.3](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-73) · [v7.2](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-72) · [v7.1](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-71) · [v7.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-70) · [v6.4](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-64) · [v6.3](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-63) · [v6.2](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-62) · [v6.1](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-61) · [v6.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-60) · [v5.3](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-53) · [v5.2](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-52) · [v5.1](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-51) · [v5.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-50) · [v4.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-40) · [v3.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-30) · [v2.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-20) · [v1.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-whats-new.md#version-10)

See the [changelog](https://github.com/visgl/luma.gl/blob/master/CHANGELOG.md) for release-by-release details.
