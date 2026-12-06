# Experimental modules

<!-- -->

## Overview[​](#overview "Direct link to Overview")

`@luma.gl/experimental` has been removed. Its APIs now live in ANARI, Engine experimental subpaths, and Graph experimental subpaths. These modules let the project validate new GPU architecture, analytics, rendering, and simulation contracts before they are considered for stable packages.

Experimental APIsWebGPU features available

Use the matching public package and explicit subpath for each API. Public scene renderers and their lighting, shadow, and transparency helpers now live in `@luma.gl/anari`. Engine exposes [controls](https://luma.gl/next/docs/packages/engine/api.md), [materials](https://luma.gl/next/docs/packages/engine/materials.md), [WebXR](https://luma.gl/next/docs/packages/engine/webxr.md), and [HTML textures](https://luma.gl/next/docs/api-guide/gpu/html-in-canvas.md). Simulation code lives under `@luma.gl/graph/gpu-simulation`.

## When to use it[​](#when-to-use-it "Direct link to When to use it")

Use an experimental module when its current contract fits your application and you can absorb changes between releases. Prefer Core, Engine, Shaders, or another stable package when they already provide the required capability.

## Live example[​](#live-example "Direct link to Live example")

This explicitly activated example compares A-buffer, weighted-blended, and ordinary alpha blending on the same scene. It demonstrates how an experimental renderer can still compose with stable Engine models and Shaders passes.

Order-independent Transparency

InfoSource

Mobile quality

GitHub

```
// Loading source…
```

0.0

<!-- -->

s

Scroll to move the page

## Module catalog[​](#module-catalog "Direct link to Module catalog")

### GPU Core and GPU analytics[​](#gpu-core-and-gpu-analytics "Direct link to GPU Core and GPU analytics")

| Module                                                                                                            | Use it for                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [`@luma.gl/graph/api`](https://luma.gl/next/docs/packages/graph/api/gpu-data.md)                             | Primitive GPU chunks, views, vectors, constants, memory formats, and basic layout helpers.                          |
| [`@luma.gl/graph/api`](https://luma.gl/next/docs/packages/graph/api/tables.md)                               | GPU record batches, tables, schemas, bindings, computations, and generic table planners.                            |
| [`@luma.gl/graph/api`](https://luma.gl/next/docs/packages/graph/gpu-primitives.md)                           | Schedule reusable GPU algorithms, validate resource dependencies, reuse transient storage, and drive indirect work. |
| [`@luma.gl/graph/gpu-graph-algorithms`](https://luma.gl/next/docs/packages/graph/gpu-graph-algorithms.md)    | GPU-resident topology, traversal, connectivity, ranking, community, and layout algorithms.                          |
| [GPU Raster](https://luma.gl/next/docs/packages/graph/gpu-raster.md)                                         | Validity-aware raster overviews, statistics, filters, morphology, contours, and bounded residency.                  |
| [GPU Volume Algorithms](https://luma.gl/next/docs/packages/graph/gpu-volume.md)                              | CuCIM-inspired dense 3D volume thresholding, morphology, connected components, and region measurements.             |
| [GPU Project](https://luma.gl/next/docs/packages/graph/gpu-project.md)                                       | Adaptive high-precision coordinate projection on WebGPU.                                                            |
| [GPU DGGS cells](https://luma.gl/next/docs/packages/graph/gpu-dggs.md)                                       | H3 and A5 cell-center decoding for GPU-resident split-uint64 indexes.                                               |
| [GPU Trace](https://luma.gl/next/docs/packages/graph/gpu-trace.md)                                           | Large GPU-resident trace scenes, interaction, aggregation, temporal indexing, comparison, and causal analysis.      |
| [GPU Dataframe](https://luma.gl/next/docs/packages/graph/gpu-dataframe.md)                                   | Immutable GPU-resident dataframe expressions, grouping, aggregation, sorting, indexes, and joins.                   |
| [GPU SQL](https://luma.gl/next/docs/packages/graph/gpu-sql/query-api.md)                                     | Bounded SQL planning over registered GPU Dataframe inputs.                                                          |
| [GPU Crossfilter](https://luma.gl/next/docs/packages/graph/gpu-crossfilter.md)                               | Linked GPU filtering, histograms, aggregates, and rendering masks.                                                  |
| [Geospatial kernels](https://luma.gl/next/docs/packages/graph/gpu-geospatial.md)                             | Projection, distance, point-in-polygon, nearest-feature, and spatial-query operations.                              |
| [Scientific flow tracing](https://luma.gl/next/docs/packages/graph/gpu-simulation/scientific-flow-tracer.md) | Adaptive 2D advection, explicit particle stopping and bounded GPU trajectory history.                               |

### Rendering moved to ANARI[​](#rendering-moved-to-anari "Direct link to Rendering moved to ANARI")

The following APIs are owned by `@luma.gl/anari`.

| Module                                                                                                | Use it for                                                                       |
| ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [SceneRenderer](https://luma.gl/next/docs/packages/anari/api/scene-renderer.md)                  | Retained physically based forward rendering on WebGPU and WebGL 2.               |
| [DeferredSceneRenderer](https://luma.gl/next/docs/packages/anari/api/deferred-scene-renderer.md) | G-buffer-based opaque lighting with forward fallbacks for unsupported materials. |
| [PBR environments](https://luma.gl/next/docs/packages/anari/api/pbr-environment.md)              | Diffuse irradiance, prefiltered specular cubemaps, and BRDF lookup textures.     |
| [GBuffer](https://luma.gl/next/docs/packages/anari/api/g-buffer.md)                              | Standard scene color, normal, roughness, velocity, and depth attachments.        |
| [Selection outlines](https://luma.gl/next/docs/packages/anari/api/selection-outline.md)          | Visible placement boundaries from exact integer ID textures.                     |
| [Deferred lighting](https://luma.gl/next/docs/packages/anari/api/deferred-lighting.md)           | Fullscreen lighting from G-buffer material targets.                              |
| [Clustered lighting](https://luma.gl/next/docs/packages/anari/api/clustered-lighting.md)         | Compute-binned local lights for deferred shading.                                |
| [Shadow maps](https://luma.gl/next/docs/packages/anari/api/shadow-map-renderer.md)               | Cascaded, spot-array, and point cube-array shadows with PCSS filtering.          |

### Materials and transparency[​](#materials-and-transparency "Direct link to Materials and transparency")

| Module                                                                                                    | Use it for                                                               |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [A-buffer renderer](https://luma.gl/next/docs/packages/anari/api/a-buffer-renderer.md)               | Accurate bounded per-pixel fragment storage, sorting, and compositing.   |
| [Weighted blended OIT](https://luma.gl/next/docs/packages/anari/api/wboit-renderer.md)               | Portable approximate order-independent transparency without sorting.     |
| [Glass material](https://luma.gl/next/docs/packages/engine/materials/glass-material.md)              | Screen-space refraction, Fresnel reflection, dispersion, and absorption. |
| [Reflective material](https://luma.gl/next/docs/packages/engine/materials/reflective-material.md)    | Lightweight glossy environment reflection.                               |
| [Spectral caustics](https://luma.gl/next/docs/packages/anari/api/spectral-caustics-renderer.md)      | Geometry-derived multi-wavelength planar caustic lighting.               |
| [Comparison splitter](https://luma.gl/next/docs/packages/engine/api/controls/comparison-splitter.md) | Accessible before-and-after canvas comparisons.                          |

### Simulation and immersive input[​](#simulation-and-immersive-input "Direct link to Simulation and immersive input")

| Module                                                                                                        | Use it for                                                     |
| ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| [MLS-MPM fluid](https://luma.gl/next/docs/packages/graph/gpu-simulation/mls-mpm-fluid-simulation.md)     | Fixed-capacity two-dimensional particle/grid fluid simulation. |
| [Spectral ocean](https://luma.gl/next/docs/packages/graph/gpu-simulation/spectral-ocean-simulation.md)   | Deterministic FFT-based ocean displacement and foam.           |
| [Volumetric fire](https://luma.gl/next/docs/packages/graph/gpu-simulation/volumetric-fire-simulation.md) | GPU-resident volumetric combustion and rendering.              |
| [WebXR](https://luma.gl/next/docs/packages/engine/webxr.md)                                              | Experimental WebGPU/WebGL session, frame, and camera helpers.  |

## Core concepts[​](#core-concepts "Direct link to Core concepts")

Experimental modules follow the same ownership model as the rest of luma.gl: callers own the frame loop and command submission unless a reference explicitly says otherwise. GPU Core contributors declare work but do not submit it. Renderer and simulation references state which resources they own, borrow, cache, or expose.

Use [Terminology](https://luma.gl/next/docs/terminology.md) for resource, ownership, binding, pipeline, pass, submission, data hazard, indirect work, and GPU residency terminology.

## Limits and compatibility[​](#limits-and-compatibility "Direct link to Limits and compatibility")

Experimental APIs may change or be removed without the compatibility guarantees of stable packages. Many GPU Core and simulation modules require WebGPU; individual references state backend, feature, capacity, and memory requirements. Treat benchmark results as workload- and adapter- specific rather than universal performance claims.

## Related modules[​](#related-modules "Direct link to Related modules")

* [Choosing a luma.gl API layer](https://luma.gl/next/docs/api-guide.md)
* [Core API](https://luma.gl/next/docs/packages/core.md)
* [Engine API](https://luma.gl/next/docs/packages/engine.md)
* [Shaders API](https://luma.gl/next/docs/packages/shaders.md)
* [Effects API](https://luma.gl/next/docs/packages/engine/effects.md)

[`DepthTextureCopy`](https://luma.gl/next/docs/packages/anari/api/depth-texture-copy.md) transfers projected ray depth to a render attachment for raster overlays.

[`getRayTracingQualityPreset`](https://luma.gl/next/docs/packages/anari/api/ray-tracing-quality-presets.md) supplies interactive and still settings without changing camera or sampling seed.

[Spherical flow transport](https://luma.gl/next/docs/packages/graph/gpu-simulation/spherical-flow-graph.md) provides dense global Cartesian-vector sampling and pole-crossing RK2/RK4 with stable particle slots. [Adaptive spherical tracing](https://luma.gl/next/docs/packages/graph/gpu-simulation/spherical-flow-tracer.md) adds bounded RK45 with physical local-error control.
