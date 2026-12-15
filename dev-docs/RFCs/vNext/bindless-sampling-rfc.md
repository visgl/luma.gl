# Bindless texture sampling in luma.gl and deck.gl

**Status** Draft · **Target** vNext · **First use case** Flat raster imagery tiles

## Decision requested

Let the renderer own one sampling table per device and renderer context. Layers
register borrowed texture views and samplers before a render pass. Models receive
integer indices through instance or material data. Begin with an opt-in imagery
batch in deck.gl and retain ordinary bindings for every existing layer.

[Core support](https://github.com/visgl/luma.gl/pull/4378) already exists. The
[prototype](../../../test/bench/bindless-tiles/render-tiles.ts) exercises the
existing luma.gl `Model`. The registry and deck.gl hooks below are proposals.
This RFC leaves the public API and deck.gl runtime unchanged.

## Why start with imagery?

A viewport can contain dozens of tiles with the same geometry, projection and
sampling policy. Today an application commonly creates a `BitmapLayer` for
each tile. A texture change alone can prevent a single instanced draw. A
resource table lets each instance select its image while all instances use one
pipeline. It also lets a renderer keep separately allocated images when tiles
arrive or leave independently.

There are two separate decisions. Resource registration determines where a
shader finds each image. Batching determines which draws can be combined.
Registering an existing collection of independent models will not combine
their draws automatically.

## Run the tiled imagery proof of concept

From the luma.gl repository root, install dependencies and build the workspace
packages, then start the local demo.

```sh
yarn install
yarn build
yarn vite test/bench/bindless-tiles
```

Open the printed local URL in a WebGPU browser. Change **Tile grid** to
compare the rendered images. The page decodes the globe example's local
[Earth image](../../../examples/showcase/globe/public/earth.jpg) into a
512 × 256 RGBA raster, splits it into independent textures and reads back
the output of each path. It checks every channel against the input, including
tile boundaries. It needs no network tile service.

| Grid | Per-tile draws | Array draws | Table draws | Slots including sampler |
| --- | ---: | ---: | ---: | ---: |
| 4 × 2 | 8 | 1 | 1 | 9 |
| 8 × 4 | 32 | 1 | 1 | 33 |
| 16 × 8 | 128 | 1 | 1 | 129 |

![At 128 tiles the baseline uses 128 draws and the array and table use one draw each](./images/bindless-tiles-128.png)

Chrome 159 on Apple M2 reproduced these counts with all 131,072 pixels
matching for every grid on all three paths. Chromium 151 ran the array and
baseline paths and reused the baseline preview in the third panel.

Both instanced models use a `uint32x4` attribute. The table model reads
`[column, row, textureViewSlot, samplerSlot]`. The array model reads
`[column, row, layer, 0]`. The layer and slot indices reach the fragment
shader through flat interpolation. The array uses one `texture_2d_array<f32>`
with one layer per tile, populated in reverse order before timing. All paths
use the same nearest sampler and explicit mip level zero.

The prototype isolates sampling and draw count. It does not measure frame time,
load a live tileset or simulate deck.gl's projection, picking or cache.

The [browser test](../../../modules/engine/test/api/model/bindless-tiles.spec.ts)
uses a deterministic coordinate pattern to catch tile swaps, axis flips,
sampling errors and missing fragments. Run it with
`yarn test-headless modules/engine/test/api/model/bindless-tiles.spec.ts`.
Verify the resource-table result on a browser that exposes the feature.
A fallback-only run establishes portable coverage.

### CPU and GPU timings

The page benchmarks all three grids. Use **Run again** to repeat the comparison.
Each row shows median milliseconds per pass over 21 rounds after five warmups.
The starting path rotates each round. Speedup divides baseline time by array or table time
before rounding. A value above 1× favors batching. Missing features and
unresolved timings produce dashes.

- CPU measures JavaScript encoding and submission for 32 passes, each submitted
  separately, divided by 32. The queue wait is outside the timer.
- GPU uses a separate submission of 32 passes. Divide the interval from the
  first pass start to the last pass end by 32 to count overlapping work once.
  This measures throughput. CPU and GPU measurements cannot be added.

All paths reuse resident textures and models. Setup, upload and readback are
excluded. The final run of three on Apple M2 in headless Chrome 159 with
`--enable-unsafe-webgpu --ignore-gpu-blocklist` produced these results.

| Timer | Tiles | Baseline (ms) | Array (ms) | Array speedup | Table (ms) | Table speedup |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| CPU | 8 | 0.1000 | 0.0563 | 1.78× | 0.0562 | 1.78× |
| CPU | 32 | 0.2656 | 0.0437 | 6.07× | 0.0406 | 6.54× |
| CPU | 128 | 0.5812 | 0.0281 | 20.67× | 0.0281 | 20.67× |
| GPU | 8 | 0.1684 | 0.1693 | 0.99× | 0.1932 | 0.87× |
| GPU | 32 | 0.1721 | 0.1653 | 1.04× | 0.1187 | 1.45× |
| GPU | 128 | 0.1324 | 0.1775 | 0.75× | 0.1592 | 0.83× |

Across three runs at 128 tiles, CPU speedup was 19.60–23.22× for the array
and 20.67–21.78× for the table. GPU speedup ranged from 0.75–1.14× for the
array and 0.79–1.49× for the table. Both approaches reduced CPU work.
Neither consistently won on the GPU. These measurements exclude the cost
of maintaining the array or table as tiles load and expire.

![Chrome 159 renders identical imagery with 32 ordinary draws, one array draw and one resource-table draw, with timing results for all grids](./images/bindless-tiles.png)

<details>
<summary>Chromium 151 fallback without resource tables</summary>

![Chromium shows baseline and array timings with unavailable table results marked by dashes](./images/bindless-tiles-fallback.png)

</details>

## luma.gl design

### Request and select a path

Request `optionalFeatures: ['sampling-resource-table']` during WebGPU device
creation. Preserve any other optional features. Inspect the enabled
`device.features` again for an externally supplied device. Use the
[Device API](../../../docs/packages/core/api/device.md#createresourcetable)
for allocation, borrowing and pass binding.

- Select the table source only for a supported device, compatible texture
  views and an available table. The prototype creates single-sampled
  `rgba8unorm` textures with `Texture.SAMPLE | Texture.COPY_DST`.
  Chromium's experimental implementation requires sample-only views.
- Generate a complete WGSL variant with the required extension directive
  before declarations. Chromium currently uses
  `enable chromium_experimental_resource_table;`. Centralize the spelling
  selection in a future shader helper. Ordinary WGSL contains no table syntax.
- Keep the existing WebGL2 GLSL implementation. Unsupported WebGPU devices
  keep ordinary texture and sampler bindings. Report shader validation failures
  on a selected path so a broken implementation cannot masquerade as a fallback.

### Model and shader contract

One slot holds a `TextureView` **or** a `Sampler`. The example reserves slot zero
for a shared sampler. It inserts views in reverse order to expose code that
assumes the instance number equals the slot. The four unsigned instance fields
are grid column, grid row, view slot and sampler slot.

```ts
const table = device.createResourceTable({
  size: tiles.length + 1,
  slots: {0: sampler}
});
const viewSlot = table.insert(tile.view);
records.set([column, row, viewSlot, 0], instance * 4);

// After all records and entries are ready
const pass = device.beginRenderPass({framebuffer, resourceTable: table});
model.draw(pass);
pass.end();
device.submit();
```

The vertex stage forwards a flat pair of indices. The fragment stage reads
the selected resources using the sampling types declared by the shader.

```wgsl
let imageView = getResource<texture_2d<f32>>(input.slots.x);
let imageSampler = getResource<sampler>(input.slots.y);
return textureSampleLevel(imageView, imageSampler, input.uv, 0.0);
```

Use an explicit `shaderLayout.usesResourceTable: true` for this pipeline.
Retain ordinary bindings for camera, layer and material uniforms. Separate
pipeline variants by shader source and layout, including the table flag.
Keep slot values and table identity out of pipeline keys. A compatible change
of image should update instance data without recompiling the pipeline.
Shader modules should declare the sampling types they need and supply both
reader variants. Avoid rewriting arbitrary WGSL or silently converting every
`Model.setBindings` call.

### Proposed renderer-owned registry

A single render pass selects its table at creation. Independently maintained
layers cannot swap tables while drawing. Scope the registry to the renderer
so multiple Deck instances sharing a device can finalize independently.
A standalone luma.gl application may supply its own registry. Keep this helper
internal until a second workload demonstrates the same needs.

| Phase | Responsibility |
| --- | --- |
| Acquire | Return an opaque lease for a view and sampler from this device. Deduplicate by object identity with separate reference counts. Two views of the same texture may expose different mip or layer ranges. |
| Prepare | Resolve leases to a pair of slots and a table generation. Validate sample type, view dimension, usage and sampler compatibility. Populate the entire batch before opening a pass. |
| Draw | Freeze the table generation and instance records through submission. Keep the backing textures alive. Ordinary models can use their bind groups in the same pass. |
| Release | Drop the lease on replacement, eviction or finalization. Retire each zero-reference slot only after all encoders referencing it have been submitted or discarded. |
| Reuse | Let the backend allocate a free slot. A removed slot may still be unavailable while earlier GPU work completes. Never recycle an index by writing over a live entry. |
| Reset | On device loss or renderer destruction, invalidate leases and cached records. Destroy owned tables and samplers. Recreate registrations from live layer state on a replacement device. |

Start with bounded capacity. Reserve space for all missing unique entries of
a batch, including new samplers. Roll back partial acquisitions on failure.
When capacity is exhausted, draw that batch with ordinary bindings in its
original order. A future grow operation would build a replacement between
passes, invalidate records by generation and retire the old table after use.
Never use a stale index or silently omit tiles. Release borrowed resources
through their original owners. Registration does not call `table.adopt`.

## deck.gl integration

The first consumer should be an opt-in imagery-specific layer using existing
tileset selection. Preserve arbitrary `TileLayer.renderSubLayers` callbacks
and cached sublayer identity. An application callback can return several
layers, attach extensions or change draw order, so the renderer cannot safely
infer a batch from the presence of a bitmap alone.

1. **Device and renderer.** [Deck](https://github.com/visgl/deck.gl/blob/master/modules/core/src/lib/deck.ts)
   can opt in through `deviceProps.optionalFeatures`. Create the registry
   lazily in the renderer and expose a scoped registration interface through
   layer context. Respect the capabilities of injected devices and host-owned
   passes. A host that cannot supply a table uses ordinary sampling.
2. **Load and update.** Reuse the selection and refinement rules of
   [TileLayer](https://github.com/visgl/deck.gl/blob/master/modules/geo-layers/src/tile-layer/tile-layer.ts).
   Acquire a lease when uploaded imagery becomes usable. Keep a tile-content
   revision alongside its lease so a late asynchronous load cannot replace a
   newer image. Release the old lease on replacement or unload. Hiding a
   cached tile does not evict its content. Handle finalization and transfer
   of layer state without releasing a lease twice.
3. **Prepare visible batches.** After visibility, culling and refinement,
   build one ordered list per physical viewport. Each record carries projected
   bounds, UV bounds, opacity, slots and a stable picking key. Keep tile keys
   and content revisions separate from slot numbers. Preserve parent/child
   coverage and world copies. Only combine contiguous compatible records
   with matching pipeline, coordinate system, depth, blend, clipping and
   extension state. Preserve translucent order. Use existing sublayers for
   unsupported geometry, extensions and projection modes.
4. **Begin the pass.** [LayersPass](https://github.com/visgl/deck.gl/blob/master/modules/core/src/passes/layers-pass.ts)
   computes layer parameters and then opens each WebGPU viewport pass. Resolve
   registrations before that `beginRenderPass` call. Supply the table only
   when needed. Keep the existing per-viewport submission boundary. Draw
   methods consume the prepared records without mutating the table.
5. **Picking and effects.** Initially keep the legacy picking pass and
   [BitmapLayer](https://github.com/visgl/deck.gl/blob/master/modules/layers/src/bitmap-layer/bitmap-layer.ts)
   hit semantics. Retain the source tile, sublayer and bitmap coordinates
   for `getPickingInfo` and highlighting. A future batched picker must resolve
   its picking key through a snapshot retained until async readback completes.
   Evaluate every additional pass independently, including masks and effects.

A view replacement between two viewports must leave the first submission
valid. A tile unload during an asynchronous pick must never cause the old
hit to resolve to a new tile that inherited its slot.

## Alternatives and acceptance criteria

- **Ordinary bindings** remain the baseline for small batches, fallback and
  general-purpose layers. They avoid registration and residency overhead.
- **Texture arrays** can already batch equally sized, equally formatted
  tiles. They are an important comparator for this exact grid. Test their
  upload, layer limit and replacement costs before selecting a default.
- **Atlases** also reduce draws. They require packing, gutters and a policy
  for filtering, mipmaps and eviction. Independent images avoid those copies
  when the producer already owns suitable textures.

Before proposing production enablement, compare all three approaches against
the table on a moving map. Record CPU encoding, GPU timestamps, frame latency,
upload bytes, live memory, unique samplers and table occupancy under churn.
Include a second GPU backend. Check pixel and picking parity at fractional
zoom, tile edges, overzoom, antimeridian crossings and refinement transitions.
Exercise multiple views, eviction during readback, exhausted capacity, device
loss and a host-supplied pass without a table. Keep the feature opt-in until
these tests establish a practical advantage and reliable fallback.

Open questions are whether the first deck.gl consumer belongs in an imagery
layer or a dedicated tile sublayer, and whether a shared registry should
eventually live in luma.gl's engine. Track changes to the upstream
[WebGPU bindless proposal](https://github.com/gpuweb/gpuweb/blob/main/proposals/bindless.md)
before committing to a stable API.
