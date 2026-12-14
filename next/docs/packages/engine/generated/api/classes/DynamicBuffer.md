# Class: DynamicBuffer

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:44

Optional convenience wrapper around an immutable core Buffer.

`DynamicBuffer` keeps a stable application object while allowing the backing GPU buffer to be replaced on resize. Engine classes such as [Model](https://luma.gl/next/docs/packages/engine/generated/api/classes/Model.md) and Material resolve it to the current backing buffer at draw time and invalidate cached bindings when [generation](#generation) changes.

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new DynamicBuffer**(`device`, `props`): `DynamicBuffer`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:79

Creates a dynamic buffer and its initial backing Buffer.

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### props[​](#props "Direct link to props")

[`DynamicBufferProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/DynamicBufferProps.md)

#### Returns[​](#returns "Direct link to Returns")

`DynamicBuffer`

#### Overrides[​](#overrides "Direct link to Overrides")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### debugData[​](#debugdata "Direct link to debugData")

> **debugData**: `ArrayBuffer`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:64

Optional CPU-side mirror of recent writes and readbacks for debugging.

***

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: `Device`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:48

Device that owns the backing buffer.

***

### generation[​](#generation "Direct link to generation")

> **generation**: `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:60

Monotonic version that increments whenever the backing buffer is replaced.

***

### id[​](#id "Direct link to id")

> `readonly` **id**: `string`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:50

Application-provided or generated identifier.

***

### isReady[​](#isready "Direct link to isReady")

> **isReady**: `boolean`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:58

Dynamic buffers are synchronously ready after construction.

***

### props[​](#props-1 "Direct link to props")

> `readonly` **props**: `Readonly`<[`DynamicBufferProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/DynamicBufferProps.md)>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:56

Normalized buffer props reused when the backing buffer is recreated.

***

### ready[​](#ready "Direct link to ready")

> `readonly` **ready**: `Promise`<`Buffer`>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:52

Ready promise provided for compatibility with other dynamic resources.

***

### updateTimestamp[​](#updatetimestamp "Direct link to updateTimestamp")

> **updateTimestamp**: `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:62

Last update timestamp for writes, reads that populate debug data, or resize operations.

***

### usage[​](#usage "Direct link to usage")

> `readonly` **usage**: `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:54

Usage flags applied to every backing buffer created by this wrapper.

## Accessors[​](#accessors "Direct link to Accessors")

### \[toStringTag][​](#tostringtag "Direct link to \[toStringTag]")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **\[toStringTag]**(): `string`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:73

String tag used by `Object.prototype.toString`.

##### Returns[​](#returns-1 "Direct link to Returns")

`string`

***

### buffer[​](#buffer "Direct link to buffer")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **buffer**(): `Buffer`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:69

Current immutable core buffer backing this dynamic wrapper.

##### Returns[​](#returns-2 "Direct link to Returns")

`Buffer`

***

### byteLength[​](#bytelength "Direct link to byteLength")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **byteLength**(): `number`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:71

Current byte length of the backing buffer.

##### Returns[​](#returns-3 "Direct link to Returns")

`number`

***

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature-3 "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-4 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

`Resource.destroyed`

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-4 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-5 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

`Resource.ownedResources`

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-5 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-6 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

`Resource.owner`

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-7 "Direct link to Returns")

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

#### Returns[​](#returns-8 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

`Resource.adopt`

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-9 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

`Resource.destroy`

***

### ensureSize()[​](#ensuresize "Direct link to ensureSize()")

> **ensureSize**(`byteLength`, `options?`): `boolean`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:130

Grows the backing buffer when the requested size exceeds the current size.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### byteLength[​](#bytelength-1 "Direct link to byteLength")

`number`

Minimum required byte length.

##### options?[​](#options "Direct link to options?")

###### preserveData?[​](#preservedata "Direct link to preserveData?")

`boolean`

Copies existing bytes when growth is required.

#### Returns[​](#returns-10 "Direct link to Returns")

`boolean`

`true` when the backing buffer grew.

***

### getBinding()[​](#getbinding "Direct link to getBinding()")

> **getBinding**(`range?`): `Binding`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:138

Returns the current backing buffer or a range binding over it.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### range?[​](#range "Direct link to range?")

Optional byte range for uniform/storage buffer bindings.

###### offset?[​](#offset "Direct link to offset?")

`number`

###### size?[​](#size "Direct link to size?")

`number`

#### Returns[​](#returns-11 "Direct link to Returns")

`Binding`

***

### mapAndReadAsync()[​](#mapandreadasync "Direct link to mapAndReadAsync()")

> **mapAndReadAsync**<`T`>(`callback`, `byteOffset?`, `byteLength?`): `Promise`<`T`>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:109

Maps the current backing buffer for reading.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T`

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### callback[​](#callback "Direct link to callback")

`BufferMapCallback`<`T`>

Callback invoked with the mapped range.

##### byteOffset?[​](#byteoffset "Direct link to byteOffset?")

`number`

Byte offset of the mapped range.

##### byteLength?[​](#bytelength-2 "Direct link to byteLength?")

`number`

Byte length of the mapped range.

#### Returns[​](#returns-12 "Direct link to Returns")

`Promise`<`T`>

***

### mapAndWriteAsync()[​](#mapandwriteasync "Direct link to mapAndWriteAsync()")

> **mapAndWriteAsync**(`callback`, `byteOffset?`, `byteLength?`): `Promise`<`void`>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:94

Maps the current backing buffer for writing and mirrors the written range when debug data is enabled.

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### callback[​](#callback-1 "Direct link to callback")

`BufferMapCallback`<`void` | `Promise`<`void`>>

Callback invoked with the mapped range.

##### byteOffset?[​](#byteoffset-1 "Direct link to byteOffset?")

`number`

Byte offset of the mapped range.

##### byteLength?[​](#bytelength-3 "Direct link to byteLength?")

`number`

Byte length of the mapped range.

#### Returns[​](#returns-13 "Direct link to Returns")

`Promise`<`void`>

***

### readAsync()[​](#readasync "Direct link to readAsync()")

> **readAsync**(`byteOffset?`, `byteLength?`): `Promise`<`Uint8Array`<`ArrayBufferLike`>>

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:101

Reads bytes from the current backing buffer.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### byteOffset?[​](#byteoffset-2 "Direct link to byteOffset?")

`number`

Source byte offset in the backing buffer.

##### byteLength?[​](#bytelength-4 "Direct link to byteLength?")

`number`

Number of bytes to read.

#### Returns[​](#returns-14 "Direct link to Returns")

`Promise`<`Uint8Array`<`ArrayBufferLike`>>

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-15 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### resize()[​](#resize "Direct link to resize()")

> **resize**(`options`): `boolean`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:118

Replaces the backing buffer with a new size.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### options[​](#options-1 "Direct link to options")

###### byteLength[​](#bytelength-5 "Direct link to byteLength")

`number`

New backing buffer byte length.

###### copyByteLength?[​](#copybytelength "Direct link to copyByteLength?")

`number`

Maximum number of bytes to copy when preserving data.

###### preserveData?[​](#preservedata-1 "Direct link to preserveData?")

`boolean`

Copies bytes from the old buffer into the new buffer.

#### Returns[​](#returns-16 "Direct link to Returns")

`boolean`

`true` when a new backing buffer was created.

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-3 "Direct link to Type Parameters")

##### T[​](#t-3 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-17 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### toJSON()[​](#tojson "Direct link to toJSON()")

> **toJSON**(): `string`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:77

Compact serialization for assertion diffs and structured debug logs.

#### Returns[​](#returns-18 "Direct link to Returns")

`string`

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:75

Human-readable debug string.

#### Returns[​](#returns-19 "Direct link to Returns")

`string`

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-20 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

`Resource.transferOwnershipTo`

***

### write()[​](#write "Direct link to write()")

> **write**(`data`, `byteOffset?`): `void`

Defined in: modules/graph/dist/api/dynamic-resources/dynamic-buffer.d.ts:86

Writes bytes into the current backing buffer.

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### data[​](#data "Direct link to data")

`ArrayBuffer` | `SharedArrayBuffer` | `ArrayBufferView`<`ArrayBufferLike`>

Bytes or typed-array view to upload.

##### byteOffset?[​](#byteoffset-3 "Direct link to byteOffset?")

`number`

Destination byte offset in the backing buffer.

#### Returns[​](#returns-21 "Direct link to Returns")

`void`
