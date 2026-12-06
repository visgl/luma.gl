---
title: Experimental modules
description: A catalog of incubating luma.gl renderers, GPU algorithms, simulations, and WebXR helpers.
---

import {ExperimentalDocsTabs} from '@site/src/components/docs/experimental-docs-tabs';
import {DocumentationBadge, DocumentationBadges} from '@site/src/components/docs/documentation-badges';
import {OITExample} from '@site/src/examples';

# Experimental modules

<ExperimentalDocsTabs active="overview" />

## Overview

`@luma.gl/experimental` has been removed. Its APIs now live in ANARI, Engine experimental subpaths, and Graph experimental subpaths. These modules let the
project validate new GPU architecture, analytics, rendering, and simulation contracts before they
are considered for stable packages.

<DocumentationBadges>
  <DocumentationBadge tone="experimental">Experimental APIs</DocumentationBadge>
  <DocumentationBadge tone="webgpu">WebGPU features available</DocumentationBadge>
</DocumentationBadges>

Use the matching public package and explicit subpath for each API. Public scene renderers and their lighting, shadow, and transparency helpers now live in `@luma.gl/anari`. Engine exposes [controls](/docs/packages/engine/api), [materials](/docs/packages/engine/materials), [WebXR](/docs/packages/engine/webxr), and [HTML textures](/docs/api-guide/gpu/html-in-canvas). Simulation code lives under `@luma.gl/graph/gpu-simulation`.

## When to use it

Use an experimental module when its current contract fits your application and you can absorb
changes between releases. Prefer Core, Engine, Shaders, or another stable package when they
already provide the required capability.

## Live example

This explicitly activated example compares A-buffer, weighted-blended, and ordinary alpha
blending on the same scene. It demonstrates how an experimental renderer can still compose with
stable Engine models and Shaders passes.

<OITExample embedded showStats={false} />

## Module catalog

### GPU Core and GPU analytics

| Module | Use it for |
| --- | --- |
| [`@luma.gl/graph/api`](/docs/packages/graph/api/gpu-data) | Primitive GPU chunks, views, vectors, constants, memory formats, and basic layout helpers. |
| [`@luma.gl/graph/api`](/docs/packages/graph/api/tables) | GPU record batches, tables, schemas, bindings, computations, and generic table planners. |
| [`@luma.gl/graph/api`](/docs/packages/graph/gpu-primitives) | Schedule reusable GPU algorithms, validate resource dependencies, reuse transient storage, and drive indirect work. |
| [`@luma.gl/graph/gpu-graph-algorithms`](/docs/packages/graph/gpu-graph-algorithms) | GPU-resident topology, traversal, connectivity, ranking, community, and layout algorithms. |
| [GPU Raster](/docs/packages/graph/gpu-raster) | Validity-aware raster overviews, statistics, filters, morphology, contours, and bounded residency. |
| [GPU Volume Algorithms](/docs/packages/graph/gpu-volume) | CuCIM-inspired dense 3D volume thresholding, morphology, connected components, and region measurements. |
| [GPU Project](/docs/packages/graph/gpu-project) | Adaptive high-precision coordinate projection on WebGPU. |
| [GPU DGGS cells](/docs/packages/graph/gpu-dggs) | H3 and A5 cell-center decoding for GPU-resident split-uint64 indexes. |
| [GPU Trace](/docs/packages/graph/gpu-trace) | Large GPU-resident trace scenes, interaction, aggregation, temporal indexing, comparison, and causal analysis. |
| [GPU Dataframe](/docs/packages/graph/gpu-dataframe) | Immutable GPU-resident dataframe expressions, grouping, aggregation, sorting, indexes, and joins. |
| [GPU SQL](/docs/packages/graph/gpu-sql/query-api) | Bounded SQL planning over registered GPU Dataframe inputs. |
| [GPU Crossfilter](/docs/packages/graph/gpu-crossfilter) | Linked GPU filtering, histograms, aggregates, and rendering masks. |
| [Geospatial kernels](/docs/packages/graph/gpu-geospatial) | Projection, distance, point-in-polygon, nearest-feature, and spatial-query operations. |
| [Scientific flow tracing](/docs/packages/graph/gpu-simulation/scientific-flow-tracer) | Adaptive 2D advection, explicit particle stopping and bounded GPU trajectory history. |

### Rendering moved to ANARI

The following APIs are owned by `@luma.gl/anari`.

