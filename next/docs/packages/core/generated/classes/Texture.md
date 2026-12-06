# Abstract Class: Texture

Defined in: [modules/core/src/api/adapter/resources/texture.ts:223](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L223)

Abstract Texture interface Texture Object <https://gpuweb.github.io/gpuweb/#gputexture>

## Extends[​](#extends "Direct link to Extends")

* [`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md)<`Omit`<[`TextureProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureProps.md), `"owner"`>>

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new Texture**(`device`, `props`, `backendProps?`): `Texture`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:280](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L280)

Do not use directly. Create with device.createTexture()

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

[`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

##### props[​](#props "Direct link to props")

[`TextureProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureProps.md)

##### backendProps?[​](#backendprops "Direct link to backendProps?")

###### byteAlignment?[​](#bytealignment "Direct link to byteAlignment?")

`number`

#### Returns[​](#returns "Direct link to Returns")

`Texture`

#### Overrides[​](#overrides "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`constructor`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### baseDimension[​](#basedimension "Direct link to baseDimension")

> `readonly` **baseDimension**: `"1d"` | `"2d"` | `"3d"`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:243](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L243)

base dimension of this texture

***

### byteAlignment[​](#bytealignment-1 "Direct link to byteAlignment")

> `readonly` **byteAlignment**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:257](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L257)

Rows are multiples of this length, padded with extra bytes if needed

***

### depth[​](#depth "Direct link to depth")

> `readonly` **depth**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:251](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L251)

depth of this texture

***

### device[​](#device-1 "Direct link to device")

> `abstract` `readonly` **device**: [`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:127](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L127)

The device that this resource is associated with

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`device`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#device)

***

### dimension[​](#dimension "Direct link to dimension")

> `readonly` **dimension**: `"1d"` | `"2d"` | `"2d-array"` | `"cube"` | `"cube-array"` | `"3d"`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:241](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L241)

dimension of this texture

***

### format[​](#format "Direct link to format")

> `readonly` **format**: [`TextureFormat`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureFormat.md)

Defined in: [modules/core/src/api/adapter/resources/texture.ts:245](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L245)

format of this texture

***

### handle[​](#handle "Direct link to handle")

> `abstract` `readonly` **handle**: `unknown`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:129](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L129)

The handle for the underlying resource, e.g. WebGL object or WebGPU handle

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`handle`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#handle)

***

### height[​](#height "Direct link to height")

> `readonly` **height**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:249](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L249)

height in pixels of this texture

***

### id[​](#id "Direct link to id")

> **id**: `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:121](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L121)

props.id, for debugging.

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`id`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#id)

***

### isReady[​](#isready "Direct link to isReady")

> `readonly` **isReady**: `boolean` = `true`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:266](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L266)

isReady is always true. It is provided for type compatibility with DynamicTexture.

***

### mipLevels[​](#miplevels "Direct link to mipLevels")

> `readonly` **mipLevels**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:253](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L253)

mip levels in this texture

***

### props[​](#props-1 "Direct link to props")

> `readonly` **props**: `Required`<`Props`>

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:123](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L123)

The props that this resource was created with

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`props`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#props-1)

***

### ready[​](#ready "Direct link to ready")

> `readonly` **ready**: `Promise`<`Texture`>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:264](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L264)

The ready promise is always resolved. It is provided for type compatibility with DynamicTexture.

***

### sampler[​](#sampler "Direct link to sampler")

> `abstract` **sampler**: [`Sampler`](https://luma.gl/next/docs/packages/core/generated/classes/Sampler.md)

Defined in: [modules/core/src/api/adapter/resources/texture.ts:259](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L259)

Default sampler for this texture

***

### samples[​](#samples "Direct link to samples")

> `readonly` **samples**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:255](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L255)

sample count

***

### updateTimestamp[​](#updatetimestamp "Direct link to updateTimestamp")

> **updateTimestamp**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:269](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L269)

"Time" of last update. Monotonically increasing timestamp. TODO move to DynamicTexture?

***

### userData[​](#userdata "Direct link to userData")

> `readonly` **userData**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:125](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L125)

User data object, reserved for the application

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`userData`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#userdata)

***

