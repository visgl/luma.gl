# ~~Class: TextureTransform~~

Defined in: [modules/engine/src/api/compute/texture-transform.ts:57](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L57)

Creates a pipeline for texture→texture transforms.

## Deprecated[​](#deprecated "Direct link to Deprecated")

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new TextureTransform**(`device`, `props`): `TextureTransform`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:67](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L67)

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

### ~~bindings~~[​](#bindings "Direct link to bindings")

> **bindings**: `TextureBinding`\[] = `[]`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:64](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L64)

***

### ~~currentIndex~~[​](#currentindex "Direct link to currentindex")

> **currentIndex**: `number` = `0`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:62](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L62)

***

### ~~device~~[​](#device-1 "Direct link to device-1")

> `readonly` **device**: `Device`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:58](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L58)

***

### ~~model~~[​](#model "Direct link to model")

> `readonly` **model**: [`GPUVectorModel`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorModel.md)

Defined in: [modules/engine/src/api/compute/texture-transform.ts:59](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L59)

***

### ~~resources~~[​](#resources "Direct link to resources")

> **resources**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:65](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L65)

***

### ~~sampler~~[​](#sampler "Direct link to sampler")

> `readonly` **sampler**: `Sampler`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:60](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L60)

***

### ~~samplerTextureMap~~[​](#samplertexturemap "Direct link to samplertexturemap")

> **samplerTextureMap**: `Record`<`string`, `unknown`> | `null` = `null`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:63](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L63)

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

### ~~\_initialize()~~[​](#_initialize "Direct link to _initialize")

> **\_initialize**(`props`): `void`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:138](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L138)

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### props[​](#props-1 "Direct link to props")

[`TextureTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureTransformProps.md)

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

***

### ~~\_setSourceTextureParameters()~~[​](#_setsourcetextureparameters "Direct link to _setsourcetextureparameters")

> **\_setSourceTextureParameters**(): `void`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:178](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L178)

#### Returns[​](#returns-5 "Direct link to Returns")

`void`

***

### ~~\_updateBinding()~~[​](#_updatebinding "Direct link to _updatebinding")

> **\_updateBinding**(`binding`, `__namedParameters`): `TextureBinding`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L146)

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### binding[​](#binding "Direct link to binding")

`TextureBinding`

##### \_\_namedParameters[​](#__namedparameters "Direct link to __namedParameters")

[`TextureTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureTransformProps.md)

#### Returns[​](#returns-6 "Direct link to Returns")

`TextureBinding`

***

### ~~\_updateBindings()~~[​](#_updatebindings "Direct link to _updatebindings")

> **\_updateBindings**(`props`): `void`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:142](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L142)

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### props[​](#props-2 "Direct link to props")

[`TextureTransformProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/TextureTransformProps.md)

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

***

### ~~\[dispose]\()~~[​](#dispose "Direct link to dispose")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-8 "Direct link to Returns")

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

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

`T`

#### Returns[​](#returns-9 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

`Resource.adopt`

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `void`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:109](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L109)

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

Use [destroy](https://luma.gl/next/docs/packages/engine/generated/api/classes/Model.md#destroy).

***

### ~~destroy()~~[​](#destroy "Direct link to destroy")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-11 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

`Resource.destroy`

***

### ~~getFramebuffer()~~[​](#getframebuffer "Direct link to getframebuffer")

> **getFramebuffer**(): `Framebuffer` | `undefined`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:131](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L131)

#### Returns[​](#returns-12 "Direct link to Returns")

`Framebuffer` | `undefined`

***

### ~~getTargetTexture()~~[​](#gettargettexture "Direct link to gettargettexture")

> **getTargetTexture**(): `Texture`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:126](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L126)

#### Returns[​](#returns-13 "Direct link to Returns")

`Texture`

***

### ~~releaseOwnershipOf()~~[​](#releaseownershipof "Direct link to releaseownershipof")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-14 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### ~~run()~~[​](#run "Direct link to run")

> **run**(`options?`): `void`

Defined in: [modules/engine/src/api/compute/texture-transform.ts:113](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/compute/texture-transform.ts#L113)

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### options?[​](#options "Direct link to options?")

`DeviceResourceProps` & `object` & `object`

#### Returns[​](#returns-15 "Direct link to Returns")

`void`

***

### ~~takeOwnershipOf()~~[​](#takeownershipof "Direct link to takeownershipof")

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

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### ~~transferOwnershipTo()~~[​](#transferownershipto "Direct link to transferownershipto")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:38

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-17 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

`Resource.transferOwnershipTo`
