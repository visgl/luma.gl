# Packages

luma.gl is a collection of composable GPU packages. Start with the primary packages, then add the focused tools and integrations your application needs. Each card links to the relevant package or subpath overview and API reference.

## Primary Packages[​](#primary-packages "Direct link to Primary Packages")

The building blocks for GPU resources, execution graphs, rendering, and shader composition. WebGPU and WebGL2 backends are included in core through their own entry points.

* [![](/next/images/examples/tutorials/hello-cube.jpg)](https://luma.gl/next/docs/packages/core.md)
  ### [@luma.gl/<!-- -->core](https://luma.gl/next/docs/packages/core.md)
  [Portable GPU resources, shader types, and WebGPU and WebGL2 backends.](https://luma.gl/next/docs/packages/core.md)

  [API reference →](https://luma.gl/next/docs/packages/core.md)
* [![](/next/images/examples/experimental/gpu-parquet-constellation.jpg)](https://luma.gl/next/docs/packages/graph.md)
  ### [@luma.gl/<!-- -->graph](https://luma.gl/next/docs/packages/graph.md)
  [Schedule GPU work and compose graph-based processing pipelines.](https://luma.gl/next/docs/packages/graph.md)

  [API reference →](https://luma.gl/next/docs/packages/graph.md)
* [![](/next/images/examples/showcase/instancing.jpg)](https://luma.gl/next/docs/packages/engine.md)
  ### [@luma.gl/<!-- -->engine](https://luma.gl/next/docs/packages/engine.md)
  [Models, geometry, animation, picking, and rendering helpers.](https://luma.gl/next/docs/packages/engine.md)

  [API reference →](https://luma.gl/next/docs/packages/engine.md)
* [![](/next/images/examples/tutorials/shader-modules.jpg)](https://luma.gl/next/docs/packages/shaders.md)
  ### [@luma.gl/<!-- -->shaders](https://luma.gl/next/docs/packages/shaders.md)
  [Compose WGSL and GLSL with reusable shader modules and hooks.](https://luma.gl/next/docs/packages/shaders.md)

  [API reference →](https://luma.gl/next/docs/packages/shaders.md)

## Smaller Packages[​](#smaller-packages "Direct link to Smaller Packages")

Focused packages and optional engine subpaths for text, computation, effects, assets, and data integration. Availability and API maturity vary by entry point; check its overview before adopting it.

* [![](/next/images/examples/experimental/text-space-crawl.jpg)](https://luma.gl/next/docs/packages/engine/text.md)
  ### [@luma.gl/<!-- -->engine/text](https://luma.gl/next/docs/packages/engine/text.md)
  [Experimental](https://luma.gl/next/docs/packages/engine/text.md)

  [Render GPU text with font atlases and reusable layout helpers.](https://luma.gl/next/docs/packages/engine/text.md)

  [API reference →](https://luma.gl/next/docs/packages/engine/text.md)
* [![](/next/images/examples/experimental/gpu-data-analysis.jpg)](https://luma.gl/next/docs/packages/graph/gpu-simple-graph/gpu-evaluation.md)
  ### [@luma.gl/<!-- -->graph/gpu-simple-graph](https://luma.gl/next/docs/packages/graph/gpu-simple-graph/gpu-evaluation.md)
  [GPU data primitives and immediate compute operations without CPU readback.](https://luma.gl/next/docs/packages/graph/gpu-simple-graph/gpu-evaluation.md)

  [API reference →](https://luma.gl/next/docs/packages/graph/gpu-simple-graph/gpu-evaluation.md)
* [![](/next/images/examples/showcase/postprocessing.jpg)](https://luma.gl/next/docs/packages/engine/effects.md)
  ### [@luma.gl/<!-- -->engine/effects](https://luma.gl/next/docs/packages/engine/effects.md)
  [Build post-processing pipelines with composable image and lighting effects.](https://luma.gl/next/docs/packages/engine/effects.md)

  [API reference →](https://luma.gl/next/docs/packages/engine/effects.md)
* [![](/next/images/examples/gltf/asset-studio.jpg)](https://luma.gl/next/docs/packages/engine/gltf.md)
  ### [@luma.gl/<!-- -->engine/gltf](https://luma.gl/next/docs/packages/engine/gltf.md)
  [Load glTF assets, materials, lights, skins, and animations.](https://luma.gl/next/docs/packages/engine/gltf.md)

  [API reference →](https://luma.gl/next/docs/packages/engine/gltf.md)
* [![](/next/images/examples/arrow/arrow-points.jpg)](https://luma.gl/next/docs/packages/graph/arrow.md)
  ### [@luma.gl/<!-- -->graph/arrow](https://luma.gl/next/docs/packages/graph/arrow.md)
  [Experimental](https://luma.gl/next/docs/packages/graph/arrow.md)

  [Convert Arrow vectors, tables and rendering data through optional /arrow subpaths.](https://luma.gl/next/docs/packages/graph/arrow.md)

  [API reference →](https://luma.gl/next/docs/packages/graph/arrow.md)
* [![](/next/images/examples/showcase/gaussian-splats.jpg)](https://luma.gl/next/docs/packages/engine/splats.md)
  ### [@luma.gl/<!-- -->engine/splats](https://luma.gl/next/docs/packages/engine/splats.md)
  [Experimental](https://luma.gl/next/docs/packages/engine/splats.md)

  [Stream, sort, and render Gaussian splat scenes.](https://luma.gl/next/docs/packages/engine/splats.md)

  [API reference →](https://luma.gl/next/docs/packages/engine/splats.md)
* [![](/next/images/examples/tutorials/hello-triangle.jpg)](https://luma.gl/next/docs/packages/core/test-utils.md)
  ### [@luma.gl/<!-- -->core/test-utils](https://luma.gl/next/docs/packages/core/test-utils.md)
  [Create test devices and inspect resource ownership with the null backend.](https://luma.gl/next/docs/packages/core/test-utils.md)

  [API reference →](https://luma.gl/next/docs/packages/core/test-utils.md)

## Exploratory modules[​](#exploratory-modules "Direct link to Exploratory modules")

Explore scene APIs, shader languages, and rendering integrations under active development. These APIs and supported workflows may change.

* [![](/next/images/examples/anari/scenes.jpg)](https://luma.gl/next/docs/packages/anari.md)
  ### [@luma.gl/<!-- -->anari](https://luma.gl/next/docs/packages/anari.md)
  [Exploratory](https://luma.gl/next/docs/packages/anari.md)

  [Describe retained 3D scenes and switch between raster rendering and progressive WebGPU ray tracing.](https://luma.gl/next/docs/packages/anari.md)

  [API reference →](https://luma.gl/next/docs/packages/anari.md)
* [![](/next/images/examples/tutorials/slang-shaders.jpg)](https://luma.gl/next/docs/packages/slang.md)
  ### [@luma.gl/<!-- -->slang](https://luma.gl/next/docs/packages/slang.md)
  [Exploratory](https://luma.gl/next/docs/packages/slang.md)

  [Compile Slang shaders with reflection and typed shader contracts.](https://luma.gl/next/docs/packages/slang.md)

  [API reference →](https://luma.gl/next/docs/packages/slang.md)
* [![](/next/images/examples/experimental/three.jpg)](https://luma.gl/next/docs/packages/three.md)
  ### [@luma.gl/<!-- -->three](https://luma.gl/next/docs/packages/three.md)
  [Exploratory](https://luma.gl/next/docs/packages/three.md)

  [Combine luma.gl GPU workflows with Three.js scenes and renderers.](https://luma.gl/next/docs/packages/three.md)

  [API reference →](https://luma.gl/next/docs/packages/three.md)

See the [package reference](https://luma.gl/next/docs/packages/reference.md) for an import map. For a first application, follow [Getting Started](https://luma.gl/next/docs/getting-started.md). For conceptual walkthroughs, browse the [API Guide](https://luma.gl/next/docs/api-guide.md).