| Module | Use it for |
| --- | --- |
| [SceneRenderer](/docs/packages/anari/api/scene-renderer) | Retained physically based forward rendering on WebGPU and WebGL 2. |
| [DeferredSceneRenderer](/docs/packages/anari/api/deferred-scene-renderer) | G-buffer-based opaque lighting with forward fallbacks for unsupported materials. |
| [PBR environments](/docs/packages/anari/api/pbr-environment) | Diffuse irradiance, prefiltered specular cubemaps, and BRDF lookup textures. |
| [GBuffer](/docs/packages/anari/api/g-buffer) | Standard scene color, normal, roughness, velocity, and depth attachments. |
| [Selection outlines](/docs/packages/anari/api/selection-outline) | Visible placement boundaries from exact integer ID textures. |
| [Deferred lighting](/docs/packages/anari/api/deferred-lighting) | Fullscreen lighting from G-buffer material targets. |
| [Clustered lighting](/docs/packages/anari/api/clustered-lighting) | Compute-binned local lights for deferred shading. |
| [Shadow maps](/docs/packages/anari/api/shadow-map-renderer) | Cascaded, spot-array, and point cube-array shadows with PCSS filtering. |

### Materials and transparency

| Module | Use it for |
| --- | --- |
| [A-buffer renderer](/docs/packages/anari/api/a-buffer-renderer) | Accurate bounded per-pixel fragment storage, sorting, and compositing. |
| [Weighted blended OIT](/docs/packages/anari/api/wboit-renderer) | Portable approximate order-independent transparency without sorting. |
| [Glass material](/docs/packages/engine/materials/glass-material) | Screen-space refraction, Fresnel reflection, dispersion, and absorption. |
| [Reflective material](/docs/packages/engine/materials/reflective-material) | Lightweight glossy environment reflection. |
| [Spectral caustics](/docs/packages/anari/api/spectral-caustics-renderer) | Geometry-derived multi-wavelength planar caustic lighting. |
| [Comparison splitter](/docs/packages/engine/api/controls/comparison-splitter) | Accessible before-and-after canvas comparisons. |

### Simulation and immersive input

| Module | Use it for |
| --- | --- |
| [MLS-MPM fluid](/docs/packages/graph/gpu-simulation/mls-mpm-fluid-simulation) | Fixed-capacity two-dimensional particle/grid fluid simulation. |
| [Spectral ocean](/docs/packages/graph/gpu-simulation/spectral-ocean-simulation) | Deterministic FFT-based ocean displacement and foam. |
| [Volumetric fire](/docs/packages/graph/gpu-simulation/volumetric-fire-simulation) | GPU-resident volumetric combustion and rendering. |
| [WebXR](/docs/packages/engine/webxr) | Experimental WebGPU/WebGL session, frame, and camera helpers. |

## Core concepts

Experimental modules follow the same ownership model as the rest of luma.gl: callers own the frame
loop and command submission unless a reference explicitly says otherwise. GPU Core contributors
declare work but do not submit it. Renderer and simulation references state which resources they
own, borrow, cache, or expose.

Use [Terminology](/docs/terminology) for resource, ownership, binding, pipeline, pass,
submission, data hazard, indirect work, and GPU residency terminology.

## Limits and compatibility

Experimental APIs may change or be removed without the compatibility guarantees of stable
packages. Many GPU Core and simulation modules require WebGPU; individual references state backend,
feature, capacity, and memory requirements. Treat benchmark results as workload- and adapter-
specific rather than universal performance claims.

## Related modules

- [Choosing a luma.gl API layer](/docs/api-guide)
- [Core API](/docs/packages/core)
- [Engine API](/docs/packages/engine)
- [Shaders API](/docs/packages/shaders)
- [Effects API](/docs/packages/engine/effects)

[`DepthTextureCopy`](../anari/api/depth-texture-copy.md) transfers projected ray depth to a render attachment for raster overlays.

[`getRayTracingQualityPreset`](../anari/api/ray-tracing-quality-presets.md) supplies interactive and still settings without changing camera or sampling seed.

[Spherical flow transport](/docs/packages/graph/gpu-simulation/spherical-flow-graph) provides dense global Cartesian-vector sampling and pole-crossing RK2/RK4 with stable particle slots. [Adaptive spherical tracing](/docs/packages/graph/gpu-simulation/spherical-flow-tracer) adds bounded RK45 with physical local-error control.