### view[​](#view "Direct link to view")

> `abstract` **view**: [`TextureView`](https://luma.gl/next/docs/packages/core/generated/classes/TextureView.md)

Defined in: [modules/core/src/api/adapter/resources/texture.ts:261](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L261)

Default view for this texture

***

### width[​](#width "Direct link to width")

> `readonly` **width**: `number`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:247](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L247)

width in pixels of this texture

***

### COPY\_DST[​](#copy_dst "Direct link to COPY_DST")

> `static` **COPY\_DST**: `number` = `0x02`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:233](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L233)

he texture can be used as the destination of a copy or write operation

***

### COPY\_SRC[​](#copy_src "Direct link to COPY_SRC")

> `static` **COPY\_SRC**: `number` = `0x01`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:231](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L231)

The texture can be used as the source of a copy operation

***

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<`Omit`<[`TextureProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureProps.md), `"owner"`>>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:746](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L746)

Default properties for resource

#### Overrides[​](#overrides-1 "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`defaultProps`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#defaultprops)

***

### RENDER[​](#render "Direct link to RENDER")

> `static` **RENDER**: `number` = `0x10`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:229](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L229)

The texture can be used as a color or depth/stencil attachment in a render pass

***

### ~~RENDER\_ATTACHMENT~~[​](#render_attachment "Direct link to render_attachment")

> `static` **RENDER\_ATTACHMENT**: `number` = `0x10`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:238](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L238)

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use Texture.RENDER

***

### SAMPLE[​](#sample "Direct link to SAMPLE")

> `static` **SAMPLE**: `number` = `0x04`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:225](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L225)

The texture can be bound for use as a sampled texture in a shader

***

### STORAGE[​](#storage "Direct link to STORAGE")

> `static` **STORAGE**: `number` = `0x08`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:227](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L227)

The texture can be bound for use as a storage texture in a shader

***

### ~~TEXTURE~~[​](#texture "Direct link to texture")

> `static` **TEXTURE**: `number` = `0x04`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:236](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L236)

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

Use Texture.SAMPLE

## Accessors[​](#accessors "Direct link to Accessors")

### \[toStringTag][​](#tostringtag "Direct link to \[toStringTag]")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **\[toStringTag]**(): `string`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:271](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L271)

##### Returns[​](#returns-1 "Direct link to Returns")

`string`

#### Overrides[​](#overrides-2 "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`[toStringTag]`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tostringtag)

***

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:58](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L58)

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-2 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`destroyed`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#destroyed)

***

### isHandleBorrowed[​](#ishandleborrowed "Direct link to isHandleBorrowed")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **isHandleBorrowed**(): `boolean`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L146)

Whether luma.gl may only reference the opaque externally owned resource handle.

##### Returns[​](#returns-3 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`isHandleBorrowed`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#ishandleborrowed)

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-3 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)\[]

Defined in: [modules/core/src/api/adapter/resources/resource.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L53)

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-4 "Direct link to Returns")

readonly [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)\[]

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`ownedResources`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-4 "Direct link to Get Signature")

> **get** **owner**(): [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L35)

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-5 "Direct link to Returns")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`owner`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#owner)

***

### ownsHandle[​](#ownshandle "Direct link to ownsHandle")

#### Get Signature[​](#get-signature-5 "Direct link to Get Signature")

> **get** **ownsHandle**(): `boolean`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:139](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L139)

Whether luma.gl created and owns the underlying resource handle.

##### Returns[​](#returns-6 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`ownsHandle`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#ownshandle)

## Methods[​](#methods "Direct link to Methods")

### \_initializeData()[​](#_initializedata "Direct link to _initializeData()")

> **\_initializeData**(`data`): `void`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:496](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L496)

Initialize texture with supplied props

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### data[​](#data "Direct link to data")

[`ExternalImage`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ExternalImage.md) | [`TypedArray`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TypedArray.md) | `null` | `undefined`

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

***

### \_normalizeCopyElementImageOptions()[​](#_normalizecopyelementimageoptions "Direct link to _normalizeCopyElementImageOptions()")

> **\_normalizeCopyElementImageOptions**(`options_`, `result?`): `Required`<[`CopyElementImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyElementImageOptions.md)>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:569](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L569)

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### options\_[​](#options_ "Direct link to options_")

