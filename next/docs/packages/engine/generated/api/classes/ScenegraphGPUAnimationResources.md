# Class: ScenegraphGPUAnimationResources

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:22](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L22)

Storage and instance attributes for one primitive using the GPU animation shader module.

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new ScenegraphGPUAnimationResources**(`device`, `layout`, `animationJointCount`, `morphTargetCount`, `capacity?`, `id?`): `ScenegraphGPUAnimationResources`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:31](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L31)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### layout[​](#layout "Direct link to layout")

[`ScenegraphGPUAnimationLayout`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/ScenegraphGPUAnimationLayout.md)

##### animationJointCount[​](#animationjointcount "Direct link to animationJointCount")

`number`

##### morphTargetCount[​](#morphtargetcount "Direct link to morphTargetCount")

`number`

##### capacity?[​](#capacity "Direct link to capacity?")

`number` = `1`

##### id?[​](#id "Direct link to id?")

`string` = `'scenegraph-animation'`

#### Returns[​](#returns "Direct link to Returns")

`ScenegraphGPUAnimationResources`

#### Overrides[​](#overrides "Direct link to Overrides")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### animationBlend[​](#animationblend "Direct link to animationBlend")

> `readonly` **animationBlend**: `Float32Array`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:28](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L28)

***

### animationBlendBuffer[​](#animationblendbuffer "Direct link to animationBlendBuffer")

> `readonly` **animationBlendBuffer**: `Buffer`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:29](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L29)

***

### animationFrames[​](#animationframes "Direct link to animationFrames")

> `readonly` **animationFrames**: `Buffer` | `Texture`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:23](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L23)

***

### animationFrameStride[​](#animationframestride "Direct link to animationFrameStride")

> `readonly` **animationFrameStride**: `number`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:25](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L25)

***

### animationFrameValues[​](#animationframevalues "Direct link to animationFrameValues")

> `readonly` **animationFrameValues**: `Float32Array`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:24](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L24)

***

### animationJointCount[​](#animationjointcount-1 "Direct link to animationJointCount")

> `readonly` **animationJointCount**: `number`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:34](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L34)

***

### animationParameterBuffer[​](#animationparameterbuffer "Direct link to animationParameterBuffer")

> `readonly` **animationParameterBuffer**: `Buffer`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:27](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L27)

***

### animationParameters[​](#animationparameters "Direct link to animationParameters")

> `readonly` **animationParameters**: `Float32Array`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:26](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L26)

***

### layout[​](#layout-1 "Direct link to layout")

> `readonly` **layout**: [`ScenegraphGPUAnimationLayout`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/ScenegraphGPUAnimationLayout.md)

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:33](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L33)

***

### morphTargetCount[​](#morphtargetcount-1 "Direct link to morphTargetCount")

> `readonly` **morphTargetCount**: `number`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L35)

## Accessors[​](#accessors "Direct link to Accessors")

### attributes[​](#attributes "Direct link to attributes")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **attributes**(): `Record`<`string`, `Buffer`>

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:90](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L90)

Vertex attributes consumed by the GPU animation shader module.

##### Returns[​](#returns-1 "Direct link to Returns")

`Record`<`string`, `Buffer`>

***

### bindings[​](#bindings "Direct link to bindings")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **bindings**(): `object`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:85](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L85)

##### Returns[​](#returns-2 "Direct link to Returns")

`object`

###### gpuAnimationFrames[​](#gpuanimationframes "Direct link to gpuAnimationFrames")

> **gpuAnimationFrames**: `Buffer` | `Texture`

***

### bufferLayout[​](#bufferlayout "Direct link to bufferLayout")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **bufferLayout**(): `BufferLayout`\[]

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:97](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L97)

##### Returns[​](#returns-3 "Direct link to Returns")

`BufferLayout`\[]

***

### defines[​](#defines "Direct link to defines")

#### Get Signature[​](#get-signature-3 "Direct link to Get Signature")

> **get** **defines**(): `Record`<`string`, `boolean` | `number`>

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:78](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L78)

Shader options for the shared GPU animation module.

##### Returns[​](#returns-4 "Direct link to Returns")

`Record`<`string`, `boolean` | `number`>

***

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature-4 "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-5 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

`Resource.destroyed`

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-5 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-6 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

`Resource.ownedResources`

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-6 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-7 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

`Resource.owner`

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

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

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

`Resource.destroy`

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-11 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-12 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-13 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

`Resource.transferOwnershipTo`

***

### upload()[​](#upload "Direct link to upload()")

> **upload**(): `void`

Defined in: [modules/engine/src/api/animation/scenegraph-gpu-animation.ts:105](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/animation/scenegraph-gpu-animation.ts#L105)

Uploads the baked atlas after sampling has finished.

#### Returns[​](#returns-14 "Direct link to Returns")

`void`
