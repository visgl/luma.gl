# Upgrading

## Drawing buffer size fields[​](#drawing-buffer-size-fields "Direct link to Drawing buffer size fields")

`CanvasContext` and `PresentationContext` expose `drawingBufferWidth` and `drawingBufferHeight` as accessors. Reading them returns the same value as `getDrawingBufferSize()`.

Since v10.0.6, assigning them requests a resize. Before, assigning one changed what `getDrawingBufferSize()` reported without resizing the canvas. Code that wrote to these fields to track a size it applied elsewhere should stop writing to them. Code that wanted a resize can call `setDrawingBufferSize(width, height)`, which sets both dimensions at once.

## AnimationLoop mouse tracking[​](#animationloop-mouse-tracking "Direct link to AnimationLoop mouse tracking")

`AnimationLoop` no longer installs canvas mouse listeners or supplies the experimental `AnimationProps._mousePosition` field. For hover picking, listen for `mousemove` on the canvas and store `[event.offsetX, event.offsetY]` in CSS pixels. Clear the position on `mouseleave` and remove both listeners when the application finalizes. See [CanvasMouseTracker](https://github.com/visgl/luma.gl/blob/master/examples/canvas-mouse-tracker.ts) for an example.

## Device feature exclusions[​](#device-feature-exclusions "Direct link to Device feature exclusions")

Replace `_disabledFeatures: {subgroups: true}` with `disabledFeatures: ['subgroups']`. Omit entries previously set to `false`. If you construct `DeviceFeatures` directly, its second argument now takes a list of names as well.

Rename `compilation-status-async-webgl` to `parallel-shader-compile-webgl` in feature checks. WebGL now polls by default during async pipeline creation when the extension is available. To retain synchronous status checks, set `disabledFeatures: ['parallel-shader-compile-webgl']`.

## Float texture capabilities[​](#float-texture-capabilities "Direct link to Float texture capabilities")

Remove checks for `float16-filterable-webgl`. WebGL 2 and WebGPU both support linear filtering of 16-bit float textures. Use `device.isTextureFormatRenderable("rgba16float")` to check whether you can render to a half-float texture. For 32-bit float textures, continue to check filtering separately with `device.isTextureFormatFilterable("rgba32float")`.

## GPU Graph budgeting and diagnostics[​](#gpu-graph-budgeting-and-diagnostics "Direct link to GPU Graph budgeting and diagnostics")

Import the helpers you use from `@luma.gl/graph/api`. The following instance methods have been removed so ordinary graph runs can omit their implementations.

| Previous call                                | Replacement                                                            |
| -------------------------------------------- | ---------------------------------------------------------------------- |
| `compiled.inspect()`                         | `inspectCompiledGPUGraph(compiled)`                                    |
| `compiled.explain()`                         | `explainGPUGraph(inspectCompiledGPUGraph(compiled))`                   |
| `compiled.runWithReport(bindings, options)`  | `runGPUGraphWithReport(compiled, bindings, options)`                   |
| `commands.getExecutionPlan(budget, options)` | `getGPUCommandGraphExecutionPlan(commands.preflight, budget, options)` |
| `commands.createExecution(budget, options)`  | `createGPUCommandGraphExecution(commands, budget, options)`            |

Here `compiled` is a `CompiledGPUGraph` and `commands` is a `CompiledGPUCommandGraph`. The formatted explanation uses the shared plan formatter. Prepared invocations and persistent executables still expose `inspect()`.

## WGSL automatic binding locations[​](#wgsl-automatic-binding-locations "Direct link to WGSL automatic binding locations")

`WGSLShaderAssembler` now assigns `@binding(auto)` slots independently for each shader. A resource can have different locations in different shader variants assembled by the same instance. If you supply a layout with fixed locations, declare those slots explicitly in WGSL. Otherwise, bind by name or use the [current assembly's assignments](https://luma.gl/next/docs/packages/shaders/api/shader-assembler.md).

## Empty canvas targets[​](#empty-canvas-targets "Direct link to Empty canvas targets")

`CanvasContext.getCurrentFramebuffer()` and `PresentationContext.getCurrentFramebuffer()` now return `Framebuffer | null`. [Zero-sized canvases](https://luma.gl/next/docs/packages/core/api/canvas-context.md#zero-sized-canvases) have no drawable target. Check the result before computing an aspect ratio or starting a pass.

```
const framebuffer = context.getCurrentFramebuffer();

if (!framebuffer) return;

const pass = device.beginRenderPass({framebuffer});

// Draw here.

pass.end();

device.submit();
```

When rendering multiple canvases, use `continue` to skip only the empty destination and its `present()` call. Keep scheduling frames so rendering resumes after a resize.

## GPU Graph structure from motion[​](#gpu-graph-structure-from-motion "Direct link to GPU Graph structure from motion")

If you import `@luma.gl/graph/gpu-sfm` at runtime, add `ml-matrix@^6.12.1` to your application dependencies. Graph now declares it as an optional peer. Type-only imports need no additional installation.

## GPU Graph compatibility exports[​](#gpu-graph-compatibility-exports "Direct link to GPU Graph compatibility exports")

| Removed import or export                                                               | Replacement                                                                                                                               |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `@luma.gl/graph/experimental-simulation`                                               | `@luma.gl/graph/gpu-simulation`                                                                                                           |
| `@luma.gl/graph/api/simple-graph` and `@luma.gl/graph/gpu-simple-graph`                | Use `GPUGraph` from `@luma.gl/graph/api` for graphs and `@luma.gl/graph/gpgpu` for evaluators and operations.                             |
| `@luma.gl/graph/gpu-simple-graph-webgpu` and backend subpaths under `gpu-simple-graph` | Use `@luma.gl/graph/gpgpu/webgpu`, `/gpgpu/webgl` or `/gpgpu/cpu`.                                                                        |
| `@luma.gl/graph/arrow/adapters`                                                        | `@luma.gl/graph/arrow`                                                                                                                    |
| `@luma.gl/graph/_internal/dynamic-resources`                                           | Engine imports underscore-prefixed binding helpers from `@luma.gl/graph/api`.                                                             |
| `@luma.gl/graph/gpu-a5` and `@luma.gl/graph/gpu-h3`                                    | Use `gpuDGGSCellProjection` from `@luma.gl/graph/gpu-dggs` with `family: 'a5'` or `family: 'h3'`. H3-specific operations also live there. |
| `@luma.gl/graph/gpu-project-graph`                                                     | Import `CoordinateProjectionGraph` and its types from `@luma.gl/graph/gpu-project`.                                                       |
| `gpuGraph` descriptor helpers from `@luma.gl/graph/api`                                | Pass scalar, vector and texture descriptors directly to the graph.                                                                        |
| `GPUGraphGroupAggregation` from `@luma.gl/graph/api`                                   | Use `graph.add(gpuGroupAggregate, props)`.                                                                                                |

Check dependencies that import these paths, including older Deck builds, before upgrading.

## Migrating from SimpleGraph[​](#migrating-from-simplegraph "Direct link to Migrating from SimpleGraph")

Replace `new GPUSimpleGraph(device)` with `new GPUGraph()` and pass the device to `graph.compile(device, {outputs})`. Declare inputs by name and supply their current values to `compiled.run({inputs})`. Destroy allocated results after consuming them. Caller-supplied output targets remain yours. For a render-only graph, select `outputs: []`.

| Previous workload                                           | GPUGraph replacement                                                                                                                                               |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Evaluator uploads, copies and arithmetic                    | Use `gpuUpload`, `gpuCopy` and [`gpuExpression`](https://luma.gl/next/docs/packages/graph/api/gpu-expression-operation.md). Cast integer operands explicitly. |
| Sequence, gather, segment expansion, interleaving or bounds | Import [row operations](https://luma.gl/next/docs/packages/graph/gpu-primitives.md#portable-row-operations) from `@luma.gl/graph/gpu-primitives`.             |
| Render passes consuming calculated attributes               | Use [`gpuRender`](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md#compiler-operations) with named vectors.                                      |
| Synchronous frame encoding                                  | Create an invocation, encode it into the frame encoder and release it after submission. WebGL draws execute during encoding.                                       |
| Standalone column evaluation                                | Keep [`GPUDataEvaluator` and `GPUVectorEvaluator`](https://luma.gl/next/docs/packages/graph/gpgpu.md) under `@luma.gl/graph/gpgpu`.                           |

## GPU path and polygon models[​](#gpu-path-and-polygon-models "Direct link to GPU path and polygon models")

The `@luma.gl/graph/gpu-models` entry point was removed. Use `PathStorageModel`, `PolygonAttributeModel` and `PolygonStorageModel` from `@luma.gl/engine/models`. The low-level expansion and input helpers are now internal to those models.

## GPU scene imports[​](#gpu-scene-imports "Direct link to GPU scene imports")

Import scene resources, visibility workflows and picking helpers from `@luma.gl/graph/api`. The `@luma.gl/graph/gpu-scene` entry point was removed. Export names are unchanged.

## GPU graph traversal[​](#gpu-graph-traversal "Direct link to GPU graph traversal")

Import `GPUGraphTraversal` and `GPUGraphTraversalProps` from `@luma.gl/graph/gpu-graph-algorithms` instead of `@luma.gl/graph/api`.

## GPU Graph diagnostics[​](#gpu-graph-diagnostics "Direct link to GPU Graph diagnostics")

Import graph inspectors, execution diagnostics, capture and tuning helpers from `@luma.gl/graph/api`. The `@luma.gl/graph/api/diagnostics` entry point was removed. Export names and method signatures are unchanged.

## GPU Graph steps and entries[​](#gpu-graph-steps-and-entries "Direct link to GPU Graph steps and entries")

Rename the old `GPUGraphStep` union to `GPUGraphEntry` first. It accepts either a configured step or a `GPUGraphCommandProducer`. Then replace `GPUGraphOperationInstance` with `GPUGraphStep` and `isGPUGraphOperationInstance` with `isGPUGraphStep`. The `GPUGraphOperation` definition and `graph.add()` calling conventions are unchanged by this rename.

## GPU Graph operation configuration[​](#gpu-graph-operation-configuration "Direct link to GPU Graph operation configuration")

Custom operation definitions now use a typed `configure(props)` method. Replace `[gpuGraphOperationConfiguration](props)` with `configure(props)` and remove the symbol import. Code that called the hook directly can use `operation.configure(props)`. Ordinary `graph.add(operation, props)` calls are unchanged.

Replace `defineGPUGraphOperation(type, create)` with the object literal `{type, configure: create}`. For fixed-port definitions, rename `lower` to `lowerWebGPU`. The separate `GPUGraphOperationLowering` extension descriptor still uses `lower`.

## GPU Graph lowering inspection[​](#gpu-graph-lowering-inspection "Direct link to GPU Graph lowering inspection")

`GPUGraphCompiler.lowerings` lists compiler defaults and registered extensions. It no longer enumerates implementations supplied by operation definitions, including copy, upload, reduction, group aggregation, multiply-add, dot product and sparse matrix multiplication. An extension with the same name can now be registered, but cannot override a definition's implementation. Use the operation's `lowerWebGPU` or `lowerWebGL` field or inspect the execution report for the selected implementation.

## GPU Graph invocation names[​](#gpu-graph-invocation-names "Direct link to GPU Graph invocation names")

Replace `compiled.prepare(bindings)` with `compiled.createInvocation(bindings)` on compiled GPU Graph programs. Rename `PreparedGPUGraphExecution` to `GPUGraphInvocation` and `GPUGraphPreparedPlan` to `GPUGraphInvocationPlan`. Encoding is still single-use and the caller keeps allocated results after destroying the invocation.

## Adoption of GPU resources[​](#adoption-of-gpu-resources "Direct link to Adoption of GPU resources")

`GPUGeometry` now preserves an existing buffer owner and respects an explicit `null` owner. If you relied on geometry construction to take a buffer away from another owner, call `buffer.transferOwnershipTo(geometry)` explicitly. Fresh buffers with an undefined owner are still adopted and destroyed with the geometry.

A direct texture in the `Model` constructor bindings and a sampler supplied to an ordinary texture now follow the same adoption rule. When sharing either across independently destroyed consumers, give it a shared owner or set its owner to `null` before the first binding.

Replace `DynamicBufferProps.ownsBuffer: false` by assigning a shared owner to the backing buffer or calling `buffer.transferOwnershipTo(null)` for caller-managed lifetime before passing it to `DynamicBuffer`.

`ModelNode` adopts an unowned model and GPU animation resource. Replace the `managedResources` option with `node.takeOwnershipOf(resource)` for each private allocation. Give shared resources a common owner before passing them to a node.

Use `scenegraph.root.remove(placement)` or `removeAll()` to detach placements from the draw tree. The scenegraph still owns detached placements. Call `placement.destroy()` to release one early.

Use `new GPUData({buffer, ...})` to adopt an unowned buffer. For existing storage that should remain borrowed, use `new GPUData({buffer, bufferOwnership: 'borrow', ...})` or set the buffer's owner explicitly before construction. This replaces the `GPUData` `ownsBuffer` option. To move a backing buffer to another chunk, use `buffer.transferOwnershipTo(chunk)`.

Use `source.moveDataTo(target)` to append chunks and move any ownership the source holds. Mutating the chunk array directly can bypass ownership and row metadata updates. Use `buffer.transferOwnershipTo(targetChunk)` in place of `source.transferBufferOwnership(target)` when moving the backing allocation between two single-chunk views.

Dataframe projections and compiled queries now borrow source storage. Keep the source owner alive through execution and readback. Destroying an owned `GPUDataFrame` releases its source table and validity vectors immediately.

Start dataframe operations with `dataframe.query()`. For filter and join plans, replace `query.compile(graph)` with `query.createGraph({device})` followed by `graph.compile()`. Get output views from the builder's `query` contribution before compiling. Use `graph.add(query, {id})` to contribute to a larger graph.

## GPU timing[​](#gpu-timing "Direct link to GPU timing")

Replace the device option `debugGPUTime` with `profileGPU: true` on `AnimationLoop` or `makeAnimationLoop`. The `debug` device option continues to control validation. When `makeAnimationLoop` creates the device it requests `timestamp-query` automatically. If the application creates the WebGPU device, add `timestamp-query` to its `optionalFeatures` at creation. Custom render loops can use a timestamp `QuerySet` directly.

## Engine imports[​](#engine-imports "Direct link to Engine imports")

Import controls, HTML textures, packed-pixel decoders, and GPU table adapters from `@luma.gl/engine/api`. This replaces `/experimental-controls`, `/controls`, `/experimental-textures`, and `/tables`.

Use `@luma.gl/engine/gltf/physics` in place of `@luma.gl/engine/gltf-physics`. Replace `/experimental-materials` with `/materials` and `/experimental-webxr` with `/webxr`.

Import `Material`, `MaterialFactory`, the PBR material factories, and their types from `@luma.gl/engine/materials`. This replaces their previous imports from the Engine root, `@luma.gl/engine/api`, `@luma.gl/engine/lighting`, and `@luma.gl/anari`.

Import splat training from `@luma.gl/engine/splats/training` and its COLMAP adapter from `@luma.gl/engine/splats/training/colmap`. These replace the former `/splat-training` paths.

## Upgrading to v10.0[​](#upgrading-to-v100 "Direct link to Upgrading to v10.0")

Update the luma.gl packages together and regenerate your lockfile. Most v9 applications should start with their imports.

### Move shader module injections to plugins[​](#move-shader-module-injections-to-plugins "Direct link to Move shader module injections to plugins")

Move code from `ShaderModule.inject` to `ShaderPlugin.injections`. GLSL and WGSL assembly now report the first module that still uses the removed field, including nested dependencies. The assembler's top-level `inject` option is unchanged.

### Update texture transforms[​](#update-texture-transforms "Direct link to Update texture transforms")

Call `TextureTransform.destroy()` in place of `delete()`. Supply vertex buffers through `attributes` and shader resources through `bindings`. The deprecated `inject` and `framebuffer` constructor options have been removed. Use shader modules or plugins for shader injection, and supply `targetTexture` to let the transform create its framebuffer.

### Update resource ownership[​](#update-resource-ownership "Direct link to Update resource ownership")

Replace resource `delete()` with `destroy()` and `attachResource(child)` with `child.transferOwnershipTo(owner)`. For `detachResource(child)` and `destroyAttachedResource(child)`, check the child’s owner before transferring it to `null` or destroying it.

Replace `destroyAttachedResources()` with destruction of an owned child scope. Put resources that should be released together under that scope and call `scope.destroy()` to release them while the parent stays live.

`Model` adopts GPU geometry with an undefined owner. For geometry shared by several models, set a common owner before binding it. Use `owner: null` to keep cleanup with the caller. `Buffer.delete()` is still available for existing deck.gl integrations.

See [Resource ownership](https://luma.gl/next/docs/api-guide/gpu/resource-ownership.md).

### Update package imports[​](#update-package-imports "Direct link to Update package imports")

| v9 package                          | v10 entry point                                                                                                                                                  |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@luma.gl/core`                     | `@luma.gl/core/api` for portable GPU imports. The package root forwards them and is deprecated.                                                                  |
| `@luma.gl/engine`                   | `@luma.gl/engine/api` for rendering and animation playback, and `@luma.gl/engine/scenegraph` for scene nodes and controllers. The deprecated root forwards both. |
| `@luma.gl/webgl`, `@luma.gl/webgpu` | `@luma.gl/core/webgl`, `@luma.gl/core/webgpu`                                                                                                                    |
| `@luma.gl/constants`                | `@luma.gl/core/webgl-constants`                                                                                                                                  |
| `@luma.gl/webgl/debug`              | `@luma.gl/core/webgl-debug`                                                                                                                                      |
| `@luma.gl/shadertools`              | `@luma.gl/shaders`                                                                                                                                               |
| `@luma.gl/effects`                  | `@luma.gl/engine/effects`                                                                                                                                        |
| `@luma.gl/gltf`                     | `@luma.gl/engine/gltf`                                                                                                                                           |
| `@luma.gl/splats`                   | `@luma.gl/engine/splats`                                                                                                                                         |
| `@luma.gl/text`                     | `@luma.gl/engine/text`                                                                                                                                           |
| `@luma.gl/arrow`                    | `@luma.gl/graph/arrow` for GPU data and `@luma.gl/engine/arrow` for rendering adapters                                                                           |
| `@luma.gl/test-utils`               | `@luma.gl/core/test-utils`                                                                                                                                       |
| `@luma.gl/gpgpu`                    | [Graph](https://luma.gl/next/docs/packages/graph.md) for GPU operations and Engine for model integration                                                    |

Import the ANARI and Slang APIs from `@luma.gl/anari/api` and `@luma.gl/slang/api`.

Use the [package index](https://luma.gl/next/docs/packages.md) to find APIs formerly imported from `@luma.gl/experimental`. Scene rendering moved into `@luma.gl/anari`.

If you used the earlier engine text entry points, change `@luma.gl/engine/text-3d` to `@luma.gl/engine/text/3d` and `@luma.gl/engine/text-fonts` to `@luma.gl/engine/text/fonts`. Rename `TextGeometry` and `TextGeometryOptions` to `Text3DGeometry` and `Text3DGeometryOptions`. Move `TextRenderer`, `GPUTextResources`, and their GPU data and prop types from `@luma.gl/engine/text` to `@luma.gl/engine/text/2d`. Font preparation and layout stay at `@luma.gl/engine/text`.

### Migrate fullscreen effects[​](#migrate-fullscreen-effects "Direct link to Migrate fullscreen effects")

Replace `ShaderPassRenderer` with `EffectRenderer` from `@luma.gl/engine`. Pass built-in effects from `@luma.gl/engine/effects` as `{effect, options}`. For custom effects, declare intermediate textures in `resources` and draws in `passes`. See the [effects guide](https://luma.gl/next/docs/api-guide/engine/declarative-effects.md).

### Check backend-specific code[​](#check-backend-specific-code "Direct link to Check backend-specific code")

* **WebGL draws.** `firstIndex` is measured in index elements. Divide an old byte offset by the index element size. Use `firstVertex` for non-indexed draws.
* **WebGPU devices.** Request `featureLevel: 'core-max'` in place of `'max'` and update comparisons with `device.info.featureLevel`.
* **Custom shaders.** Pass a `GLSLShaderAssembler` or `WGSLShaderAssembler` as `shaderAssembler` when sharing hooks or modules.
* **Borrowed WebGL contexts.** Destroying an owned device requests context loss. Use `ownsHandle: false` if the context must outlive the device.
* The PBR shaders sample the base color, normal, and metallic-roughness textures only when `baseColorMapEnabled`, `normalMapEnabled`, and `metallicRoughnessMapEnabled` are set; these `pbrMaterial` uniforms default to `false`. Code that defines `HAS_BASECOLORMAP`, `HAS_NORMALMAP`, or `HAS_METALROUGHNESSMAP` and binds the texture itself must also set the matching flag. Materials from the glTF parser, `createPBRMaterial()`, and `@luma.gl/anari` already set them from their bindings.

## Upgrading to v9.4[​](#upgrading-to-v94 "Direct link to Upgrading to v9.4")

Review any custom shader injection hooks and the rendering options documented in the [v9.4.2 guide](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/upgrade-guide.md#upgrading-to-v94).

## Upgrading to v9.3[​](#upgrading-to-v93 "Direct link to Upgrading to v9.3")

Review shader type layout and portability changes in the [v9.4.2 guide](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/upgrade-guide.md#upgrading-to-v93).

## Upgrading to v9.2[​](#upgrading-to-v92 "Direct link to Upgrading to v9.2")

See the [v9.4.2 guide](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/upgrade-guide.md#upgrading-to-v92) for device, resource, and rendering API changes.

## Upgrading to v9.1[​](#upgrading-to-v91 "Direct link to Upgrading to v9.1")

See the [v9.4.2 guide](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/upgrade-guide.md#upgrading-to-v91) for resource and canvas defaults.

## Upgrading to v9.0[​](#upgrading-to-v90 "Direct link to Upgrading to v9.0")

Follow the [archived v9 Porting Guide](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/porting-guide.md) to move from v8 to the device API.

## Upgrading to v8 and earlier releases[​](#upgrading-to-v8-and-earlier-releases "Direct link to Upgrading to v8 and earlier releases")

[v8.5](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v85) · [v8.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v80) · [v7.3](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v73) · [v7.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v70) · [v6.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v60) · [v5.3](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v53) · [v5.2](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v52) · [v5.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v50) · [v4.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v40) · [v3.0](https://github.com/visgl/luma.gl/blob/v9.4.2/docs/legacy/legacy-upgrade-guide.md#upgrading-to-v30)
