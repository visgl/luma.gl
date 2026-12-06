# Type Alias: CopyExternalImageOptions

> **CopyExternalImageOptions** = `object`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L32)

Options for Texture.copyExternalImage

## Properties[​](#properties "Direct link to Properties")

### aspect?[​](#aspect "Direct link to aspect?")

> `optional` **aspect?**: `"all"` | `"stencil-only"` | `"depth-only"`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:54](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L54)

When copying into depth stencil textures (default 'all')

***

### colorSpace?[​](#colorspace "Direct link to colorSpace?")

> `optional` **colorSpace?**: `"srgb"`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:56](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L56)

Specific color space of image data

***

### depth?[​](#depth "Direct link to depth?")

> `optional` **depth?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:44](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L44)

Copy depth, number of layers/depth slices(default 1)

***

### flipY?[​](#flipy "Direct link to flipY?")

> `optional` **flipY?**: `boolean`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:68](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L68)

Whether to flip the image vertically (default false). On WebGL, this option does not apply to ImageBitmap sources. Supply `imageOrientation: 'flipY'` or `'from-image'` when calling `createImageBitmap()` instead.

***

### height?[​](#height "Direct link to height?")

> `optional` **height?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:42](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L42)

Copy area height (default 1)

***

### image[​](#image "Direct link to image")

> **image**: [`ExternalImage`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ExternalImage.md)

Defined in: [modules/core/src/api/adapter/resources/texture.ts:34](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L34)

Image

***

### mipLevel?[​](#miplevel "Direct link to mipLevel?")

> `optional` **mipLevel?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:52](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L52)

Which mip-level to copy into (default 0)

***

### premultipliedAlpha?[​](#premultipliedalpha "Direct link to premultipliedAlpha?")

> `optional` **premultipliedAlpha?**: `boolean`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:62](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L62)

Whether to premultiply alpha (default false). On WebGL, this option does not apply to ImageBitmap sources. Supply `premultiplyAlpha: 'premultiply'` or `'none'` when calling `createImageBitmap()` instead.

***

### sourceX?[​](#sourcex "Direct link to sourceX?")

> `optional` **sourceX?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:36](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L36)

Copy from image x offset (default 0)

***

### sourceY?[​](#sourcey "Direct link to sourceY?")

> `optional` **sourceY?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:38](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L38)

Copy from image y offset (default 0)

***

### width?[​](#width "Direct link to width?")

> `optional` **width?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:40](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L40)

Copy area width (default 1)

***

### x?[​](#x "Direct link to x?")

> `optional` **x?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:46](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L46)

Start copying into offset x (default 0)

***

### y?[​](#y "Direct link to y?")

> `optional` **y?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:48](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L48)

Start copying into offset y (default 0)

***

### z?[​](#z "Direct link to z?")

> `optional` **z?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:50](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L50)

Start copying into layer / depth slice z (default 0)
