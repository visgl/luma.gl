# Type Alias: TextureTransformProps

> **TextureTransformProps** = `Omit`<[`GPUVectorModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelProps.md), `"fs"`> & `ResourceProps` & `object`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:24](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L24)

Properties for creating a [TextureTransform](https://luma.gl/next/docs/packages/engine/generated/api/classes/TextureTransform.md)

## Type Declaration[​](#type-declaration "Direct link to Type Declaration")

### fs?[​](#fs "Direct link to fs?")

> `optional` **fs?**: [`GPUVectorModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelProps.md)\[`"fs"`]

### inputVectors?[​](#inputvectors "Direct link to inputVectors?")

> `optional` **inputVectors?**: [`GPUVectorModelInputs`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInputs.md)

Borrowed contiguous vectors mapped to vertex-buffer layout names.

### targetTexture[​](#targettexture "Direct link to targetTexture")

> **targetTexture**: `Texture`

### targetTextureChannels[​](#targettexturechannels "Direct link to targetTextureChannels")

> **targetTextureChannels**: `1` | `2` | `3` | `4`

### targetTextureVarying[​](#targettexturevarying "Direct link to targetTextureVarying")

> **targetTextureVarying**: `string`
