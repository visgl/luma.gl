# Type Alias: DynamicBufferRange

> **DynamicBufferRange** = `object`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:19

Binding range that may point at either a Buffer or a [DynamicBuffer](https://luma.gl/next/docs/packages/engine/generated/api/classes/DynamicBuffer.md).

## Properties[​](#properties "Direct link to Properties")

### buffer[​](#buffer "Direct link to buffer")

> **buffer**: [`BufferBindingSource`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/BufferBindingSource.md)

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:21

Buffer source for the binding range.

***

### offset?[​](#offset "Direct link to offset?")

> `optional` **offset?**: `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:23

Byte offset into the current backing buffer.

***

### size?[​](#size "Direct link to size?")

> `optional` **size?**: `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:25

Byte length of the binding range.
