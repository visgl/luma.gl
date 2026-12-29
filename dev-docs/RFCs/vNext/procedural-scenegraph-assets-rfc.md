# RFC: Procedural scenegraph assets

- **Authors**: Adam Thomann
- **Date**: 12 December 2026
- **Status**: Draft

## Summary

Should `@luma.gl/engine` accept a group of CPU geometry nodes as a source for a reusable `ScenegraphAsset`? I propose a factory named `createScenegraphAssetFromGeometry` in the scenegraph entry point. Start with opaque, rigid parts and repeated placements. Keep merging optional.

The first implementation can use existing primitives. New geometry generators can ship independently in math.gl. This lets maintainers evaluate one rendering decision without committing to a new modeling language, layer or file format.

## Motivation

Consider a floating platform with two identical hulls, four supports and a deck. An application generates the hull from cross sections. An operator can select a support by name. A map can show hundreds of platforms at different positions and headings.

The author needs named parts and local transforms. The renderer needs compatible groups of primitives and a short list of transforms to update each frame. For example, a vessel designer can generate a second hull by placing the same geometry under a new parent. The designer should be able to change the position of the whole platform without rebuilding either hull.

A second consumer is a floor plan viewer. An editor splits walls into rectangular pieces around doors and windows. A change in cut height can change the number of pieces. Keep the floor and wall IDs in each path so the selected wall stays identifiable. Piece numbers are local to a snapshot.

A local test used a synthetic floor with six walls, eight openings and one highlighted wall. The full model had 27 pieces and 324 triangles. A cut at 1.2 m left 19 pieces and 228 triangles. On the null device, sharing one box required one draw in both views. Merging by finish required two draws because the selected wall had a separate finish. Both strategies preserved the source wall IDs. This test checks grouping and identity. GPU timing remains open.

