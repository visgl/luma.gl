# Class: GPUTableGeometry

Defined in: [modules/engine/src/api/tables/gpu-table-geometry.ts:30](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-geometry.ts#L30)

Static geometry view over one packed `GPUTable`.

Dynamic table buffers stay outside this first geometry contract. The table is borrowed unless ownership is explicitly requested.

## Extends[​](#extends "Direct link to Extends")

* [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new GPUTableGeometry**(`props`): `GPUTableGeometry`

Defined in: [modules/engine/src/api/tables/gpu-table-geometry.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-geometry.ts#L35)

#### Parameters[​](#parameters "Direct link to Parameters")

##### props[​](#props "Direct link to props")

[`GPUTableGeometryProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUTableGeometryProps.md)

#### Returns[​](#returns "Direct link to Returns")

`GPUTableGeometry`

#### Overrides[​](#overrides "Direct link to Overrides")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`constructor`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### attributes[​](#attributes "Direct link to attributes")

> `readonly` **attributes**: `Record`<`string`, `Buffer`>

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:59](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L59)

GPU vertex buffers, keyed by buffer layout name.

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`attributes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#attributes)

***

### bufferLayout[​](#bufferlayout "Direct link to bufferLayout")

> `readonly` **bufferLayout**: `BufferLayout`\[] = `[]`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:50](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L50)

Buffer layout matching [GPUGeometry.attributes](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#attributes).

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`bufferLayout`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#bufferlayout)

***

### id[​](#id "Direct link to id")

> `readonly` **id**: `string`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:41](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L41)

Application-provided or generated identifier.

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`id`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#id)

***

### indices?[​](#indices "Direct link to indices?")

> `readonly` `optional` **indices?**: `Buffer` | `null`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:56](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L56)

Optional GPU index buffer.

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`indices`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#indices)

***

### table[​](#table "Direct link to table")

> `readonly` **table**: `GPUTable`

Defined in: [modules/engine/src/api/tables/gpu-table-geometry.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/tables/gpu-table-geometry.ts#L32)

Backing table whose GPU buffers are exposed as geometry vertex buffers.

***

### topology?[​](#topology "Direct link to topology?")

> `readonly` `optional` **topology?**: `PrimitiveTopology`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:47](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L47)

Determines how vertices are assembled into primitives.

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`topology`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#topology)

***

### userData[​](#userdata "Direct link to userData")

> **userData**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:44](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L44)

Application-owned metadata.

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`userData`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#userdata)

***

### vertexCount[​](#vertexcount "Direct link to vertexCount")

> `readonly` **vertexCount**: `number`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L53)

Resolved draw vertex count.

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`vertexCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#vertexcount)

## Accessors[​](#accessors "Direct link to Accessors")

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-1 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`destroyed`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#destroyed)

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-2 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`ownedResources`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`owner`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#owner)

## Methods[​](#methods "Direct link to Methods")

### \_calculateVertexCount()[​](#_calculatevertexcount "Direct link to _calculateVertexCount()")

> **\_calculateVertexCount**(`positions`): `number`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:108](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L108)

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### positions[​](#positions "Direct link to positions")

`Buffer`

#### Returns[​](#returns-4 "Direct link to Returns")

`number`

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`_calculateVertexCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#_calculatevertexcount)

***

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-5 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`[dispose]`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#dispose)

***

### adopt()[​](#adopt "Direct link to adopt()")

> **adopt**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:32

Adopt a live child with an undefined owner. Caller-managed and already-owned children are borrowed.

#### Type Parameters[​](#type-parameters "Direct link to Type Parameters")

##### T[​](#t "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

`T`

#### Returns[​](#returns-6 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`adopt`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#adopt)

***

### ~~attachResource()~~[​](#attachresource "Direct link to attachresource")

> **attachResource**(`resource`): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:46

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### resource[​](#resource "Direct link to resource")

`Resource`

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use resource.transferOwnershipTo(this).

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`attachResource`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#attachresource)

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

#### Returns[​](#returns-8 "Direct link to Returns")

`this`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

Use destroy().

#### Inherited from[​](#inherited-from-14 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`delete`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#delete)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-9 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-15 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`destroy`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#destroy)

***

### ~~destroyAttachedResource()~~[​](#destroyattachedresource "Direct link to destroyattachedresource")

> **destroyAttachedResource**(`resource`): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:50

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### resource[​](#resource-1 "Direct link to resource")

`Resource`

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-2 "Direct link to Deprecated")

Check resource.owner and call resource.destroy().

#### Inherited from[​](#inherited-from-16 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`destroyAttachedResource`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#destroyattachedresource)

***

### ~~detachResource()~~[​](#detachresource "Direct link to detachresource")

> **detachResource**(`resource`): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:48

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### resource[​](#resource-2 "Direct link to resource")

`Resource`

#### Returns[​](#returns-11 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-3 "Direct link to Deprecated")

Use resource.transferOwnershipTo(null). Only detaches a child owned by this.

#### Inherited from[​](#inherited-from-17 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`detachResource`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#detachresource)

***

### getAttributes()[​](#getattributes "Direct link to getAttributes()")

> **getAttributes**(): `Record`<`string`, `Buffer`>

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:99](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L99)

Returns the GPU vertex buffers.

#### Returns[​](#returns-12 "Direct link to Returns")

`Record`<`string`, `Buffer`>

#### Inherited from[​](#inherited-from-18 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`getAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#getattributes)

***

### getIndexes()[​](#getindexes "Direct link to getIndexes()")

> **getIndexes**(): `Buffer` | `null`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:104](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L104)

Returns the GPU index buffer, or `null` for non-indexed geometry.

#### Returns[​](#returns-13 "Direct link to Returns")

`Buffer` | `null`

#### Inherited from[​](#inherited-from-19 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`getIndexes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#getindexes)

***

### getVertexCount()[​](#getvertexcount "Direct link to getVertexCount()")

> **getVertexCount**(): `number`

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:94](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L94)

Returns the draw vertex count.

#### Returns[​](#returns-14 "Direct link to Returns")

`number`

#### Inherited from[​](#inherited-from-20 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`getVertexCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#getvertexcount)

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-15 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-21 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#releaseownershipof)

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

#### Returns[​](#returns-16 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-22 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#takeownershipof)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:38

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-17 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-23 "Direct link to Inherited from")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md#transferownershipto)