[`CopyElementImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyElementImageOptions.md)

##### result?[​](#result "Direct link to result?")

`Required`<[`CopyElementImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyElementImageOptions.md)> = `...`

#### Returns[​](#returns-8 "Direct link to Returns")

`Required`<[`CopyElementImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyElementImageOptions.md)>

***

### \_normalizeCopyExternalImageOptions()[​](#_normalizecopyexternalimageoptions "Direct link to _normalizeCopyExternalImageOptions()")

> **\_normalizeCopyExternalImageOptions**(`options_`, `result?`): `Required`<[`CopyExternalImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyExternalImageOptions.md)>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:547](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L547)

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### options\_[​](#options_-1 "Direct link to options_")

[`CopyExternalImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyExternalImageOptions.md)

##### result?[​](#result-1 "Direct link to result?")

`Required`<[`CopyExternalImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyExternalImageOptions.md)> = `...`

#### Returns[​](#returns-9 "Direct link to Returns")

`Required`<[`CopyExternalImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyExternalImageOptions.md)>

***

### \_normalizeCopyImageDataOptions()[​](#_normalizecopyimagedataoptions "Direct link to _normalizeCopyImageDataOptions()")

> **\_normalizeCopyImageDataOptions**(`options_`, `result?`): `Required`<[`CopyImageDataOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyImageDataOptions.md)>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:530](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L530)

The optional result is caller-owned scratch storage; every result field is overwritten.

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### options\_[​](#options_-2 "Direct link to options_")

[`CopyImageDataOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyImageDataOptions.md)

##### result?[​](#result-2 "Direct link to result?")

`Required`<[`CopyImageDataOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyImageDataOptions.md)> = `...`

#### Returns[​](#returns-10 "Direct link to Returns")

`Required`<[`CopyImageDataOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyImageDataOptions.md)>

***

### \_normalizeTextureReadOptions()[​](#_normalizetexturereadoptions "Direct link to _normalizeTextureReadOptions()")

> **\_normalizeTextureReadOptions**(`options_`, `result?`): `Required`<[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md)>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:589](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L589)

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### options\_[​](#options_-3 "Direct link to options_")

[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md)

##### result?[​](#result-3 "Direct link to result?")

`Required`<[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md)> = `...`

#### Returns[​](#returns-11 "Direct link to Returns")

`Required`<[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md)>

***

### \_normalizeTextureWriteOptions()[​](#_normalizetexturewriteoptions "Direct link to _normalizeTextureWriteOptions()")

> **\_normalizeTextureWriteOptions**(`options_`, `result?`): `Required`<[`TextureWriteOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureWriteOptions.md)>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:671](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L671)

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### options\_[​](#options_-4 "Direct link to options_")

[`TextureWriteOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureWriteOptions.md)

##### result?[​](#result-4 "Direct link to result?")

`Required`<[`TextureWriteOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureWriteOptions.md)> = `...`

#### Returns[​](#returns-12 "Direct link to Returns")

`Required`<[`TextureWriteOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureWriteOptions.md)>

***

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:101](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L101)

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-13 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`[dispose]`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#dispose)

***

### adopt()[​](#adopt "Direct link to adopt()")

> **adopt**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:63](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L63)

Adopt a live child with an undefined owner. Caller-managed and already-owned children are borrowed.

#### Type Parameters[​](#type-parameters "Direct link to Type Parameters")

##### T[​](#t "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

`T`

#### Returns[​](#returns-14 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`adopt`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#adopt)

***

### ~~attachResource()~~[​](#attachresource "Direct link to attachresource")

> **attachResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:141](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L141)

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### resource[​](#resource "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-15 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-2 "Direct link to Deprecated")

Use resource.transferOwnershipTo(this).

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`attachResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#attachresource)

***

### clone()[​](#clone "Direct link to clone()")

> **clone**(`size?`): `Texture`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:326](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L326)

Create a new texture with the same parameters and optionally a different size

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### size?[​](#size "Direct link to size?")

