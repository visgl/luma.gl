# Class: Scenegraph

Defined in: [modules/engine/src/scenegraph/scenegraph.ts:43](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph.ts#L43)

One runtime scene with independently movable, batched asset placements.

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new Scenegraph**(`props?`): `Scenegraph`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:22

Creates an adoptable resource unless an explicit lifetime policy is supplied.

#### Parameters[​](#parameters "Direct link to Parameters")

##### props?[​](#props "Direct link to props?")

`ResourceProps`

#### Returns[​](#returns "Direct link to Returns")

`Scenegraph`

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### root[​](#root "Direct link to root")

> `readonly` **root**: [`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

Defined in: [modules/engine/src/scenegraph/scenegraph.ts:45](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph.ts#L45)

Transform parent of the scene's placements.

## Accessors[​](#accessors "Direct link to Accessors")

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-1 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

`Resource.destroyed`

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-2 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

`Resource.ownedResources`

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

`Resource.owner`

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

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

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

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

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

`Resource.attachResource`

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

#### Returns[​](#returns-7 "Direct link to Returns")

`this`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

Use destroy().

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.delete`

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-8 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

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

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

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

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

`Resource.detachResource`

***

### draw()[​](#draw "Direct link to draw()")

> **draw**(`pass`, `view`): `number`

Defined in: [modules/engine/src/scenegraph/scenegraph.ts:65](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph.ts#L65)

Batch visible root placements by asset, composing the scene and placement transforms.

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### pass[​](#pass "Direct link to pass")

`RenderPass`

##### view[​](#view "Direct link to view")

[`ScenegraphView`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphView.md)

#### Returns[​](#returns-11 "Direct link to Returns")

`number`

***

### instantiate()[​](#instantiate "Direct link to instantiate()")

> **instantiate**(`asset`): [`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

Defined in: [modules/engine/src/scenegraph/scenegraph.ts:50](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph.ts#L50)

Place a borrowed asset under the scene root. Destroy the returned group to remove it.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### asset[​](#asset "Direct link to asset")

[`ScenegraphAsset`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphAsset.md)

#### Returns[​](#returns-12 "Direct link to Returns")

[`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-13 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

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

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:38

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-15 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

`Resource.transferOwnershipTo`
