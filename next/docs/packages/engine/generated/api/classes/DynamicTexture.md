# Class: DynamicTexture

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:39

Dynamic Textures

* Mipmaps - DynamicTexture can generate mipmaps for textures (WebGPU does not provide built-in mipmap generation).

* Texture initialization and updates - complex textures (2d array textures, cube textures, 3d textures) need multiple images `DynamicTexture` provides an API that makes it easy to provide the required data.

* Texture resizing - Textures are immutable in WebGPU, meaning that they cannot be resized after creation. DynamicTexture provides a `resize()` method that internally creates a new texture with the same parameters but a different size.

* Async image data initialization - It is often very convenient to be able to initialize textures with promises returned by image or data loading functions, as it allows a callback-free linear style of programming.

## Note[​](#note "Direct link to Note")

GPU Textures are quite complex objects, with many subresources and modes of usage. The `DynamicTexture` class allows luma.gl to provide some support for working with textures without accumulating excessive complexity in the core Texture class which is designed as an immutable nature of GPU resource.

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Implements[​](#implements "Direct link to Implements")

* [`TextureBindingSource`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new DynamicTexture**(`device`, `props`): `DynamicTexture`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:69

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### props[​](#props "Direct link to props")

[`DynamicTextureProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/DynamicTextureProps.md)

#### Returns[​](#returns "Direct link to Returns")

`DynamicTexture`

#### Overrides[​](#overrides "Direct link to Overrides")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: `Device`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:40

***

### generation[​](#generation "Direct link to generation")

> **generation**: `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:52

Monotonic version that increments whenever texture, view, or sampler identity changes.

#### Implementation of[​](#implementation-of "Direct link to Implementation of")

[`TextureBindingSource`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md).[`generation`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md#generation)

***

### id[​](#id "Direct link to id")

> `readonly` **id**: `string`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:41

Stable resource identifier used in loading and debug messages.

#### Implementation of[​](#implementation-of-1 "Direct link to Implementation of")

[`TextureBindingSource`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md).[`id`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md#id)

***

### isReady[​](#isready "Direct link to isReady")

> **isReady**: `boolean`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:50

Whether the source can resolve a concrete binding for the current draw.

#### Implementation of[​](#implementation-of-2 "Direct link to Implementation of")

[`TextureBindingSource`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md).[`isReady`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md#isready)

***

### props[​](#props-1 "Direct link to props")

> **props**: `Readonly`<`Required`<[`DynamicTextureProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/DynamicTextureProps.md)>>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:43

Props with defaults resolved (except `data` which is processed separately)

***

### ready[​](#ready "Direct link to ready")

> `readonly` **ready**: `Promise`<`Texture`>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:49

Ready when GPU texture has been created and data (if any) uploaded

***

### updateTimestamp[​](#updatetimestamp "Direct link to updateTimestamp")

> **updateTimestamp**: `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:54

Last update timestamp for texture content, readiness, or identity changes.

#### Implementation of[​](#implementation-of-3 "Direct link to Implementation of")

[`TextureBindingSource`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md).[`updateTimestamp`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md#updatetimestamp)

***

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<[`DynamicTextureProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/DynamicTextureProps.md)>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:112

## Accessors[​](#accessors "Direct link to Accessors")

### \[toStringTag][​](#tostringtag "Direct link to \[toStringTag]")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **\[toStringTag]**(): `string`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:61

##### Returns[​](#returns-1 "Direct link to Returns")

`string`

***

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-2 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

`Resource.destroyed`

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-3 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

`Resource.ownedResources`

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-3 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-4 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

`Resource.owner`

***

### sampler[​](#sampler "Direct link to sampler")

#### Get Signature[​](#get-signature-4 "Direct link to Get Signature")

> **get** **sampler**(): `Sampler`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:59

##### Returns[​](#returns-5 "Direct link to Returns")

`Sampler`

***

### texture[​](#texture "Direct link to texture")

#### Get Signature[​](#get-signature-5 "Direct link to Get Signature")

> **get** **texture**(): `Texture`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:58

##### Returns[​](#returns-6 "Direct link to Returns")

`Texture`

***

### view[​](#view "Direct link to view")

#### Get Signature[​](#get-signature-6 "Direct link to Get Signature")

> **get** **view**(): `TextureView`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:60

##### Returns[​](#returns-7 "Direct link to Returns")

`TextureView`

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-8 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

`Resource.[dispose]`

***

### adopt()[​](#adopt "Direct link to adopt()")

> **adopt**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:32

Adopt a live child with an undefined owner. Caller-managed and already-owned children are borrowed.

#### Type Parameters[​](#type-parameters "Direct link to Type Parameters")

##### T[​](#t "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

`T`

#### Returns[​](#returns-9 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

`Resource.adopt`

***

### ~~attachResource()~~[​](#attachresource "Direct link to attachresource")

> **attachResource**(`resource`): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:46

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### resource[​](#resource "Direct link to resource")

`Resource`

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use resource.transferOwnershipTo(this).

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

`Resource.attachResource`

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

#### Returns[​](#returns-11 "Direct link to Returns")

`this`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

Use destroy().

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

`Resource.delete`

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-12 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.destroy`

***

### ~~destroyAttachedResource()~~[​](#destroyattachedresource "Direct link to destroyattachedresource")

> **destroyAttachedResource**(`resource`): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:50

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### resource[​](#resource-1 "Direct link to resource")

`Resource`

#### Returns[​](#returns-13 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-2 "Direct link to Deprecated")

Check resource.owner and call resource.destroy().

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

`Resource.destroyAttachedResource`

***

### ~~detachResource()~~[​](#detachresource "Direct link to detachresource")

> **detachResource**(`resource`): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:48

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### resource[​](#resource-2 "Direct link to resource")

`Resource`

#### Returns[​](#returns-14 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-3 "Direct link to Deprecated")

Use resource.transferOwnershipTo(null). Only detaches a child owned by this.

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

`Resource.detachResource`

***

### generateMipmaps()[​](#generatemipmaps "Direct link to generateMipmaps()")

> **generateMipmaps**(): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:73

#### Returns[​](#returns-15 "Direct link to Returns")

`void`

***

### getCubeArrayFaceIndex()[​](#getcubearrayfaceindex "Direct link to getCubeArrayFaceIndex()")

> **getCubeArrayFaceIndex**(`cubeIndex`, `face`): `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:94

Convert cube face label to texture slice index. Index can be used with `setTexture2DData()`.

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### cubeIndex[​](#cubeindex "Direct link to cubeIndex")

`number`

##### face[​](#face "Direct link to face")

[`TextureCubeFace`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureCubeFace.md)

#### Returns[​](#returns-16 "Direct link to Returns")

`number`

***

### getCubeFaceIndex()[​](#getcubefaceindex "Direct link to getCubeFaceIndex()")

> **getCubeFaceIndex**(`face`): `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:92

Convert cube face label to texture slice index. Index can be used with `setTexture2DData()`.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### face[​](#face-1 "Direct link to face")

[`TextureCubeFace`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureCubeFace.md)

#### Returns[​](#returns-17 "Direct link to Returns")

`number`

***

### initAsync()[​](#initasync "Direct link to initAsync()")

> **initAsync**(`originalPropsWithAsyncData`): `Promise`<`void`>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:71

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### originalPropsWithAsyncData[​](#originalpropswithasyncdata "Direct link to originalPropsWithAsyncData")

[`DynamicTextureProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/DynamicTextureProps.md)

#### Returns[​](#returns-18 "Direct link to Returns")

`Promise`<`void`>

#### Note[​](#note-1 "Direct link to Note")

Fire and forget; caller can await `ready`

***

### readAsync()[​](#readasync "Direct link to readAsync()")

> **readAsync**(`options?`): `Promise`<`ArrayBuffer`>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:82

Reads texture contents back to CPU memory.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### options?[​](#options "Direct link to options?")

`TextureReadOptions`

#### Returns[​](#returns-19 "Direct link to Returns")

`Promise`<`ArrayBuffer`>

***

### readBuffer()[​](#readbuffer "Direct link to readBuffer()")

> **readBuffer**(`options?`): `Promise`<`Buffer`>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:80

Copies texture contents into a GPU buffer and waits until the copy is complete. The caller owns the returned buffer and must destroy it when finished.

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### options?[​](#options-1 "Direct link to options?")

`TextureReadOptions`

#### Returns[​](#returns-20 "Direct link to Returns")

`Promise`<`Buffer`>

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-21 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### resize()[​](#resize "Direct link to resize()")

> **resize**(`size`): `boolean`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:87

Resize by cloning the underlying immutable texture. Does not copy contents; caller may need to re-upload and/or regenerate mips.

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### size[​](#size "Direct link to size")

###### height[​](#height "Direct link to height")

`number`

###### width[​](#width "Direct link to width")

`number`

#### Returns[​](#returns-22 "Direct link to Returns")

`boolean`

***

### resolveTextureBinding()[​](#resolvetexturebinding "Direct link to resolveTextureBinding()")

> **resolveTextureBinding**(`_bindingLayout`): `Texture` | `null`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:68

Resolves this ready dynamic texture as an ordinary copied texture binding.

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### \_bindingLayout[​](#_bindinglayout "Direct link to _bindingLayout")

[`TextureBindingLayout`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureBindingLayout.md)

Reflected texture-like shader slot; DynamicTexture always resolves a copied texture.

#### Returns[​](#returns-23 "Direct link to Returns")

`Texture` | `null`

The copied texture, or `null` while the source is not ready.

#### Implementation of[​](#implementation-of-4 "Direct link to Implementation of")

[`TextureBindingSource`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md).[`resolveTextureBinding`](https://luma.gl/next/docs/packages/engine/generated/api/interfaces/TextureBindingSource.md#resolvetexturebinding)

***

### setSampler()[​](#setsampler "Direct link to setSampler()")

> **setSampler**(`sampler?`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:75

Set sampler or create one from props

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### sampler?[​](#sampler-1 "Direct link to sampler?")

`Sampler` | `SamplerProps`

#### Returns[​](#returns-24 "Direct link to Returns")

`void`

***

### setTexture1DData()[​](#settexture1ddata "Direct link to setTexture1DData()")

> **setTexture1DData**(`data`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:96

#### Parameters[​](#parameters-14 "Direct link to Parameters")

##### data[​](#data "Direct link to data")

`TextureSliceData`

#### Returns[​](#returns-25 "Direct link to Returns")

`void`

#### Note[​](#note-2 "Direct link to Note")

experimental: Set multiple mip levels (1D)

***

### setTexture2DData()[​](#settexture2ddata "Direct link to setTexture2DData()")

> **setTexture2DData**(`lodData`, `z?`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:98

#### Parameters[​](#parameters-15 "Direct link to Parameters")

##### lodData[​](#loddata "Direct link to lodData")

`TextureSliceData`

##### z?[​](#z "Direct link to z?")

`number`

#### Returns[​](#returns-26 "Direct link to Returns")

`void`

#### Note[​](#note-3 "Direct link to Note")

experimental: Set multiple mip levels (2D), optionally at `z`, slice (depth/array level) index

***

### setTexture3DData()[​](#settexture3ddata "Direct link to setTexture3DData()")

> **setTexture3DData**(`data`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:100

3D: multiple depth slices, each may carry multiple mip levels

#### Parameters[​](#parameters-16 "Direct link to Parameters")

##### data[​](#data-1 "Direct link to data")

[`Texture3DData`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/Texture3DData.md)

#### Returns[​](#returns-27 "Direct link to Returns")

`void`

***

### setTextureArrayData()[​](#settexturearraydata "Direct link to setTextureArrayData()")

> **setTextureArrayData**(`data`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:102

2D array: multiple layers, each may carry multiple mip levels

#### Parameters[​](#parameters-17 "Direct link to Parameters")

##### data[​](#data-2 "Direct link to data")

[`TextureArrayData`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureArrayData.md)

#### Returns[​](#returns-28 "Direct link to Returns")

`void`

***

### setTextureCubeArrayData()[​](#settexturecubearraydata "Direct link to setTextureCubeArrayData()")

> **setTextureCubeArrayData**(`data`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:106

Cube array: multiple cubes (faces×layers), each face may carry multiple mips

#### Parameters[​](#parameters-18 "Direct link to Parameters")

##### data[​](#data-3 "Direct link to data")

[`TextureCubeArrayData`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureCubeArrayData.md)

#### Returns[​](#returns-29 "Direct link to Returns")

`void`

***

### setTextureCubeData()[​](#settexturecubedata "Direct link to setTextureCubeData()")

> **setTextureCubeData**(`data`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:104

Cube: 6 faces, each may carry multiple mip levels

#### Parameters[​](#parameters-19 "Direct link to Parameters")

##### data[​](#data-4 "Direct link to data")

[`TextureCubeData`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureCubeData.md)

#### Returns[​](#returns-30 "Direct link to Returns")

`void`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-20 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-31 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-texture.d.ts:62

Returns a string representation of an object.

#### Returns[​](#returns-32 "Direct link to Returns")

`string`

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:38

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-21 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-33 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

`Resource.transferOwnershipTo`
