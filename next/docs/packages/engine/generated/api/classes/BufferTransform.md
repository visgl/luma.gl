# Class: BufferTransform

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:50](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L50)

Manages a WebGL program (pipeline) for buffer→buffer transforms.

## Note[​](#note "Direct link to Note")

Only works under WebGL2.

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Extended by[​](#extended-by "Direct link to Extended by")

* [`TableTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/TableTransform.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new BufferTransform**(`device`, `props?`): `BufferTransform`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:71](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L71)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### props?[​](#props "Direct link to props?")

[`BufferTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/BufferTransformProps.md) = `BufferTransform.defaultProps`

#### Returns[​](#returns "Direct link to Returns")

`BufferTransform`

#### Overrides[​](#overrides "Direct link to Overrides")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: `Device`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:51](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L51)

***

### model[​](#model "Direct link to model")

> `readonly` **model**: [`GPUVectorModel`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorModel.md)

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:52](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L52)

***

### transformFeedback[​](#transformfeedback "Direct link to transformFeedback")

> `readonly` **transformFeedback**: `TransformFeedback`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L53)

***

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<[`BufferTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/BufferTransformProps.md)>

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:57](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L57)

## Accessors[​](#accessors "Direct link to Accessors")

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-1 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

`Resource.destroyed`

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-2 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

`Resource.ownedResources`

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

`Resource.owner`

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-4 "Direct link to Returns")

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

#### Returns[​](#returns-5 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

`Resource.adopt`

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `void`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:116](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L116)

#### Returns[​](#returns-6 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use [destroy](https://luma.gl/next/docs/packages/engine/generated/api/classes/ScenegraphGPUAnimationResources.md#destroy).

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

`Resource.destroy`

***

### ~~getBuffer()~~[​](#getbuffer "Direct link to getbuffer")

> **getBuffer**(`varyingName`): `Buffer` | `BufferRange` | `null`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:175](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L175)

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### varyingName[​](#varyingname "Direct link to varyingName")

`string`

#### Returns[​](#returns-8 "Direct link to Returns")

`Buffer` | `BufferRange` | `null`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

App knows what buffers it is passing in - Returns the Buffer or BufferRange for given varying name.

***

### ~~readAsync()~~[​](#readasync "Direct link to readasync")

> **readAsync**(`varyingName`): `Promise`<`Uint8Array`<`ArrayBufferLike`>>

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:180](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L180)

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### varyingName[​](#varyingname-1 "Direct link to varyingName")

`string`

#### Returns[​](#returns-9 "Direct link to Returns")

`Promise`<`Uint8Array`<`ArrayBufferLike`>>

#### Deprecated[​](#deprecated-2 "Direct link to Deprecated")

App knows what buffers it is passing in - Reads the Buffer or BufferRange for given varying name.

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-10 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### run()[​](#run "Direct link to run()")

> **run**(`options?`): `void`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:121](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L121)

Run one transform loop.

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### options?[​](#options "Direct link to options?")

`DeviceResourceProps` & `object` & `object`

#### Returns[​](#returns-11 "Direct link to Returns")

`void`

***

### setOutputVectors()[​](#setoutputvectors "Direct link to setOutputVectors()")

> **setOutputVectors**(`vectors`): `void`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L146)

Binds borrowed output ranges without taking ownership or repacking vector chunks.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### vectors[​](#vectors "Direct link to vectors")

[`GPUVectorModelInputs`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInputs.md)

#### Returns[​](#returns-12 "Direct link to Returns")

`void`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-13 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-14 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

`Resource.transferOwnershipTo`

***

### isSupported()[​](#issupported "Direct link to isSupported()")

> `static` **isSupported**(`device`): `boolean`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:67](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L67)

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### device[​](#device-2 "Direct link to device")

`Device`

#### Returns[​](#returns-15 "Direct link to Returns")

`boolean`
