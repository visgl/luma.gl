# Type Alias: GPUGeometryProps

> **GPUGeometryProps** = `ResourceProps` & `object`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:13](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L13)

Properties used to create a [GPUGeometry](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).

## Type Declaration[​](#type-declaration "Direct link to Type Declaration")

### attributes[​](#attributes "Direct link to attributes")

> **attributes**: `Record`<`string`, `Buffer`>

GPU vertex buffers, keyed by buffer layout name.

### bufferLayout[​](#bufferlayout "Direct link to bufferLayout")

> **bufferLayout**: `BufferLayout`\[]

Buffer layout matching the supplied GPU vertex buffers.

### id?[​](#id "Direct link to id?")

> `optional` **id?**: `string`

Application-provided identifier.

### indices?[​](#indices "Direct link to indices?")

> `optional` **indices?**: `Buffer` | `null`

Optional GPU index buffer.

### topology[​](#topology "Direct link to topology")

> **topology**: `"point-list"` | `"line-list"` | `"line-strip"` | `"triangle-list"` | `"triangle-strip"`

Determines how vertices are assembled into primitives.

### vertexCount[​](#vertexcount "Direct link to vertexCount")

> **vertexCount**: `number`

Draw vertex count.
