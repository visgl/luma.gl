# ~~Class: TextureTransform~~

Defined in: [modules/engine/src/api/compute/texture-transform.ts:40](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L40)

Creates a pipeline for texture→texture transforms.

## Deprecated[​](#deprecated "Direct link to Deprecated")

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new TextureTransform**(`device`, `props`): `TextureTransform`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:46](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L46)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### props[​](#props "Direct link to props")

[`TextureTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureTransformProps.md)

#### Returns[​](#returns "Direct link to Returns")

`TextureTransform`

#### Overrides[​](#overrides "Direct link to Overrides")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### ~~device~~[​](#device-1 "Direct link to device-1")

> `readonly` **device**: `Device`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:41](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L41)

***

### ~~model~~[​](#model "Direct link to model")

> `readonly` **model**: [`GPUVectorModel`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorModel.md)

Defined in: [modules/engine/src/api/compute/texture-transform.ts:42](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L42)

## Accessors[​](#accessors "Direct link to Accessors")

### ~~destroyed~~[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-1 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

`Resource.destroyed`

***

### ~~ownedResources~~[​](#ownedresources "Direct link to ownedresources")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-2 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

`Resource.ownedResources`

***

### ~~owner~~[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

`Resource.owner`

## Methods[​](#methods "Direct link to Methods")

### ~~\[dispose]\()~~[​](#dispose "Direct link to dispose")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

`Resource.[dispose]`

***

### ~~adopt()~~[​](#adopt "Direct link to adopt")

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

### ~~destroy()~~[​](#destroy "Direct link to destroy")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-6 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

`Resource.destroy`

***

### ~~getFramebuffer()~~[​](#getframebuffer "Direct link to getframebuffer")

> **getFramebuffer**(): `Framebuffer`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:112](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L112)

Returns the framebuffer owned by this transform.

#### Returns[​](#returns-7 "Direct link to Returns")

`Framebuffer`

***

### ~~getTargetTexture()~~[​](#gettargettexture "Direct link to gettargettexture")

> **getTargetTexture**(): `Texture`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:107](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L107)

Returns the borrowed output texture.

#### Returns[​](#returns-8 "Direct link to Returns")

`Texture`

***

### ~~releaseOwnershipOf()~~[​](#releaseownershipof "Direct link to releaseownershipof")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-9 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### ~~run()~~[​](#run "Direct link to run")

> **run**(`options?`): `void`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:91](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L91)

Renders one transform pass and submits it to the device.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### options?[​](#options "Direct link to options?")

`DeviceResourceProps` & `object` & `object`

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

***

### ~~takeOwnershipOf()~~[​](#takeownershipof "Direct link to takeownershipof")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-11 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### ~~transferOwnershipTo()~~[​](#transferownershipto "Direct link to transferownershipto")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:38

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-12 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

`Resource.transferOwnershipTo`
