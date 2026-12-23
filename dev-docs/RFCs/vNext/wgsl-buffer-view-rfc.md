# WGSL `buffer_view` support in luma.gl

**Status** Draft · **Target** vNext · **Scope** WebGPU compute kernels

## Decision requested

Support typed reads from an already packed storage buffer through the existing
`Device`, `Buffer`, `ShaderLayout` and Graph `Kernel` APIs. Keep portable word
loads as the default for library kernels. Prototype a second WGSL source only
where it makes a mixed layout easier to express or demonstrably improves a workload.

The first candidate is a gather over packed indices and values. Defer a public
view constructor, a general shader transformation and changes to the projection compiler.

## Motivation

Consider a producer that supplies one buffer containing a row count, an index
column and a value column. With three rows the indices start at byte 4 and the
values at byte 16. Both offsets allow aligned scalar reads. They may fail the
device's alignment requirement for separate storage bindings.

A kernel can bind the entire range once today and decode words manually.
WGSL [buffer views](https://gpuweb.github.io/gpuweb/wgsl/#bufferArrayView-builtin)
let the shader describe each region with its own type and length. Both approaches
use one input binding, keep the same bytes and avoid a copy. The potential gain
is clearer access to mixed data. Packing separate buffers would have its own cost.

## What we know

- [Packed gather, #4376](https://github.com/visgl/luma.gl/pull/4376) exercises
  both sources through `GPUCommandGraph` with an explicit layout. The
  [test](../../../modules/graph/test/api/graph/gpu-buffer-view.spec.ts)
  verifies that indices `[2, 0, 1]` select `[0.125, -2.5, 7]` from
  `[-2.5, 7, 0.125]`. The [usage guide](../../../docs/packages/graph/api/gpu-data-view.mdx)
  shows the shader.
- [Projection experiment, #4383](https://github.com/visgl/luma.gl/pull/4383)
  uses the production Web Mercator compiler and changes the parameter reader
  in the test. Both GPU paths produced byte-identical coordinates and validity
  for 262,144 positions on Chrome 159 and Apple M2.

| Web Mercator parameter reader | Median GPU pass | Speedup |
| --- | ---: | ---: |
| Word loads and `bitcast` | 0.061250 ms | 1.00× |
| `bufferView<f32>` | 0.061166 ms | 1.00× |

Each figure is the median of five run medians. Each run alternated the two
paths, discarded three warmups per path and measured nine passes per path.
Speedup is word time divided by view time. The range was 0.98× to 1.02×.
This gives no reason to change the projector. Its small shared parameter block
says little about indirect reads across a large column or about other GPUs.

## Runnable proof of concept

The [packed gather implementation](../../../modules/graph/test/api/graph/packed-gather.ts)
is a test helper built on `Kernel`. It compiles one reader and borrows buffers at
dispatch time. It adds no package export. The [browser tests](../../../modules/graph/test/api/graph/gpu-buffer-view.spec.ts)
exercise both a graph pass and direct dispatch.

```sh
LUMA_TEST_BROWSER_GROUP=compute yarn test-headless --reporter=verbose modules/graph/test/api/graph/gpu-buffer-view.spec.ts
```

The typed-only case skips when the browser lacks `buffer_view`. The opt-in
case still runs and verifies that the portable reader was selected. To run
both readers, use a browser reporting the WGSL language feature.

```ts
// In a compute pass, read a subrange of a larger storage buffer.
const gather = createPackedGather(device, {
  capacity: 257,
  headerWords: 3,
  preferTypedReads: true
});
gather.dispatch(computePass, packed, result, byteOffset);
// Reuse across passes. Call gather.destroy() when the last dispatch is submitted.
```

The binding starts at a storage-aligned byte offset. Its first word gives the
active count. Two padding words precede the indices in this example. Values
start immediately after the **active** indices, including when the count
shrinks between dispatches. The input reserves space for the header plus
eight bytes per capacity row. The output reserves four bytes per capacity row.

The helper rejects short or misaligned ranges and aliased buffers before
dispatch. The GPU checks the active count against output capacity before
forming any views. An oversized count clears the output. An out-of-range
index clears just that row. The tests also check empty input, one row,
duplicates, the last index and multiple workgroups against a CPU reference.
These are correctness checks. The projection timings above measure a separate
workload.

## Proposed programming model

Select a complete shader source before creating the kernel. An application
can opt in today by supplying its own two sources. For a library experiment,
keep the opt-in local to the kernel and make both paths selectable in tests.

```ts
const useViews = preferTypedReads && device.wgslLanguageFeatures.has('buffer_view');
const kernel = new Kernel(device, {
  source: useViews ? typedGatherSource : portableGatherSource,
  shaderLayout: {
    bindings: [
      {name: 'packed', type: 'read-only-storage', group: 0, location: 0},
      {name: 'result', type: 'storage', group: 0, location: 1}
    ]
  }
});
```

`preferTypedReads` is an application choice in this example. The language
feature requires no device feature request. Only the typed module includes
`requires buffer_view;`. Keep the directive before declarations. An unsupported
compiler must receive only the portable source. Include the selected source
in pipeline cache identity and surface compilation errors on the selected path.
WebGL behavior stays unchanged.

### One layout, two readers

The producer supplies a validated header and two contiguous scalar columns.
All offsets below are relative to the start of the bound range.

| Field | Byte offset | Byte length | Storage |
| --- | ---: | ---: | --- |
| Row count | 0 | 4 | `u32` |
| Indices | 4 | 4 × count | `array<u32>` |
| Values | 4 + 4 × count | 4 × count | `array<f32>` |

The shared entry point checks the row against the count before calling either
reader. The typed variant uses [`bufferView`](https://gpuweb.github.io/gpuweb/wgsl/#bufferView-builtin)
for the header and `bufferArrayView` for the columns. The third argument is a
**byte length**. An element count of three requires twelve bytes here.

```wgsl
requires buffer_view;
@group(0) @binding(0) var<storage, read> packed: buffer;

fn rowCount() -> u32 {
  return *bufferView<u32>(&packed, 0u);
}

fn gather(row: u32, count: u32) -> f32 {
  let columnBytes = 4u * count;
  let indices = bufferArrayView<array<u32>>(&packed, 4u, columnBytes);
  let values = bufferArrayView<array<f32>>(&packed, 4u + columnBytes, columnBytes);
  return (*values)[(*indices)[row]];
}
```

The portable module uses word indices for the same binding.

```wgsl
@group(0) @binding(0) var<storage, read> packed: array<u32>;

fn rowCount() -> u32 {
  return packed[0];
}

fn gather(row: u32, count: u32) -> f32 {
  let index = packed[1u + row];
  return bitcast<f32>(packed[1u + count + index]);
}
```

### Validation and ownership

- The producer guarantees a complete header, a count that fits both columns
  and the output, and every index below the count. For a bound size of at
  least four bytes, check `count <= floor((boundBytes - 4) / 8)` before
  multiplying. Also ensure byte arithmetic fits WGSL `u32`. For GPU-generated
  data enforce these invariants on the GPU. Skip empty work before forming views.
- Respect the device's binding limits and the [WGSL layout rules](https://gpuweb.github.io/gpuweb/wgsl/#alignment-and-size)
  for each region. A tightly packed 12-byte position needs three scalar reads
  if the WGSL array element would have a 16-byte stride.
- Graph tracks one storage read of the backing range. A WGSL view lives in the
  shader. The existing owner retains the buffer and its destruction obligation.
  `GPUDataView` continues to describe host-side layout. Preserve source chunks
  and require an explicit packing decision from the application or table layer.
- Limit this proposal to read-only input. Writable aliases, atomics, automatic
  reflection of member layouts and cross-backend emulation need separate designs.

## Rollout and acceptance criteria

1. Keep the merged gather as a compatibility test. Force portable execution on
   capable devices too. Cover zero and one row, duplicate and last indices,
   negative floats, a padded header and a nonzero aligned binding offset.
   Reject malformed ranges before dispatch. Compare each path with a CPU gather.
2. Run a representative indexed lookup on an already packed dataset. Compare
   sequential and shuffled indices at multiple sizes. Record GPU pass times,
   end-to-end times, adapter and browser, and run-to-run variation. If the
   input starts in separate buffers, include a separate-binding baseline and
   measure packing cost explicitly. Keep timing out of CI pass criteria.
3. Consider enabling a library variant only after parity on two independent
   GPU backends and a repeatable benefit that justifies maintaining two readers.
   A simpler implementation must reduce total maintained code, including the
   fallback. Otherwise retain the documented application pattern.

## Alternatives and open questions

Separate bindings remain the simplest option for independent, aligned buffers.
A fixed WGSL struct suits layouts known at compile time. The portable reader
already covers variable offsets with one binding. A new `BufferView` resource
would introduce ownership and binding questions without changing shader access.

- Which existing workload already receives packed mixed columns and would
  benefit enough to maintain both readers?
- If several kernels need this pattern, should a shared generator emit both
  readers from one physical layout? Revisit after a second concrete use case.