The [math.gl geometry RFC](https://github.com/visgl/math.gl/blob/master/dev-docs/RFCs/geometry-module-rfc.md) describes the CPU side of this division. In the packages tested here, a luma.gl model already accepts geometry from math.gl. The missing step in this workflow is to prepare an assembly once and place it through the scenegraph API.

## Existing behavior and proposal

The study used math.gl 5.0.6 and luma.gl 10.0.4. The latter exposes `ScenegraphAsset`, `ScenegraphBatch` and `Scenegraph` through `@luma.gl/engine/scenegraph`. Its glTF entry point has `createScenegraphAssetFromGLTF`. The new factory would sit beside the existing placement interfaces.

### Build the input tree

Each leaf is a `GeometryNode`. The two hulls share one mesh. The support uses a second mesh.

```ts
import {BoxGeometry} from '@math.gl/geometry/primitives';
import {Geometry} from '@luma.gl/engine/api';
import {GeometryNode, GroupNode} from '@luma.gl/engine/scenegraph';

const platformRoot = new GroupNode({id: 'platform'});
const hull = new Geometry(new BoxGeometry());
for (const side of [-1, 1]) {
  const id = side < 0 ? 'port' : 'starboard';
  const group = new GroupNode({id, position: [0, 0, side]});
  group.add(new GeometryNode({id: 'hull', geometry: hull, scale: [6, 0.6, 0.6]}));
  platformRoot.add(group);
}
platformRoot.add(new GeometryNode({
  id: 'support',
  geometry: new Geometry(new BoxGeometry()),
  position: [0, 0.4, 0],
  scale: [0.3, 0.2, 2.6]
}));
```

### Prepare and place the asset

The factory passes the node IDs to `getMaterial` in order from the root to the leaf. The hull paths are `platform/port/hull` and `platform/starboard/hull`. The support path is `platform/support`.

```ts
import {createPBRMaterial} from '@luma.gl/engine/materials';
import {Scenegraph, createScenegraphAssetFromGeometry} from '@luma.gl/engine/scenegraph';

const material = createPBRMaterial(device, {
  uniforms: {baseColorFactor: [0.02, 0.06, 0.1, 1], metallicRoughnessValues: [0.2, 0.5]}
});
const paint = {material};
const palette = new Map([
  ['platform/port/hull', paint],
  ['platform/starboard/hull', paint],
  ['platform/support', paint]
]);
const asset = createScenegraphAssetFromGeometry(device, platformRoot, {
  capacity: 128,
  strategy: 'instance',
  getMaterial: (node, path) => palette.get(path.join('/')),
  getShaderInputs: () => ({lighting: {enabled: true, lights}})
});
platformRoot.destroy();

const graph = new Scenegraph();
const first = graph.instantiate(asset);
const second = graph.instantiate(asset);
first.setMatrix(firstTransform);
second.setMatrix(secondTransform);
graph.draw(pass, view);

// At removal and shutdown
first.destroy();
graph.destroy();
asset.destroy();
material.destroy();
```

With `strategy: 'instance'`, the hulls share one draw and the support uses a second draw. Set `strategy: 'merge-static'` to combine all three parts in one draw. They have the same material. Both strategies keep the three part paths.

### Materials and lights

The material callback returns an engine `PBRMaterial` and an optional `doubleSided` flag. The factory draws with `createPBRModel`. It has no shader of its own. The caller owns each material and destroys it after the asset. A change to a material uniform applies to the next draw without a new asset.

`getShaderInputs` supplies scene inputs such as `lighting` and `pbrScene` at each draw. `environment` supplies image-based light. A material uses that light only if it sets `IBLenabled: true`.

Parts share a draw only if they share the material object and the `doubleSided` value. The `instance` strategy also requires the same mesh and the same winding. The example vessel therefore uses 12 instanced draws where per-instance colors needed five. The merged count stays at five. Each instance record is 64 bytes in place of 128.

### Mirrored parts

A part transform can contain a reflection. With `merge-static`, math.gl reverses the triangle winding of the reflected part. With `instance`, reflected parts use a separate draw with the opposite front face. That draw shares the mesh buffers. Two reflections in one path cancel. A placement with a reflection is still rejected, because it would change the winding of every group.

### Separate rigid placements at a joint

The example can separate the scanner from the vessel before it creates the assets.
Each vessel has one hull placement and one scanner placement. All scanners share a second asset.
The application sets each scanner matrix to the vessel matrix times the pivot translation times the local rotation.
This also works when the fixed parts use `merge-static`. The angle control changes only the first scanner.
The factory needs no mutable part paths or animation API. The additional asset has its own draw group and instance buffer.

### Input and lifetime

- Accept a `GroupNode` tree with `GeometryNode` leaves. Use indexed or unindexed triangle lists. Initially support float32 positions and normals with three components each. The material callback supplies an opaque material without texture maps. Reject missing materials and unsupported shader inputs with the part path.
- Snapshot the visible hierarchy and part transforms during preparation. Paths are arrays of node IDs from the root. The example assumes IDs without slashes. Require unique sibling IDs. Two groups can each contain a leaf named `float`. Treat shared geometry arrays as immutable. A change to the part shape, finish or local pose requires a new asset.
- The caller owns the input tree and the asset. One asset belongs to one device. Each graph borrows the asset and owns its batch. Removing the last placement in one graph releases that batch. Other graphs can continue to draw. Destroy the asset after its placements. Release partial allocations on failure.
- Capacity counts visible placements per asset per graph. Validate it before allocation. If a draw exceeds capacity, fail before writing the batch buffers. Include the required and available counts. Do not truncate the placement list.

### Preparation and drawing

1. Compose part transforms relative to the asset origin once. The graph supplies the scene and placement transforms. Apply each transform exactly once. Apply the inverse transpose to each normal. Normalize the result before interpolation and again in the fragment shader. Reject singular transforms. Accept reflected parts and reject reflected placements.
2. With `instance`, share geometry by identity within the asset. Group leaves with compatible vertex layouts, topology, shader inputs, bindings and render state. Keep local part transforms in instance data. Check the product of part count and placement capacity before allocating buffers.
3. With an optional `merge-static` strategy, use math.gl to apply the local transforms and combine opaque triangles with the same material and compatible layout. Select an index width that covers the combined vertex range. This can duplicate repeated geometry. Keep `instance` as the default until measurements justify another choice.
4. Expose an immutable list of draw groups on the asset. Each group provides a CPU lookup, `getPartPath(localSlot, triangleIndex)`, with zero-based indices. A local slot identifies a part instance within one placement. For merged meshes, keep triangle ranges. For repeated geometry, keep a slot-to-path table. This lookup identifies the part within an asset. The existing batch callback receives transforms without stable placement IDs. Application-level picking needs a separate placement identity contract.
5. Reuse the graph's render pass and view. The batch records draws and returns the number submitted. The caller owns submission. Moving a placement must leave the geometry buffers intact.

### Placement updates and ownership

The draft batch writes all visible records on each draw. A later implementation can update only changed ranges. Both methods must produce the same result.

- Keep mutable placement records in the graph's batch. Two graphs can share an asset and have different placement orders and views. Release the records with the batch when its last placement is destroyed. Hiding a placement does not destroy it.
- Use the current visible order on each draw. A change to visibility, insertion, removal or reordering can move unchanged placements to different buffer slots. Update the affected slots and instance count. Submit no draw for an empty list.
- Detect changes to the root and placement matrices, including edits to an existing matrix. Refresh view-dependent data when the camera or pass changes. A placement can move between the shadow and color passes.
- Keep the instance data for each pending WebGPU draw until submission or discard. Two views of a graph can share one submission. Reuse released buffers for subsequent draws.
- Check capacity before updating any range in the batch. After a failed update, retry from valid data or refresh the full batch. Never reuse records from a released batch.

## Division of work

| Project | Proposed responsibility | First deliverable |
| --- | --- | --- |
| math.gl | Typed arrays, topology, normals, UVs and bounds | Independent rounded box proposal with seam, radius and winding tests. Evaluate lofts, tubes and profiles with holes separately. |
| luma.gl | Device resources, compatible batches and part lookup | Opaque asset factory and one generic example using existing primitives. |
| deck.gl | Projection, viewport selection and feature identity | Test a consumer against ScenegraphLayer before proposing a public layer. |
| loaders.gl | Interchange when an application needs persistence | Defer until at least two consumers agree on a portable representation. |
| Applications | Dimensions, materials, model definitions and live poses | Supply geometry and transforms through the public APIs. |

## Alternatives and tradeoffs

**Keep a helper in the application.** This is the smallest change. Prefer it if a second independent example cannot share the same preparation and ownership rules.

**Convert assemblies to glTF.** This works well for interchange and existing asset pipelines. A procedural editor would have to rebuild the intermediate representation each time a dimension changes. Compare this path with direct preparation using identical meshes and materials.

**Add a new procedural model class.** A fluent authoring API may be useful later. It would introduce another node hierarchy and resource lifetime before we know whether the existing graph is insufficient.

## Evidence and acceptance tests

The timings and instance byte counts below come from an earlier version of the draft. That version had its own shader and stored the material factors per instance. They have not been repeated with `createPBRModel`.

A local recording batch verified transform composition, visibility filtering and independent batch release across two graphs and three placements. It issued no GPU commands. A separate generic renderer prototype submitted six draws for 128 platforms at full detail and six at distant detail. The triangle counts were 810,496 and 245,248. At 32 platforms, mixed detail increased the draw count from six to twelve. These are null-device workload counts. They establish neither GPU speed nor the benefit of the proposed factory.

Chrome on an M1 Max switched between WebGL 2 and WebGPU in seven vessel scenes. All seven comparisons passed with one sample per pixel. Both fleet images exceeded the color error limit with four WebGL samples and one WebGPU sample.

Three Chrome runs on an RTX 4090 used WebGL 2 with one sample per pixel at 802 × 490. Each run used 12 warmup frames and 60 measured frames per case. The test updated the placement matrices and drew the same view on each frame. The times exclude initial asset preparation and browser presentation. For 128 vessels, individual parts used 56 draws. Shared shapes and merged meshes each used five. Median time per frame including the final GPU wait was 10.38 ms for individual parts, 10.45 ms for shared shapes and 1.46 ms for merged meshes. Each frame used 1,070,592 triangles. The merged meshes used 250,704 geometry bytes and 81,920 reserved instance bytes. Shared shapes used 47,352 and 917,504 bytes respectively.

A second test measured the CPU time to calculate matrices and fill the instance arrays for 128 stationary vessels. Shared shapes required 7,168 records per frame (8.83 ms). Merged meshes required 640 (0.79 ms). With the same records already in GPU buffers, both methods took about 0.67 ms per frame including the final wait. Each method matched its own reference image. Reuse requires valid placement, part, material and camera data.

A separate WebGL 2 prototype stores the camera matrix in a uniform buffer. Each batch compares placement matrices by value and updates contiguous groups of changed placements. In 11 Chrome checks, every cached image matched a full refresh of the same shader byte for byte. Camera movement required a 64-byte uniform write and zero instance records. Rotating one vessel updated 56 records (7,168 bytes). Changing the fleet size moved all vessels in the grid. The prototype tests correctness only. The WebGPU study below uses a different renderer. Timing and WebGPU validation of this specific WebGL change remain open.

### Separate WebGPU study

A local prototype used Chrome and WebGPU on an RTX 4090 at 1280 × 800 pixels. It drew opaque vessels with a moving camera, a spotlight and a shadow pass. All vessels had fixed positions and the same radar and propeller angles. The camera and light moved for 12 frames and stopped for 12 frames. The rotating parts continued to move.

| Vessels | Individual pose updates | Shared rotations on the CPU | Shared rotations with compute |
| ---: | ---: | ---: | ---: |
| 128 | 1.144 ms | 0.766 ms | 0.839 ms |
| 1,024 | 3.601 ms | 0.866 ms | 0.834 ms |

Each value is the mean CPU submission time per frame for 192 control frames across four trials. The times exclude setup and presentation. They can include GPU waits. The study did not measure GPU execution time.

Both shared versions also reused visible lists and draw order. The test cannot isolate the effect of each change. These results apply to synchronized motion in the prototype. They do not measure the factory in this draft or predict performance for independent motion.

Across both sizes, 672 image comparisons passed on the RTX 4090. These included partial motion and changes after a return to individual updates. One separate local Chrome run reported a mismatch in the pass change test. Five repeats passed. The cause remains unknown.

### Independent motion in a separate renderer

A second WebGPU study used the same GPU and resolution. It kept 1,024 vessels visible. Each active vessel received four independent angles. A compute pass calculated the part matrices. The camera and spotlight moved throughout the test.

| Active vessels | Full light update | Update five fields and keep CPU values current |
| ---: | ---: | ---: |
| 128 | 0.852 ms | 0.667 ms |
| 1,024 | 0.898 ms | 0.683 ms |

Each value is the mean CPU submission time per frame for 192 control frames across four trials. All methods shared projection buffers within a pass. One partial update method supplied five fields to the standard writer. The other updated the same fields in saved copies of the lighting and shadow blocks. The table compares the full update with the second method. All methods uploaded the complete blocks. All 240 image comparisons with the full update matched.

The median frame interval stayed at 16.7 ms. With 1,024 active vessels, the median combined GPU pass time stayed at 3.277 ms. These results apply to the test scene only. They do not measure the proposed factory.

The study supports a separation of shared geometry and mutable state. A future animation extension must keep independent poses separate from the immutable asset. A partial update must preserve the poses of inactive placements. A change in visible order must preserve the association between each placement and its pose. Animation and uniform packing remain outside this proposal.

### Acceptance tests

Before accepting the first implementation:

- Compare each update with a full refresh for both strategies. Move one placement, hide and restore it, change the order, then remove and replace it. Check the visible count and record values. Repeat after a camera change and a change between passes.
- Share one geometry between two placements. Update one placement and check that the other placement retains its transform. Repeat after a change in visible order.
- Run the two-graph lifetime test with real asset batches. Check capacity overflow, teardown after failure, repeated updates and device isolation.
- Compare a nested assembly against separate reference draws on WebGL 2 and WebGPU. Include nonuniform scales, a repeated leaf name in different groups and a hidden placement. Verify winding, normals, material boundaries and part lookup.
- Compare instance and merge strategies at equal detail. Record preparation time, geometry and instance bytes, draw count, CPU submission time and GPU time separately. Vary the number of parts and placements independently. Report missing GPU timer support explicitly.
- Keep the public example independent of private application data. Check that importing the factory adds no glTF parser or Three.js dependency.

## Scope and rollout

Start with a small luma.gl experiment using existing boxes and cylinders. Add static merging only after the instance path passes the reference tests. Develop math.gl shape proposals in parallel. Preserve all existing constructors and glTF behavior.

Defer transparent sorting across assets, textures, animation, automatic simplification, geographic coordinates and serialization. A later detail selection proposal should evaluate existing scenegraph LOD metadata and accept projected coverage from the host view.

## Questions for maintainers

1. Should this factory live in the scenegraph entry point or start as an example that implements the existing asset interface?
2. The material callback now returns a `PBRMaterial`. Is it acceptable to bind the first version to this shading model?
3. Does `createScenegraphAssetFromNodes` describe the input tree more clearly than `createScenegraphAssetFromGeometry`? The latter identifies the source of the mesh data and distinguishes geometry leaves from arbitrary nodes.
4. The draft supports mirrored parts and rejects mirrored placements. Should placements support reflections in the first release?
5. Is a part path lookup enough for the first release, or should the graph expose stable placement IDs before picking support ships?
