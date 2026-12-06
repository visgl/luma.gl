# Class: GPUVectorGeometry

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry.ts:27](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry.ts#L27)

Reusable GPU-only geometry. Direct construction borrows the input vectors. The upload factory owns its backing geometry through the Resource lifetime.

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new GPUVectorGeometry**(`props`): `GPUVectorGeometry`

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry.ts:34](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry.ts#L34)

#### Parameters[​](#parameters "Direct link to Parameters")

##### props[​](#props "Direct link to props")

[`GPUVectorGeometryProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorGeometryProps.md)

#### Returns[​](#returns "Direct link to Returns")

`GPUVectorGeometry`

#### Overrides[​](#overrides "Direct link to Overrides")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### attributes[​](#attributes "Direct link to attributes")

> `readonly` **attributes**: [`GPUVectorModelAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelAttributes.md)

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry.ts:28](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry.ts#L28)

***

### bufferLayout?[​](#bufferlayout "Direct link to bufferLayout?")

> `readonly` `optional` **bufferLayout?**: `BufferLayout`\[]

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry.ts#L32)

***

### indices[​](#indices "Direct link to indices")

> `readonly` **indices**: [`GPUVectorModelInput`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInput.md) | `null`

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry.ts:29](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry.ts#L29)

***

### topology[​](#topology "Direct link to topology")

> `readonly` **topology**: `PrimitiveTopology`

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry.ts:30](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry.ts#L30)

***

### vertexCount?[​](#vertexcount "Direct link to vertexCount?")

> `readonly` `optional` **vertexCount?**: `number`

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry.ts:31](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry.ts#L31)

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

[`Model`](https://luma.gl/next/docs/packages/engine/generated/api/classes/Model.md).[`ownedResources`](https://luma.gl/next/docs/packages/engine/generated/api/classes/Model.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`Model`](https://luma.gl/next/docs/packages/engine/generated/api/classes/Model.md).[`owner`](https://luma.gl/next/docs/packages/engine/generated/api/classes/Model.md#owner)

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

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

### ~~attachResource()~~[​](#attachresource "Direct link to attachresource")

> **attachResource**(`resource`): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:46

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### resource[​](#resource "Direct link to resource")

`Resource`

#### Returns[​](#returns-6 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use resource.transferOwnershipTo(this).

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

`Resource.attachResource`

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

#### Returns[​](#returns-7 "Direct link to Returns")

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

#### Returns[​](#returns-8 "Direct link to Returns")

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

#### Returns[​](#returns-9 "Direct link to Returns")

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

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-3 "Direct link to Deprecated")

Use resource.transferOwnershipTo(null). Only detaches a child owned by this.

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

`Resource.detachResource`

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

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-12 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:38

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-13 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

`Resource.transferOwnershipTo`