`object` & [`ResourceProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ResourceProps.md)

#### Returns[​](#returns-16 "Direct link to Returns")

`Texture`

#### Note[​](#note "Direct link to Note")

Textures are immutable and cannot be resized after creation, but we can create a similar texture with the same parameters but a new size.

#### Note[​](#note-1 "Direct link to Note")

Does not copy contents of the texture

***

### computeMemoryLayout()[​](#computememorylayout "Direct link to computeMemoryLayout()")

> **computeMemoryLayout**(`options_?`, `result?`): [`TextureMemoryLayout`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureMemoryLayout.md)

Defined in: [modules/core/src/api/adapter/resources/texture.ts:383](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L383)

The optional result is caller-owned; internal scratch never escapes this call.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### options\_?[​](#options_-5 "Direct link to options_?")

[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md) = `emptyTextureReadOptions`

##### result?[​](#result-5 "Direct link to result?")

[`TextureMemoryLayout`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureMemoryLayout.md)

#### Returns[​](#returns-17 "Direct link to Returns")

[`TextureMemoryLayout`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureMemoryLayout.md)

***

### copyElementImage()[​](#copyelementimage "Direct link to copyElementImage()")

> `abstract` **copyElementImage**(`options`): `object`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:359](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L359)

Copy live DOM element pixels into the texture when supported by the current browser backend.

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### options[​](#options "Direct link to options")

[`CopyElementImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyElementImageOptions.md)

#### Returns[​](#returns-18 "Direct link to Returns")

`object`

##### height[​](#height-1 "Direct link to height")

> **height**: `number`

##### width[​](#width-1 "Direct link to width")

> **width**: `number`

***

### copyExternalImage()[​](#copyexternalimage "Direct link to copyExternalImage()")

> `abstract` **copyExternalImage**(`options`): `object`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:356](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L356)

Copy an image (e.g an ImageBitmap) into the texture

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### options[​](#options-1 "Direct link to options")

[`CopyExternalImageOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyExternalImageOptions.md)

#### Returns[​](#returns-19 "Direct link to Returns")

`object`

##### height[​](#height-2 "Direct link to height")

> **height**: `number`

##### width[​](#width-2 "Direct link to width")

> **width**: `number`

***

### ~~copyImageData()~~[​](#copyimagedata "Direct link to copyimagedata")

> **copyImageData**(`options`): `void`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:370](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L370)

Copy raw image data (bytes) into the texture.

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### options[​](#options-2 "Direct link to options")

[`CopyImageDataOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/CopyImageDataOptions.md)

#### Returns[​](#returns-20 "Direct link to Returns")

`void`

#### Note[​](#note-2 "Direct link to Note")

