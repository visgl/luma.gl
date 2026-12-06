# Class: UniformStore\<TPropGroups>

Defined in: [modules/core/src/api/portable/uniform-store.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L53)

A uniform store holds a uniform values for one or more uniform blocks,

* It can generate binary data for any uniform buffer
* It can manage a uniform buffer for each block
* It can update managed uniform buffers with a single call
* It performs some book keeping on what has changed to minimize unnecessary writes to uniform buffers.

## Extends[​](#extends "Direct link to Extends")

* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

## Type Parameters[​](#type-parameters "Direct link to Type Parameters")

### TPropGroups[​](#tpropgroups "Direct link to TPropGroups")

`TPropGroups` *extends* `Record`<`string`, `Record`<`string`, `unknown`>> = `Record`<`string`, `Record`<`string`, `unknown`>>

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new UniformStore**<`TPropGroups`>(`device`, `blocks`, `props?`): `UniformStore`<`TPropGroups`>

Defined in: [modules/core/src/api/portable/uniform-store.ts:73](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L73)

Creates a new UniformStore for the supplied device and block definitions.

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

[`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

##### blocks[​](#blocks "Direct link to blocks")

`UniformStoreBlocks`<`TPropGroups`>

##### props?[​](#props "Direct link to props?")

[`ResourceProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ResourceProps.md) = `{}`

#### Returns[​](#returns "Direct link to Returns")

`UniformStore`<`TPropGroups`>

#### Overrides[​](#overrides "Direct link to Overrides")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`constructor`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: [`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

Defined in: [modules/core/src/api/portable/uniform-store.ts:60](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L60)

Device used to infer layout and allocate buffers.

***

### shaderBlockLayouts[​](#shaderblocklayouts "Direct link to shaderBlockLayouts")

> **shaderBlockLayouts**: `Map`\<keyof `TPropGroups`, [`ShaderBlockLayout`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ShaderBlockLayout.md)>

Defined in: [modules/core/src/api/portable/uniform-store.ts:64](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L64)

Flattened layout metadata for each block.

***

### shaderBlockWriters[​](#shaderblockwriters "Direct link to shaderBlockWriters")

