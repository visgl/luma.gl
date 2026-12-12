import {AttributeInlineExample} from '@site/src/components/docs/attribute-inline-example';
import {GpuGuideDocsTabs} from '@site/src/components/docs/gpu-guide-docs-tabs';

# Attributes

<GpuGuideDocsTabs group="shader-data" active="attributes" />

A **vertex attribute** supplies a value such as a position or color to a vertex shader. For a triangle, the position attribute tells the GPU where to place each corner.

Select vertex 1. With a stride of 16 bytes and an offset of 0, its position starts at byte 16. Change the offset to 8 and watch which pair of numbers now determines that corner.

<AttributeInlineExample />

The **stride** is the distance in bytes between consecutive records. The **offset** is the distance from the start of a record to the attribute. Double the stride to skip every other row.

## Structure

A `ShaderLayout` describes the inputs the shader expects. A `BufferLayout` describes how to read those inputs from memory. For the diagram above, the shader expects a two-component position and the buffer supplies two consecutive floats.

```ts
const bufferLayout = [{
  name: 'vertices',
  byteStride: 16,
  attributes: [{attribute: 'position', format: 'float32x2', byteOffset: 8}]
}];
```

With vertex stepping, the GPU advances to the next record for each successive vertex. Use instance stepping for a value shared by all vertices of one instance, such as the position of a tree in a forest.

## VertexFormats

A vertex format tells the GPU how to decode the bytes of one attribute. `float32x2` reads two 32-bit floats, so each highlighted pair in the diagram occupies eight bytes.

See the [vertex format reference](/docs/packages/core/shadertypes/vertex-formats) for supported combinations and backend limits.

## Buffer Memory Layout

A buffer layout maps named shader inputs to fields in a record. A mesh might store a position as three floats and a color as four normalized bytes. Each field has its own format even when both share a buffer.

## Interleaved Data

Interleaving stores several attributes for one vertex next to each other. For a mesh with a 12-byte position followed by a 4-byte color, set `byteStride` to 16 and the two `byteOffset` values to 0 and 12.

Compare [packed, interleaved and segmented layouts](./gpu-memory-layouts.md) or see [Tabular data in WGSL](./tabular-data-in-wgsl) for storage buffers.

## Binding Buffers

Binding associates a buffer with the name in its layout. For the `vertices` layout above, call `model.setAttributes({vertices: vertexBuffer})` before drawing. The GPU reads `position` from the selected field in that buffer.

## Index Buffers

An index buffer lists the vertices to use in draw order. Two triangles that form a rectangle can share four vertices by drawing indices `0, 1, 2, 2, 1, 3`.

For indexed `line-strip` and `triangle-strip` draws, a **primitive restart index** ends the current strip. The next index starts a new strip in the same draw call. The restart index is `0xffff` for 16-bit indices and `0xffffffff` for 32-bit indices.

For example, this `line-strip` draws two paths, `0 → 1 → 2` and `3 → 4`, with no line between vertices 2 and 3.

```js
const indices = new Uint16Array([0, 1, 2, 0xffff, 3, 4]);
```

WebGPU requires an indexed strip pipeline’s `stripIndexFormat` to match the bound index buffer’s format, even when the data contains no restart index. See the [WebGPU definition of `stripIndexFormat`](https://www.w3.org/TR/webgpu/#dom-gpuprimitivestate-stripindexformat).