Deprecated compatibility wrapper over [writeData](#writedata).

#### Note[​](#note-3 "Direct link to Note")

Uses the same layout defaults and alignment rules as [writeData](#writedata).

#### Note[​](#note-4 "Direct link to Note")

Tightly packed CPU uploads can omit `bytesPerRow` and `rowsPerImage`.

#### Note[​](#note-5 "Direct link to Note")

If the CPU source rows are padded, pass explicit `bytesPerRow` and `rowsPerImage`.

#### Deprecated[​](#deprecated-3 "Direct link to Deprecated")

Use writeData()

***

### createView()[​](#createview "Direct link to createView()")

> `abstract` **createView**(`props`): [`TextureView`](https://luma.gl/next/docs/packages/core/generated/classes/TextureView.md)

Defined in: [modules/core/src/api/adapter/resources/texture.ts:353](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L353)

Create a texture view for this texture

#### Parameters[​](#parameters-14 "Direct link to Parameters")

##### props[​](#props-2 "Direct link to props")

[`TextureViewProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureViewProps.md)

#### Returns[​](#returns-21 "Direct link to Returns")

[`TextureView`](https://luma.gl/next/docs/packages/core/generated/classes/TextureView.md)

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:135](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L135)

#### Returns[​](#returns-22 "Direct link to Returns")

`this`

#### Deprecated[​](#deprecated-4 "Direct link to Deprecated")

Use destroy().

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`delete`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#delete)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:106](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L106)

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-23 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-14 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`destroy`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#destroy)

***

### ~~destroyAttachedResource()~~[​](#destroyattachedresource "Direct link to destroyattachedresource")

> **destroyAttachedResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:153](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L153)

#### Parameters[​](#parameters-15 "Direct link to Parameters")

##### resource[​](#resource-1 "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-24 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-5 "Direct link to Deprecated")

Check resource.owner and call resource.destroy().

#### Inherited from[​](#inherited-from-15 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`destroyAttachedResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#destroyattachedresource)

***

### ~~detachResource()~~[​](#detachresource "Direct link to detachresource")

> **detachResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L146)

#### Parameters[​](#parameters-16 "Direct link to Parameters")

##### resource[​](#resource-2 "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-25 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-6 "Direct link to Deprecated")

Use resource.transferOwnershipTo(null). Only detaches a child owned by this.

#### Inherited from[​](#inherited-from-16 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`detachResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#detachresource)

***

### generateMipmapsWebGL()[​](#generatemipmapswebgl "Direct link to generateMipmapsWebGL()")

> **generateMipmapsWebGL**(): `void`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:473](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L473)

Generate mipmaps (WebGL only)

#### Returns[​](#returns-26 "Direct link to Returns")

`void`

***

### getProps()[​](#getprops "Direct link to getProps()")

> **getProps**(): `object`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:174](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L174)

Combines a map of user props and default props, only including props from defaultProps

#### Returns[​](#returns-27 "Direct link to Returns")

`object`

returns a map of overridden default props

#### Inherited from[​](#inherited-from-17 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`getProps`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#getprops)

***

### readBuffer()[​](#readbuffer "Direct link to readBuffer()")

> **readBuffer**(`options?`, `buffer?`): [`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

Defined in: [modules/core/src/api/adapter/resources/texture.ts:416](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L416)

Read the contents of a texture into a GPU Buffer.

#### Parameters[​](#parameters-17 "Direct link to Parameters")

##### options?[​](#options-3 "Direct link to options?")

[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md)

##### buffer?[​](#buffer "Direct link to buffer?")

[`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

#### Returns[​](#returns-28 "Direct link to Returns")

[`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

A Buffer containing the texture data.

#### Note[​](#note-6 "Direct link to Note")

The memory layout of the texture data is determined by the texture format and dimensions.

#### Note[​](#note-7 "Direct link to Note")

The application can call Texture.computeMemoryLayout() to compute the backend-aligned layout.

#### Note[​](#note-8 "Direct link to Note")

The application can call Buffer.readAsync() to read the returned buffer on the CPU.

#### Note[​](#note-9 "Direct link to Note")

The destination buffer must be supplied by the caller and must be large enough for the requested region.

#### Note[​](#note-10 "Direct link to Note")

On WebGPU this corresponds to a texture-to-buffer copy and uses buffer-copy alignment rules.

#### Note[​](#note-11 "Direct link to Note")

On WebGL, luma.gl emulates the same logical readback behavior.

***

### ~~readDataAsync()~~[​](#readdataasync "Direct link to readdataasync")

> **readDataAsync**(`options?`): `Promise`<`ArrayBuffer`>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:428](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L428)

Reads data from a texture into an ArrayBuffer.

#### Parameters[​](#parameters-18 "Direct link to Parameters")

##### options?[​](#options-4 "Direct link to options?")

[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md)

#### Returns[​](#returns-29 "Direct link to Returns")

`Promise`<`ArrayBuffer`>

An ArrayBuffer containing the texture data.

#### Note[​](#note-12 "Direct link to Note")

The memory layout of the texture data is determined by the texture format and dimensions.

#### Note[​](#note-13 "Direct link to Note")

The application can call Texture.computeMemoryLayout() to compute the layout.

#### Deprecated[​](#deprecated-7 "Direct link to Deprecated")

Use Texture.readBuffer() with an explicit destination buffer, or DynamicTexture.readAsync() for convenience readback.

***

### readDataSyncWebGL()[​](#readdatasyncwebgl "Direct link to readDataSyncWebGL()")

> **readDataSyncWebGL**(`options?`): `ArrayBuffer` | `ArrayBufferView`<`ArrayBufferLike`>

Defined in: [modules/core/src/api/adapter/resources/texture.ts:468](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L468)

WebGL can read data synchronously.

#### Parameters[​](#parameters-19 "Direct link to Parameters")

##### options?[​](#options-5 "Direct link to options?")

[`TextureReadOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureReadOptions.md)

#### Returns[​](#returns-30 "Direct link to Returns")

`ArrayBuffer` | `ArrayBufferView`<`ArrayBufferLike`>

#### Note[​](#note-14 "Direct link to Note")

While it is convenient, the performance penalty is very significant

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:76](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L76)

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-20 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-31 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-18 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#releaseownershipof)

***

### setSampler()[​](#setsampler "Direct link to setSampler()")

> **setSampler**(`sampler`): `void`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:348](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L348)