> **shaderBlockWriters**: `Map`\<keyof `TPropGroups`, [`ShaderBlockWriter`](https://luma.gl/next/docs/packages/core/generated/classes/ShaderBlockWriter.md)>

Defined in: [modules/core/src/api/portable/uniform-store.ts:66](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L66)

Serializers for block-backed uniform data.

***

### uniformBlocks[​](#uniformblocks "Direct link to uniformBlocks")

> **uniformBlocks**: `Map`\<keyof `TPropGroups`, [`UniformBlock`](https://luma.gl/next/docs/packages/core/generated/classes/UniformBlock.md)<`Record`<`string`, [`UniformValue`](https://luma.gl/next/docs/packages/core/generated/type-aliases/UniformValue.md)>>>

Defined in: [modules/core/src/api/portable/uniform-store.ts:62](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L62)

Stores the uniform values for each uniform block

***

### uniformBuffers[​](#uniformbuffers "Direct link to uniformBuffers")

> **uniformBuffers**: `Map`\<keyof `TPropGroups`, [`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)>

Defined in: [modules/core/src/api/portable/uniform-store.ts:68](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L68)

Actual buffer for the blocks

## Accessors[​](#accessors "Direct link to Accessors")

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:58](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L58)

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-1 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`destroyed`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#destroyed)

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)\[]

Defined in: [modules/core/src/api/adapter/resources/resource.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L53)

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-2 "Direct link to Returns")

readonly [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)\[]

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`ownedResources`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L35)

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`owner`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#owner)

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:101](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L101)

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`[dispose]`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#dispose)

***

### adopt()[​](#adopt "Direct link to adopt()")

> **adopt**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:63](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L63)

Adopt a live child with an undefined owner. Caller-managed and already-owned children are borrowed.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

`T`

#### Returns[​](#returns-5 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`adopt`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#adopt)

***

### ~~attachResource()~~[​](#attachresource "Direct link to attachresource")

> **attachResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:141](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L141)

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### resource[​](#resource "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-6 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use resource.transferOwnershipTo(this).

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`attachResource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#attachresource)

***

### createUniformBuffer()[​](#createuniformbuffer "Direct link to createUniformBuffer()")

> **createUniformBuffer**(`uniformBufferName`, `uniforms?`): [`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

Defined in: [modules/core/src/api/portable/uniform-store.ts:149](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L149)

Creates an unmanaged uniform buffer initialized with the current or supplied values.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### uniformBufferName[​](#uniformbuffername "Direct link to uniformBufferName")

keyof `TPropGroups`

##### uniforms?[​](#uniforms "Direct link to uniforms?")

`Partial`<{ \[group in string | number | symbol]: Partial\<TPropGroups\[group]> }>

#### Returns[​](#returns-7 "Direct link to Returns")

[`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:135](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L135)

#### Returns[​](#returns-8 "Direct link to Returns")

`this`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

Use destroy().

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`delete`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#delete)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:106](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L106)

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-9 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`destroy`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#destroy)

***

### ~~destroyAttachedResource()~~[​](#destroyattachedresource "Direct link to destroyattachedresource")

> **destroyAttachedResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:153](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L153)

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### resource[​](#resource-1 "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-2 "Direct link to Deprecated")

Check resource.owner and call resource.destroy().

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`destroyAttachedResource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#destroyattachedresource)

***

### ~~detachResource()~~[​](#detachresource "Direct link to detachresource")

> **detachResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L146)

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### resource[​](#resource-2 "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-11 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-3 "Direct link to Deprecated")

Use resource.transferOwnershipTo(null). Only detaches a child owned by this.

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`detachResource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#detachresource)

***

### getManagedUniformBuffer()[​](#getmanageduniformbuffer "Direct link to getManagedUniformBuffer()")

> **getManagedUniformBuffer**(`uniformBufferName`): [`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

Defined in: [modules/core/src/api/portable/uniform-store.ts:168](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L168)

Returns the managed uniform buffer for the named block.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### uniformBufferName[​](#uniformbuffername-1 "Direct link to uniformBufferName")

keyof `TPropGroups`

#### Returns[​](#returns-12 "Direct link to Returns")

[`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md)

***

### getUniformBufferByteLength()[​](#getuniformbufferbytelength "Direct link to getUniformBufferByteLength()")

> **getUniformBufferByteLength**(`uniformBufferName`): `number`

Defined in: [modules/core/src/api/portable/uniform-store.ts:129](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L129)

Returns the allocation size for the named uniform buffer.

This may exceed the packed layout size because minimum buffer-size policy is applied at the store layer.

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### uniformBufferName[​](#uniformbuffername-2 "Direct link to uniformBufferName")

keyof `TPropGroups`

#### Returns[​](#returns-13 "Direct link to Returns")

`number`

***

### getUniformBufferData()[​](#getuniformbufferdata "Direct link to getUniformBufferData()")

> **getUniformBufferData**(`uniformBufferName`): `Uint8Array`

Defined in: [modules/core/src/api/portable/uniform-store.ts:140](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L140)

Returns packed binary data that can be uploaded to the named uniform buffer.

The returned view length matches the packed block size and is not padded to the store's minimum allocation size.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### uniformBufferName[​](#uniformbuffername-3 "Direct link to uniformBufferName")

keyof `TPropGroups`

#### Returns[​](#returns-14 "Direct link to Returns")

`Uint8Array`

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:76](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L76)

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-15 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#releaseownershipof)

***

### setUniforms()[​](#setuniforms "Direct link to setUniforms()")

> **setUniforms**(`uniforms`, `commandEncoder?`): `void`

Defined in: [modules/core/src/api/portable/uniform-store.ts:105](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L105)

Set uniforms

Makes all group properties partial and eagerly propagates changes to any managed GPU buffers.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### uniforms[​](#uniforms-1 "Direct link to uniforms")

`Partial`<`{ [group in keyof TPropGroups]: Partial<TPropGroups[group]> }`>

##### commandEncoder?[​](#commandencoder "Direct link to commandEncoder?")

[`CommandEncoder`](https://luma.gl/next/docs/packages/core/generated/classes/CommandEncoder.md)

Optional encoder used to order managed uniform uploads with later GPU work in the same submission.

#### Returns[​](#returns-16 "Direct link to Returns")

`void`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:70](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L70)

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-3 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-17 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#takeownershipof)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:83](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L83)

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

#### Returns[​](#returns-18 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md#transferownershipto)

***

### updateUniformBuffer()[​](#updateuniformbuffer "Direct link to updateUniformBuffer()")

> **updateUniformBuffer**(`uniformBufferName`, `commandEncoder?`): `string` | `false`

Defined in: [modules/core/src/api/portable/uniform-store.ts:210](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L210)

Updates one managed uniform buffer if its corresponding block is dirty.

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### uniformBufferName[​](#uniformbuffername-4 "Direct link to uniformBufferName")

keyof `TPropGroups`

##### commandEncoder?[​](#commandencoder-1 "Direct link to commandEncoder?")

[`CommandEncoder`](https://luma.gl/next/docs/packages/core/generated/classes/CommandEncoder.md)

Optional encoder used to record the upload instead of writing the buffer immediately.

#### Returns[​](#returns-19 "Direct link to Returns")

`string` | `false`

The redraw reason for the update, or `false` if no write occurred.

***

### updateUniformBuffers()[​](#updateuniformbuffers "Direct link to updateUniformBuffers()")

> **updateUniformBuffers**(`commandEncoder?`): `string` | `false`

Defined in: [modules/core/src/api/portable/uniform-store.ts:191](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/portable/uniform-store.ts#L191)

Updates every managed uniform buffer whose source uniforms have changed.

#### Parameters[​](#parameters-14 "Direct link to Parameters")

##### commandEncoder?[​](#commandencoder-2 "Direct link to commandEncoder?")

[`CommandEncoder`](https://luma.gl/next/docs/packages/core/generated/classes/CommandEncoder.md)

Optional encoder used to record ordered uploads for changed uniform buffers.

#### Returns[​](#returns-20 "Direct link to Returns")

`string` | `false`

The first redraw reason encountered, or `false` if nothing changed.
