# Type Alias: CopyImageDataOptions

> **CopyImageDataOptions** = `object`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:108](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L108)

Options for copyImageData

## Properties[​](#properties "Direct link to Properties")

### aspect?[​](#aspect "Direct link to aspect?")

> `optional` **aspect?**: `"all"` | `"stencil-only"` | `"depth-only"`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:134](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L134)

When copying into depth stencil textures (default 'all')

***

### byteOffset?[​](#byteoffset "Direct link to byteOffset?")

> `optional` **byteOffset?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:112](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L112)

Offset into the data (in addition to any offset built-in to the ArrayBufferView)

***

### bytesPerRow?[​](#bytesperrow "Direct link to bytesPerRow?")

> `optional` **bytesPerRow?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:114](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L114)

The stride, in bytes, between successive texel rows in the CPU source data. Tightly packed uploads can omit this.

***

### data[​](#data "Direct link to data")

> **data**: `ArrayBuffer` | `SharedArrayBuffer` | `ArrayBufferView`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:110](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L110)

Data to copy (array of bytes)

***

### ~~depth?~~[​](#depth "Direct link to depth")

> `optional` **depth?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:124](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L124)

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use `depthOrArrayLayers`

***

### depthOrArrayLayers?[​](#depthorarraylayers "Direct link to depthOrArrayLayers?")

> `optional` **depthOrArrayLayers?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:122](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L122)

Copy depth or number of layers

***

### height?[​](#height "Direct link to height?")

> `optional` **height?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:120](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L120)

Height to copy

***

### mipLevel?[​](#miplevel "Direct link to mipLevel?")

> `optional` **mipLevel?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:132](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L132)

Which mip-level to copy into (default 0)

***

### rowsPerImage?[​](#rowsperimage "Direct link to rowsPerImage?")

> `optional` **rowsPerImage?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:116](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L116)

Number of rows that make up one image when uploading multiple layers or depth slices from CPU memory.

***

### width?[​](#width "Direct link to width?")

> `optional` **width?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:118](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L118)

Width to copy

***

### x?[​](#x "Direct link to x?")

> `optional` **x?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:126](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L126)

Start copying into offset x (default 0)

***

### y?[​](#y "Direct link to y?")

> `optional` **y?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:128](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L128)

Start copying into offset y (default 0)

***

### z?[​](#z "Direct link to z?")

> `optional` **z?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:130](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L130)

Start copying from depth layer z (default 0)