Set sampler props associated with this texture

#### Parameters[​](#parameters-21 "Direct link to Parameters")

##### sampler[​](#sampler-1 "Direct link to sampler")

[`SamplerProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/SamplerProps.md) | [`Sampler`](https://luma.gl/next/docs/packages/core/generated/classes/Sampler.md)

#### Returns[​](#returns-32 "Direct link to Returns")

`void`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:70](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L70)

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-22 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-33 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-19 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#takeownershipof)

***

### toJSON()[​](#tojson "Direct link to toJSON()")

> **toJSON**(): `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:116](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L116)

Compact serialization for assertion diffs and structured debug logs.

#### Returns[​](#returns-34 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-20 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`toJSON`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tojson)

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:275](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L275)

Returns a string representation of an object.

#### Returns[​](#returns-35 "Direct link to Returns")

`string`

#### Overrides[​](#overrides-3 "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`toString`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tostring)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:83](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L83)

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-23 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

#### Returns[​](#returns-36 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-21 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#transferownershipto)

***

### writeBuffer()[​](#writebuffer "Direct link to writeBuffer()")

> **writeBuffer**(`buffer`, `options?`): `void`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:442](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L442)

Writes a GPU Buffer into a texture.

#### Parameters[​](#parameters-24 "Direct link to Parameters")

##### buffer[​](#buffer-1 "Direct link to buffer")

[`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

Source GPU buffer.

##### options?[​](#options-6 "Direct link to options?")

[`TextureWriteOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureWriteOptions.md)

Destination subresource, extent, and source layout options.

#### Returns[​](#returns-37 "Direct link to Returns")

`void`

#### Note[​](#note-15 "Direct link to Note")

The memory layout of the texture data is determined by the texture format and dimensions.

#### Note[​](#note-16 "Direct link to Note")

The application can call Texture.computeMemoryLayout() to compute the backend-aligned layout.

#### Note[​](#note-17 "Direct link to Note")

On WebGPU this corresponds to a buffer-to-texture copy and uses buffer-copy alignment rules.

#### Note[​](#note-18 "Direct link to Note")

On WebGL, luma.gl emulates the same destination and layout semantics.

***

### writeData()[​](#writedata "Direct link to writeData()")

> **writeData**(`data`, `options?`): `void`

Defined in: [modules/core/src/api/adapter/resources/texture.ts:455](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/texture.ts#L455)

Writes an array buffer into a texture.

#### Parameters[​](#parameters-25 "Direct link to Parameters")

##### data[​](#data-1 "Direct link to data")

`ArrayBuffer` | `SharedArrayBuffer` | `ArrayBufferView`<`ArrayBufferLike`>

Source texel data.

##### options?[​](#options-7 "Direct link to options?")

[`TextureWriteOptions`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureWriteOptions.md)

Destination subresource, extent, and source layout options.

#### Returns[​](#returns-38 "Direct link to Returns")

`void`

#### Note[​](#note-19 "Direct link to Note")

If `bytesPerRow` and `rowsPerImage` are omitted, luma.gl computes a tightly packed CPU-memory layout for the requested region.

#### Note[​](#note-20 "Direct link to Note")

On WebGPU this corresponds to `GPUQueue.writeTexture()` and does not implicitly pad rows to 256 bytes.

#### Note[​](#note-21 "Direct link to Note")

On WebGL, padded CPU data is supported via the same `bytesPerRow` and `rowsPerImage` options.
