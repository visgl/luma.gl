[![glTF](/img/standards/gltf.svg)](https://www.khronos.org/gltf/)

# @luma.gl/engine/gltf

[Overview](https://luma.gl/next/docs/packages/engine/gltf.md)[Material Conversion](https://luma.gl/next/docs/packages/engine/gltf/gltf-materials.md)[Native Extensions](https://luma.gl/next/docs/packages/engine/gltf/gltf-native-extensions.md)[Animation](https://luma.gl/next/docs/packages/engine/gltf/gltf-animation.md)[Animated Crowd](https://luma.gl/next/docs/packages/engine/gltf/gltf-animated-crowd.md)[Interchange](https://luma.gl/next/docs/packages/engine/gltf/gltf-interchange.md)[Extensions](https://luma.gl/next/docs/packages/engine/gltf/gltf-extensions.md)

`@luma.gl/engine/gltf` is a standards-first asset runtime for physically based materials, animated characters, morph deformation, native animation pointers, and source-faithful `.gltf` / `.glb` interchange across WebGPU and WebGL. It turns postprocessed glTF assets into ordinary luma.gl scenegraphs and exports generic scene descriptors without depending on a particular renderer.

File loading, decompression, and glTF postprocessing belong to `@loaders.gl/scene/gltf`; animation primitives, geometry, and shader modules remain in their existing luma.gl packages.

glTF Asset StudioPhysical materials · animated characters · standards-native glTF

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

The glTF runtime is an optional engine subpath; it is not loaded by the engine root. Use `@luma.gl/engine/gltf/physics` for its physics integration.

## Installation[​](#installation "Direct link to Installation")

```
npm install @luma.gl/engine @loaders.gl/core @loaders.gl/scene
```

A rendering application also needs a configured `Device` from `@luma.gl/core`, backed by `@luma.gl/core/webgl` or `@luma.gl/core/webgpu`.

## Render an asset[​](#render-an-asset "Direct link to Render an asset")

The material examples use `GLTFSceneRenderer` to draw an asset to the device canvas.

```
import {load} from '@loaders.gl/core';

import {GLTFLoader} from '@loaders.gl/scene/gltf';

import {GLTFSceneRenderer, postProcessGLTF} from '@luma.gl/engine/gltf';



const asset = await load('/models/model.glb', GLTFLoader);

const renderer = new GLTFSceneRenderer(device, postProcessGLTF(asset));



// Each frame, supply the current camera and optional lighting override.

renderer.render({viewMatrix, projectionMatrix, camera, clearColor: [0, 0, 0, 1]});



// When the view closes, release the scene and its transmission framebuffer.

renderer.destroy();
```

Opaque and masked surfaces draw first. Transmissive surfaces sample the captured opaque scene. Alpha-blended surfaces draw last, from back to front, using each primitive’s bounds center. Intersecting transparent triangles within one primitive still depend on their mesh order.

## Load and animate an asset[​](#load-and-animate-an-asset "Direct link to Load and animate an asset")

```
import {load} from '@loaders.gl/core';

import {GLTFLoader} from '@loaders.gl/scene/gltf';

import {createScenegraphsFromGLTF, postProcessGLTF} from '@luma.gl/engine/gltf';



const asset = await load('/models/model.glb', GLTFLoader);

const gltf = postProcessGLTF(asset);



const scenegraphs = createScenegraphsFromGLTF(device, gltf, {

  useTangents: true,

  useByteColors: false

});



for (const scene of scenegraphs.scenes) {

  root.add(scene);

}



function renderFrame(timeMilliseconds: number): void {

  scenegraphs.animator.setTime(timeMilliseconds);

  requestAnimationFrame(renderFrame);

}



requestAnimationFrame(renderFrame);
```

`GLTFAnimator.setTime()` takes an absolute clock value in **milliseconds**. The shared `AnimationMixer` exposed as `scenegraphs.animator.mixer` uses **seconds**. See [glTF animation and deformation](https://luma.gl/next/docs/packages/engine/gltf/gltf-animation.md) before mixing the legacy wall-clock API with direct mixer controls.

## Loading and postprocessing[​](#loading-and-postprocessing "Direct link to Loading and postprocessing")

`@luma.gl/engine/gltf` owns its glTF document types and `postProcessGLTF()`. The postprocessor accepts standard glTF JSON plus resolved buffers and images, without fetching resources or importing loaders.gl. `GLTFLoader` remains an optional application-level decoder for file loading, compression, and texture transcoding. The package still uses loaders.gl for GLB writing and PBR environment image loading in this migration stage.

The pipeline separates these responsibilities:

| Loader capability                                 | Existing behavior                                                                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `.gltf` and `.glb` containers                     | Parse JSON and binary glTF containers, linked binary buffers, embedded data URIs, and referenced images.                                                     |
| Postprocessed accessors (luma.gl)                 | Resolve scene references and materialize typed accessor values, including interleaved and sparse buffer views and authored normalization metadata.           |
| `KHR_draco_mesh_compression`                      | Decompress supported Draco mesh primitives before luma.gl builds GPU geometry.                                                                               |
| `EXT_meshopt_compression`                         | Decode meshopt-compressed buffer views before their accessor values reach the renderer.                                                                      |
| `KHR_meshopt_compression`                         | Decode Khronos meshopt-compressed buffer views before their accessor values reach the renderer.                                                              |
| `KHR_texture_basisu`                              | Select Basis Universal/KTX2 texture sources and invoke the available image/texture decoding path. Final GPU format support remains device-dependent.         |
| `EXT_texture_webp`                                | Select the WebP texture source when the current browser can decode it; otherwise preserve the authored fallback or reject an unsupported required extension. |
| `EXT_mesh_features` and `EXT_structural_metadata` | Decode supported feature identifiers and structural metadata. Application-specific visualization, picking, and queries are not created automatically.        |
| Loader-normalized lights and unlit materials      | Expose authored `KHR_lights_punctual` and `KHR_materials_unlit` data; luma.gl still owns scene lighting and runtime shading.                                 |
| Legacy `KHR_texture_transform` preprocessing      | Optionally bake supported source UV transforms. Runtime per-slot shader transforms and animated texture pointers remain renderer-owned.                      |
| Binary GLB output                                 | Encode aligned GLB container headers and JSON/BIN chunks through the existing `GLBWriter`.                                                                   |

Call luma.gl's `postProcessGLTF()` explicitly after loading. Existing loaders.gl postprocessed results remain structurally compatible with luma.gl's scenegraph, material, and animation APIs. Runtime animation and geometry consume the resulting accessor `value` and `components`. The shared example exporter owns scene-to-glTF descriptor mapping and uses loaders.gl `GLBWriter` for the binary container envelope. Neither is shipped by `@luma.gl/engine/gltf`.

The installed loader supports both `EXT_meshopt_compression` and the newer `KHR_meshopt_compression` release candidate. Generic browser AVIF decoding still does not imply `EXT_texture_avif` source selection: that support will arrive with the next loaders.gl v5 alpha release.

loaders.gl also has a legacy CPU `KHR_texture_transform` preprocessing path. luma.gl retains shader-side per-material transforms because animated pointers and independent texture slots are render-time concerns; an authored transform must not be applied twice across those layers.

luma.gl applies the transform that a texture info carries, and the loader decides whether the texture info still carries one:

* Unbaked. Load with `gltf: {excludeExtensions: ['KHR_texture_transform']}`. The texture info keeps its transform and the UVs stay as authored. luma.gl applies the authored matrix, and each `KHR_animation_pointer` update applies the matrix of the whole current transform. A key equal to the authored value renders the same as the static material.
* Baked. This is the `GLTFLoader` default. The loader writes the transformed UVs to a new UV set, points `texCoord` at it, and removes the transform from the texture info. luma.gl applies the identity matrix. An animated transform starts from the identity and applies on top of the baked UVs, so it matches the source only when the authored transform is the identity. Load unbaked to animate any other transform.

loaders.gl 5.0.4 and later bake rotations in the direction of `getTextureTransformMatrix()`. Earlier versions turned them the opposite way. See [visgl/loaders.gl#4694](https://github.com/visgl/loaders.gl/pull/4694).

## `postProcessGLTF()` and document types[​](#postprocessgltf-and-document-types "Direct link to postprocessgltf-and-document-types")

```
import {postProcessGLTF, type GLTFWithBuffers} from '@luma.gl/engine/gltf';



const asset: GLTFWithBuffers = {

  json: gltfJSON,

  buffers: [{arrayBuffer: binaryBuffer, byteOffset: 0, byteLength: binaryBuffer.byteLength}],

  images: decodedImages

};

const gltf = postProcessGLTF(asset);
```

`GLTF` describes indexed source JSON. `GLTFWithBuffers` pairs that JSON with caller-supplied buffer ranges and optional decoded images. `GLTFPostprocessed` describes resolved runtime references and typed accessor values. These types are exported by `@luma.gl/engine/gltf`, along with their accessor, mesh, node, material, texture, scene, and skin types. Source animation types are exported as `GLTFAnimationJSON`, `GLTFAnimationChannelJSON`, and `GLTFAnimationSamplerJSON` to distinguish them from the existing runtime animation API. The source sampler type is `GLTFSamplerJSON`; `GLTFSampler` retains its existing sampler conversion meaning.

Postprocessing preserves the input JSON and resource bytes and borrows decoded images. It does not decompress Draco or meshopt data, transcode textures, or load external URIs. Supply resources in the same array order as the source JSON, with compression extensions already decoded by a loader when necessary. Animation accessor and node indices remain available to luma.gl's animation parser. Call postprocessing once on the loaded container; pass its resolved result directly to `createScenegraphsFromGLTF()`.

## `createScenegraphsFromGLTF()`[​](#createscenegraphsfromgltf "Direct link to createscenegraphsfromgltf")

```
const scenegraphs = createScenegraphsFromGLTF(device, gltf, options);
```

* `gltf` is the object returned by calling `postProcessGLTF()` on the loaded asset.
* Returns a `GLTFScenegraph` instance that extends `Scenegraph`.

The returned scenegraph directly owns immutable GPU geometries and materials. Its models can share these geometries and materials by borrowing them. Morphable geometry keeps model-local storage. Scene teardown releases models before shared assets.

The result contains:

| Property                 | Type                                                 | Contents                                                                     |
| ------------------------ | ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| `scenes`                 | `GroupNode[]`                                        | One `@luma.gl/engine` `GroupNode` root per source scene.                     |
| `defaultSceneIndex`      | `number`                                             | Index of the default scene in `scenes`.                                      |
| `nodesById`              | `ReadonlyMap<string, GroupNode>`                     | Runtime node lookup by stable import ID.                                     |
| `nodesByIndex`           | `ReadonlyMap<number, GroupNode>`                     | Runtime node lookup by import index.                                         |
| `meshesByNode`           | `ReadonlyMap<GroupNode, ScenegraphMesh>`             | Runtime mesh groups and their imported primitive index counts.               |
| `lodLevelsByNodeIndex`   | `ReadonlyMap<number, readonly ScenegraphLODLevel[]>` | Runtime detail alternatives when `compileNodeLODs` is enabled.               |
| `materials`              | `Material[]`                                         | Shared engine materials in source glTF material order.                       |
| `variants`               | `MaterialVariants`                                   | Source-aware runtime controller for authored material variants.              |
| `cameras`                | `GLTFPostprocessed['cameras']`                       | Runtime camera projections updated by supported animation pointers.          |
| `animator`               | `GLTFAnimator`                                       | A `GLTFAnimator` backed by the shared engine animation mixer.                |
| `animations`             | `GLTFAnimation[]`                                    | Decoded source clips, including supported animation-pointer channels.        |
| `animationStats`         | `GLTFGPUAnimationStats`                              | CPU/GPU playback mode, baked storage estimate, and optional fallback reason. |
| `skins`                  | `SkinController`                                     | Automatically updated source skin bindings and reusable joint palettes.      |
| `lights`                 | `Light[]`                                            | World-space directional, point, and spot lights from `KHR_lights_punctual`.  |
| `extensionSupport`       | `Map<string, GLTFExtensionSupport>`                  | A map describing support for extensions reported by the asset.               |
| `sceneBounds`            | `GLTFScenegraphBounds[]`                             | World-space bounds and camera-framing recommendations for each scene.        |
| `modelBounds`            | `GLTFScenegraphBounds`                               | Combined world-space bounds for the complete asset.                          |
| `gltfNodeIdToNodeMap`    | `Map<string, GroupNode>`                             | Compatibility name for `nodesById`.                                          |
| `gltfNodeIndexToNodeMap` | `Map<number, GroupNode>`                             | Compatibility name for `nodesByIndex`.                                       |
| `gltfMeshIdToNodeMap`    | `Map<string, GroupNode>`                             | Source-mesh lookup table.                                                    |
| `gltf`                   | `GLTFPostprocessed`                                  | The original postprocessed glTF document.                                    |
| `destroy()`              | `() => void`                                         | Idempotently releases scene-owned models, materials, buffers, and textures.  |

### Runtime mesh and LOD values[​](#runtime-mesh-and-lod-values "Direct link to Runtime mesh and LOD values")

| Type                 | Property                | Field type                         | Contents                                           |
| -------------------- | ----------------------- | ---------------------------------- | -------------------------------------------------- |
| `ScenegraphMesh`     | `group`                 | `GroupNode`                        | Runtime group containing the drawable primitives.  |
| `ScenegraphMesh`     | `primitiveIndexCounts?` | `readonly (number \| undefined)[]` | Imported index count per primitive.                |
| `ScenegraphLODLevel` | `nodeIndex`             | `number`                           | Index into `nodesByIndex` for this detail level.   |
| `ScenegraphLODLevel` | `screenCoverage`        | `number`                           | Screen coverage threshold for selecting the level. |

Each bounds object contains `bounds`, `center`, `size`, `radius`, and `recommendedOrbitDistance`.

### Asset lifetime[​](#asset-lifetime "Direct link to Asset lifetime")

Release the returned scenegraphs when replacing or unloading an asset:

```
scenegraphs.destroy();
```

This includes hidden nodes, detached mesh templates, instancing buffers, and generated source-image textures. The application-owned device and borrowed image-based-lighting textures are not destroyed.

### Options[​](#options "Direct link to Options")

`CreateGLTFScenegraphsOptions` extends `ParseGLTFOptions`. All the options below are optional.

| Property                         | Type                                       | Purpose                                                                                                                                                                                  |
| -------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gpuAnimation`                   | `GLTFGPUAnimationOptions`                  | Enables baked GPU transform, skeletal, and morph playback. See [GPU pose playback](https://luma.gl/next/docs/packages/engine/gltf/gltf-animation.md#move-pose-playback-to-the-gpu). |
| `compileNodeLODs`                | `boolean`                                  | Resolves level-of-detail alternatives into `lodLevelsByNodeIndex`.                                                                                                                       |
| `properties`                     | `InteractivityPropertyAdapter \| null`     | Supplies resolved host properties for animation pointers.                                                                                                                                |
| `publishedTransforms`            | `Buffer \| null`                           | Supplies borrowed rigid GPU matrices for body transforms.                                                                                                                                |
| `storageSkinPalettes`            | `boolean`                                  | Compiles skinned meshes for a storage palette, including small WebGPU rigs.                                                                                                              |
| `modelOptions`                   | `Partial<ModelProps>`                      | Supplies additional props to generated primitive models.                                                                                                                                 |
| `transmissionFramebuffer`        | `boolean`                                  | Compiles transmissive materials to sample the renderer's opaque scene color.                                                                                                             |
| `pbrDebug`                       | `boolean`                                  | Enables shader-level material debugging.                                                                                                                                                 |
| `imageBasedLightingEnvironment`  | `PBREnvironment \| PBRLightingEnvironment` | Supplies existing diffuse, specular, and BRDF lookup textures. [Image-based lighting](https://luma.gl/next/docs/packages/engine/gltf/gltf-materials.md#image-based-lighting)        |
| `lights`                         | `boolean`                                  | Controls punctual lighting in generated material shaders. The returned `lights` array is still parsed from the source asset.                                                             |
| `useTangents`                    | `boolean`                                  | Enables existing authored `TANGENT` attributes.                                                                                                                                          |
| `useByteColors`                  | `boolean`                                  | Defaults to the legacy byte-style color range. Set to false to retain authored linear `[0, 1]` colors.                                                                                   |
| `excludeGaussianSplatPrimitives` | `boolean`                                  | Leaves Gaussian primitives for a caller-managed splat renderer.                                                                                                                          |
| `billboards`                     | `{allowLegacyYAxis?: boolean} \| null`     | Resolves supported billboard attachments into an engine controller.                                                                                                                      |
| `strictExtensions`               | `boolean`                                  | Rejects documents whose required extensions lack a complete runtime implementation.                                                                                                      |

Parsed CPU geometry retains source semantics such as `POSITION`, `NORMAL`, `TANGENT`, `COLOR_0`, `TEXCOORD_0`, `TEXCOORD_1`, `JOINTS_0`, and `WEIGHTS_0`. Shader-facing attribute names are resolved only at model boundaries.

A source mesh drawn from several nodes shares one model per primitive on WebGL. On WebGPU, one node draws those models and every other node gets its own, because a model drawn several times in one render pass reads the uniforms of its last draw. Each WebGPU reference gets its own mesh group and primitive model nodes. Each primitive node owns its model and draw resources. The models borrow immutable GPU geometry and compatible materials and textures from the glTF scenegraph. Morphable geometry keeps model-local storage.

## Materials, textures, and lights[​](#materials-textures-and-lights "Direct link to Materials, textures, and lights")

The canonical PBR path preserves all 21 supported core and extension texture slots, authored sampler addressing/filtering, generated or supplied mipmaps, per-slot UV transforms, secondary UV coordinates, advanced material factors, alpha modes, and punctual lights.

Useful low-level exports include `parsePBRMaterial`, `createGLTFTexture`, `convertGLTFSampler`, `convertSamplerToGLTF`, `getTextureTransformSlotDefinitions`, `resolveTextureTransform`, `resolveTextureCoordinateSet`, `parseGLTFLights`, and `loadPBREnvironment`. See the [glTF materials, textures, and lighting reference](https://luma.gl/next/docs/packages/engine/gltf/gltf-materials.md) for examples, color-space rules, and current transmission limitations.

## Animation and deformation[​](#animation-and-deformation "Direct link to Animation and deformation")

`parseGLTFAnimations()` decodes translation, rotation, scale, morph weights, selected material factors, and supported `KHR_texture_transform` pointers. `GLTFAnimator` applies `STEP`, `LINEAR`, and `CUBICSPLINE` tracks through the format-independent engine mixer. Existing shared skinning and morph-target helpers preserve authored joint attributes, target deltas, and per-node weights.

See [glTF animation and deformation](https://luma.gl/next/docs/packages/engine/gltf/gltf-animation.md), the [GPU-animated crowd reference](https://luma.gl/next/docs/packages/engine/gltf/gltf-animated-crowd.md), the [engine animation guide](https://luma.gl/next/docs/api-guide/engine/animation.md), and [glTF extension support](https://luma.gl/next/docs/packages/engine/gltf/gltf-extensions.md) for details and limitations.

### Independently animated GPU crowds[​](#independently-animated-gpu-crowds "Direct link to Independently animated GPU crowds")

`createGLTFAnimatedCrowd()` shares one parsed asset and one GPU model per reachable source primitive across actors with independently selected clips, phases, playback speeds, and poses. WebGPU stores joint palettes in read-only storage buffers; WebGL 2 reads equivalent floating-point palette textures. Distinct actions and crossfades do not split an instanced draw: 100 Robot Expressive actors still use its 19 source-primitive draws instead of 1,900 separate draws.

See [GPU-animated glTF crowds](https://luma.gl/next/docs/packages/engine/gltf/gltf-animated-crowd.md) for the complete render loop, actor lifecycle, batching, backend requirements, current morph and LOD limitations, and Animation Studio controls.

## Mirrored triangles[​](#mirrored-triangles "Direct link to Mirrored triangles")

At draw time, a negative determinant of the node’s global transform reverses the caller’s `frontFace` convention. Parent reflections compose, including transforms changed by animation. Double-sided materials retain the corrected front-facing classification for lighting. For skinned primitives the orientation comes from the skin’s `skeleton` node or, when omitted, the lowest common ancestor of its joints. Rigid primitives on the same node still use the mesh node transform. Scale clips that can change winding use CPU scene animation. Rigid draws use the current `pbrProjection.modelMatrix` when supplied, including scene-root reflections. A shared rigid model needs that matrix for each draw.

Authored `EXT_mesh_gpu_instancing` rows with opposite orientations use separate instanced draws sharing immutable geometry. Opaque rows need at most two winding groups per primitive. Blended meshes and material variants keep authored order by splitting consecutive runs. On split batches, `modelNode.userData.gltfInstancing.sourceIndices` maps local instance indices back to the original glTF rows, including custom attribute rows.

Application-supplied instance buffers and animated crowd actor placements have their own draw order and transforms. Callers mixing mirrored and ordinary placements on those paths must separate compatible orientations and set each batch’s baseline front face. Include camera or projection reflections in the baseline. The rigid model matrix already accounts for reflections supplied through that matrix.

## Source-faithful asset interchange[​](#source-faithful-asset-interchange "Direct link to Source-faithful asset interchange")

The shared [example exporter](https://github.com/visgl/luma.gl/blob/master/examples/gltf/gltf-exporter.ts) provides `exportGLTF()` as application code. It serializes scene descriptors as embedded JSON or binary GLB. Existing hierarchy, skins, inverse bind matrices, morph targets, animation clips, material pointers, variants, GPU instancing, cameras, punctual lights, sampler settings, and authored physical materials remain available to the output asset.

```
import {exportGLTF, type GLTFExportScene} from './gltf-exporter';



const scene: GLTFExportScene = {name: 'Exported scene', nodes: [{name: 'Root'}]};

const document: string = exportGLTF(scene);

const binary: ArrayBuffer = exportGLTF(scene, {binary: true});
```

See [glTF asset interchange](https://luma.gl/next/docs/packages/engine/gltf/gltf-interchange.md) for typed descriptors, RGBA vertex colors, normalized joint weights, animation pointers, and resource ownership.

## Package ownership[​](#package-ownership "Direct link to Package ownership")

* `@loaders.gl/scene/gltf` owns container parsing, linked resources, codec decoding, loader-supported extension decoding, and binary GLB container encoding.
* Applications choose loaders and writers; luma.gl modules have no loaders.gl dependency.
* `@luma.gl/engine/gltf` owns accessor postprocessing and interprets glTF-specific scene, material, sampler, light, and animation data.
* `@luma.gl/engine` owns generic scenegraph, animation, and morph-target primitives.
* `@luma.gl/shaders` owns the shared PBR, lighting, and skinning shader modules.
* `@luma.gl/anari/gltf`, when explicitly imported, adapts decoded glTF data to retained ANARI objects without making the core ANARI entry point a glTF loader.

## Experimental physics import[​](#experimental-physics-import "Direct link to Experimental physics import")

The optional `@luma.gl/engine/gltf/physics` entry point provides `parseGLTFPhysics(rawJSON)` and `createGLTFPhysicsWorld(description)`. Install the optional `@luma.gl/graph` peer when using it. The importer implements a pinned sphere/box subset of the unratified rigid-body and implicit-shape drafts, with explicit per-asset capability issues. It supports compound ownership, authored mass properties, kinematics, material policies and filtering. This adapter creates a bounded WebGPU simulation; render scenegraph synchronization and automatic animation/behavior integration are later increments. Ordinary scenegraph loading does not start physics.

## Explore material properties[​](#explore-material-properties "Direct link to Explore material properties")

The [Engine materials reference](https://luma.gl/next/docs/packages/engine/materials.md) pairs each property with a live sample and describes its glTF mapping.

See [`postProcessGLTF`](https://luma.gl/next/docs/packages/engine/gltf/post-process-gltf.md) for the input/output contract, resolved types, resource ownership, and migration from loaders.gl.

Use [glTF Physics](https://luma.gl/next/docs/packages/engine/gltf/physics.md) from `@luma.gl/engine/gltf/physics` to load or export draft glTF physics data.
