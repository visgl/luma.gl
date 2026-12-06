# Type Alias: CopyElementImageOptions

> **CopyElementImageOptions** = `object`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:72](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L72)

Options for Texture.copyElementImage

## Properties[​](#properties "Direct link to Properties")

### aspect?[​](#aspect "Direct link to aspect?")

> `optional` **aspect?**: `"all"` | `"stencil-only"` | `"depth-only"`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:98](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L98)

When copying into depth stencil textures (default 'all')

***

### colorSpace?[​](#colorspace "Direct link to colorSpace?")

> `optional` **colorSpace?**: `"srgb"`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:100](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L100)

Specific color space of image data

***

### depth?[​](#depth "Direct link to depth?")

> `optional` **depth?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:88](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L88)

Copy depth, number of layers/depth slices(default 1)

***

### element[​](#element "Direct link to element")

> **element**: `Element`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:74](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L74)

DOM element rendered by the browser into the texture.

***

### flipY?[​](#flipy "Direct link to flipY?")

> `optional` **flipY?**: `boolean`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:104](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L104)

Whether to flip the image vertically

***

### height[​](#height "Direct link to height")

> **height**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:78](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L78)

Copy area height in pixels.

***

### mipLevel?[​](#miplevel "Direct link to mipLevel?")

> `optional` **mipLevel?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:96](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L96)

Which mip-level to copy into (default 0)

***

### premultipliedAlpha?[​](#premultipliedalpha "Direct link to premultipliedAlpha?")

> `optional` **premultipliedAlpha?**: `boolean`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:102](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L102)

load as premultiplied alpha

***

### sourceHeight?[​](#sourceheight "Direct link to sourceHeight?")

> `optional` **sourceHeight?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:86](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L86)

Copy area height in source CSS pixels. Defaults to destination height.

***

### sourceWidth?[​](#sourcewidth "Direct link to sourceWidth?")

> `optional` **sourceWidth?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:84](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L84)

Copy area width in source CSS pixels. Defaults to destination width.

***

### sourceX?[​](#sourcex "Direct link to sourceX?")

> `optional` **sourceX?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:80](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L80)

Start copying from source offset x (default 0)

***

### sourceY?[​](#sourcey "Direct link to sourceY?")

> `optional` **sourceY?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:82](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L82)

Start copying from source offset y (default 0)

***

### width[​](#width "Direct link to width")

> **width**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:76](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L76)

Copy area width in pixels.

***

### x?[​](#x "Direct link to x?")

> `optional` **x?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:90](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L90)

Start copying into offset x (default 0)

***

### y?[​](#y "Direct link to y?")

> `optional` **y?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:92](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L92)

Start copying into offset y (default 0)

***

### z?[​](#z "Direct link to z?")

> `optional` **z?**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:94](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L94)

Start copying into layer / depth slice z (default 0)
