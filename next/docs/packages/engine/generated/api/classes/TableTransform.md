# Class: TableTransform

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:65](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L65)

A WebGL transform-feedback program whose input buffers come from a GPUTable.

`TableTransform` keeps the regular [BufferTransform](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md) execution model, while adding table construction and batch-by-batch execution helpers.

## Extends[​](#extends "Direct link to Extends")

* [`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new TableTransform**(`device`, `props`): `TableTransform`

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:79](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L79)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### props[​](#props "Direct link to props")

[`TableTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TableTransformProps.md)

#### Returns[​](#returns "Direct link to Returns")

`TableTransform`

#### Overrides[​](#overrides "Direct link to Overrides")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`constructor`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: `Device`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:51](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L51)

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`device`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#device)

***

### inputVectors[​](#inputvectors "Direct link to inputVectors")

> `readonly` **inputVectors**: `Record`<`string`, `GPUVector`>

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:69](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L69)

GPU vectors backing the transform input attributes.

***

### model[​](#model "Direct link to model")

> `readonly` **model**: [`GPUVectorModel`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorModel.md)

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:52](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L52)

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`model`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#model)

***

### outputVectors[​](#outputvectors "Direct link to outputVectors")

> `readonly` **outputVectors**: `Record`<`string`, `GPUVector`>

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:71](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L71)

Dense transform-feedback output vectors allocated for automatic input writeback.

***

### table[​](#table "Direct link to table")

> `readonly` **table**: `GPUTable`

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:67](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L67)

GPU table backing the transform input attributes.

***

### transformFeedback[​](#transformfeedback "Direct link to transformFeedback")

> `readonly` **transformFeedback**: `TransformFeedback`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L53)

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`transformFeedback`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#transformfeedback)

***

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<[`BufferTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/BufferTransformProps.md)>

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:57](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L57)

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`defaultProps`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#defaultprops)

## Accessors[​](#accessors "Direct link to Accessors")

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-1 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`destroyed`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#destroyed)

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-2 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`ownedResources`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`owner`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#owner)

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`[dispose]`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#dispose)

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

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`adopt`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#adopt)

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `void`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:116](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L116)

#### Returns[​](#returns-6 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use [destroy](https://luma.gl/next/docs/packages/engine/generated/api/classes/ScenegraphGPUAnimationResources.md#destroy).

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`delete`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#delete)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:180](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L180)

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

#### Overrides[​](#overrides-1 "Direct link to Overrides")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`destroy`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#destroy)

***

### dispatchBatches()[​](#dispatchbatches "Direct link to dispatchBatches()")

> **dispatchBatches**(`options?`): `void`

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:126](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L126)

Runs the transform once per preserved GPU record batch.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### options?[​](#options "Direct link to options?")

[`TableTransformBatchOptions`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TableTransformBatchOptions.md) = `{}`

#### Returns[​](#returns-8 "Direct link to Returns")

`void`

***

### ~~getBuffer()~~[​](#getbuffer "Direct link to getbuffer")

> **getBuffer**(`varyingName`): `Buffer` | `BufferRange` | `null`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:175](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L175)

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### varyingName[​](#varyingname "Direct link to varyingName")

`string`

#### Returns[​](#returns-9 "Direct link to Returns")

`Buffer` | `BufferRange` | `null`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

App knows what buffers it is passing in - Returns the Buffer or BufferRange for given varying name.

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`getBuffer`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#getbuffer)

***

### ~~readAsync()~~[​](#readasync "Direct link to readasync")

> **readAsync**(`varyingName`): `Promise`<`Uint8Array`<`ArrayBufferLike`>>

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:180](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L180)

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### varyingName[​](#varyingname-1 "Direct link to varyingName")

`string`

#### Returns[​](#returns-10 "Direct link to Returns")

`Promise`<`Uint8Array`<`ArrayBufferLike`>>

#### Deprecated[​](#deprecated-2 "Direct link to Deprecated")

App knows what buffers it is passing in - Reads the Buffer or BufferRange for given varying name.

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`readAsync`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#readasync)

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-11 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#releaseownershipof)

***

### run()[​](#run "Direct link to run()")

> **run**(`options?`): `void`

Defined in: [modules/engine/src/api/tables/gpu-table-transform.ts:112](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-transform.ts#L112)

Runs the transform once and optionally copies transform outputs back into input vectors.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### options?[​](#options-1 "Direct link to options?")

`DeviceResourceProps` & `object` & `object` | `undefined`

`DeviceResourceProps` & `object` & `object`

***

`undefined`

#### Returns[​](#returns-12 "Direct link to Returns")

`void`

#### Overrides[​](#overrides-2 "Direct link to Overrides")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`run`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#run)

***

### setOutputVectors()[​](#setoutputvectors "Direct link to setOutputVectors()")

> **setOutputVectors**(`vectors`): `void`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L146)

Binds borrowed output ranges without taking ownership or repacking vector chunks.

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### vectors[​](#vectors "Direct link to vectors")

[`GPUVectorModelInputs`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInputs.md)

#### Returns[​](#returns-13 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`setOutputVectors`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#setoutputvectors)

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-14 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-14 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#takeownershipof)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-15 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-15 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#transferownershipto)

***

### isSupported()[​](#issupported "Direct link to isSupported()")

> `static` **isSupported**(`device`): `boolean`

Defined in: [modules/engine/src/api/compute/buffer-transform.ts:67](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/buffer-transform.ts#L67)

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### device[​](#device-2 "Direct link to device")

`Device`

#### Returns[​](#returns-16 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-16 "Direct link to Inherited from")

[`BufferTransform`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md).[`isSupported`](https://luma.gl/next/docs/packages/engine/generated/api/classes/BufferTransform.md#issupported)
