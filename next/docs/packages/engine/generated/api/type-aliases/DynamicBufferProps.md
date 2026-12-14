# Type Alias: DynamicBufferProps

> **DynamicBufferProps** = `Omit`<`BufferProps`, `"handle"` | `"onMapped"`> & `ResourceProps` & `object`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:10

Construction props for a [DynamicBuffer](https://luma.gl/next/docs/packages/engine/generated/api/classes/DynamicBuffer.md).

## Type Declaration[​](#type-declaration "Direct link to Type Declaration")

### buffer?[​](#buffer "Direct link to buffer?")

> `optional` **buffer?**: `Buffer`

Existing immutable buffer to expose through this dynamic wrapper without copying.

### debugData?[​](#debugdata "Direct link to debugData?")

> `optional` **debugData?**: `DynamicBufferDebugProps`

Enables and optionally sizes the CPU-side debug mirror.
