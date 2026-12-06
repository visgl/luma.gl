# Abstract Class: Framebuffer

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:31](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L31)

Create new textures with correct size for all attachments.

## Note[​](#note "Direct link to Note")

resize() destroys existing textures (if size has changed).

## Extends[​](#extends "Direct link to Extends")

* [`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md)<`Omit`<[`FramebufferProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/FramebufferProps.md), `"owner"`>>

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new Framebuffer**(`device`, `props?`): `Framebuffer`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:45](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L45)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

[`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

##### props?[​](#props "Direct link to props?")

[`FramebufferProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/FramebufferProps.md) = `{}`

#### Returns[​](#returns "Direct link to Returns")

`Framebuffer`

#### Overrides[​](#overrides "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`constructor`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### colorAttachments[​](#colorattachments "Direct link to colorAttachments")

> `abstract` **colorAttachments**: [`TextureView`](https://luma.gl/next/docs/packages/core/generated/classes/TextureView.md)\[]

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:41](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L41)

Color attachments

***

### depthStencilAttachment[​](#depthstencilattachment "Direct link to depthStencilAttachment")

> `abstract` **depthStencilAttachment**: [`TextureView`](https://luma.gl/next/docs/packages/core/generated/classes/TextureView.md) | `null`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:43](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L43)

Depth-stencil attachment, if provided

***

### device[​](#device-1 "Direct link to device")

> `abstract` `readonly` **device**: [`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:127](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L127)

The device that this resource is associated with

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`device`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#device)

***

### handle[​](#handle "Direct link to handle")

> `abstract` `readonly` **handle**: `unknown`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:129](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L129)

The handle for the underlying resource, e.g. WebGL object or WebGPU handle

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`handle`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#handle)

***

### height[​](#height "Direct link to height")

> **height**: `number`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:39](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L39)

Height of all attachments in this framebuffer

***

### id[​](#id "Direct link to id")

> **id**: `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:121](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L121)

props.id, for debugging.

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`id`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#id)

***

### props[​](#props-1 "Direct link to props")

> `readonly` **props**: `Required`<`Props`>

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:123](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L123)

The props that this resource was created with

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`props`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#props-1)

***

### userData[​](#userdata "Direct link to userData")

> `readonly` **userData**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:125](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L125)

User data object, reserved for the application

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`userData`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#userdata)

***

### width[​](#width "Direct link to width")

> **width**: `number`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:37](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L37)

Width of all attachments in this framebuffer

***

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<`Omit`<[`FramebufferProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/FramebufferProps.md), `"owner"`>>

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:222](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L222)

Default properties for resource

#### Overrides[​](#overrides-1 "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`defaultProps`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#defaultprops)

## Accessors[​](#accessors "Direct link to Accessors")

### \[toStringTag][​](#tostringtag "Direct link to \[toStringTag]")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **\[toStringTag]**(): `string`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L32)

##### Returns[​](#returns-1 "Direct link to Returns")

`string`

#### Overrides[​](#overrides-2 "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`[toStringTag]`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tostringtag)

***

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:58](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L58)

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-2 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`destroyed`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#destroyed)

***

### isHandleBorrowed[​](#ishandleborrowed "Direct link to isHandleBorrowed")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **isHandleBorrowed**(): `boolean`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L146)

Whether luma.gl may only reference the opaque externally owned resource handle.

##### Returns[​](#returns-3 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`isHandleBorrowed`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#ishandleborrowed)

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-3 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)\[]

Defined in: [modules/core/src/api/adapter/resources/resource.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L53)

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-4 "Direct link to Returns")

readonly [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)\[]

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`ownedResources`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-4 "Direct link to Get Signature")

> **get** **owner**(): [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L35)

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-5 "Direct link to Returns")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`owner`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#owner)

***

### ownsHandle[​](#ownshandle "Direct link to ownsHandle")

#### Get Signature[​](#get-signature-5 "Direct link to Get Signature")

> **get** **ownsHandle**(): `boolean`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:139](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L139)

Whether luma.gl created and owns the underlying resource handle.

##### Returns[​](#returns-6 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`ownsHandle`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#ownshandle)

## Methods[​](#methods "Direct link to Methods")

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:101](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L101)

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`[dispose]`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#dispose)

***

### adopt()[​](#adopt "Direct link to adopt()")

> **adopt**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:63](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L63)

Adopt a live child with an undefined owner. Caller-managed and already-owned children are borrowed.

#### Type Parameters[​](#type-parameters "Direct link to Type Parameters")

##### T[​](#t "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

`T`

#### Returns[​](#returns-8 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`adopt`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#adopt)

***

### ~~attachResource()~~[​](#attachresource "Direct link to attachresource")

> **attachResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:141](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L141)

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### resource[​](#resource "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-9 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

Use resource.transferOwnershipTo(this).

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`attachResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#attachresource)

***

### clone()[​](#clone "Direct link to clone()")

> **clone**(`__namedParameters?`): `Framebuffer`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:74](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L74)

Create a copy of this framebuffer with new attached textures, with same props but of the specified size.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### \_\_namedParameters?[​](#__namedparameters "Direct link to __namedParameters?")

`object` & [`ResourceProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ResourceProps.md) = `{}`

#### Returns[​](#returns-10 "Direct link to Returns")

`Framebuffer`

#### Note[​](#note-1 "Direct link to Note")

Does not copy contents of the attached textures.

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:135](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L135)

#### Returns[​](#returns-11 "Direct link to Returns")

`this`

#### Deprecated[​](#deprecated-1 "Direct link to Deprecated")

Use destroy().

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`delete`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#delete)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:106](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L106)

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-12 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-14 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`destroy`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#destroy)

***

### ~~destroyAttachedResource()~~[​](#destroyattachedresource "Direct link to destroyattachedresource")

> **destroyAttachedResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:153](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L153)

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### resource[​](#resource-1 "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-13 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-2 "Direct link to Deprecated")

Check resource.owner and call resource.destroy().

#### Inherited from[​](#inherited-from-15 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`destroyAttachedResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#destroyattachedresource)

***

### ~~detachResource()~~[​](#detachresource "Direct link to detachresource")

> **detachResource**(`resource`): `void`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L146)

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### resource[​](#resource-2 "Direct link to resource")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Returns[​](#returns-14 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-3 "Direct link to Deprecated")

Use resource.transferOwnershipTo(null). Only detaches a child owned by this.

#### Inherited from[​](#inherited-from-16 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`detachResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#detachresource)

***

### getProps()[​](#getprops "Direct link to getProps()")

> **getProps**(): `object`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:174](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L174)

Combines a map of user props and default props, only including props from defaultProps

#### Returns[​](#returns-15 "Direct link to Returns")

`object`

returns a map of overridden default props

#### Inherited from[​](#inherited-from-17 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`getProps`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#getprops)

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:76](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L76)

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-16 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-18 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#releaseownershipof)

***

### ~~resize()~~[​](#resize "Direct link to resize")

#### Call Signature[​](#call-signature "Direct link to Call Signature")

> **resize**(`size`): `void`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:109](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L109)

Resizes all attachments

##### Parameters[​](#parameters-7 "Direct link to Parameters")

###### size[​](#size "Direct link to size")

###### height[​](#height-1 "Direct link to height")

`number`

###### width[​](#width-1 "Direct link to width")

`number`

##### Returns[​](#returns-17 "Direct link to Returns")

`void`

##### Note[​](#note-2 "Direct link to Note")

resize() destroys existing textures (if size has changed).

##### Deprecated[​](#deprecated-4 "Direct link to Deprecated")

Use framebuffer.clone()

#### Call Signature[​](#call-signature-1 "Direct link to Call Signature")

> **resize**(`size`): `void`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:110](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L110)

Resizes all attachments

##### Parameters[​](#parameters-8 "Direct link to Parameters")

###### size[​](#size-1 "Direct link to size")

\[`number`, `number`]

##### Returns[​](#returns-18 "Direct link to Returns")

`void`

##### Note[​](#note-3 "Direct link to Note")

resize() destroys existing textures (if size has changed).

##### Deprecated[​](#deprecated-5 "Direct link to Deprecated")

Use framebuffer.clone()

#### Call Signature[​](#call-signature-2 "Direct link to Call Signature")

> **resize**(): `void`

Defined in: [modules/core/src/api/adapter/resources/framebuffer.ts:111](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/framebuffer.ts#L111)

Resizes all attachments

##### Returns[​](#returns-19 "Direct link to Returns")

`void`

##### Note[​](#note-4 "Direct link to Note")

resize() destroys existing textures (if size has changed).

##### Deprecated[​](#deprecated-6 "Direct link to Deprecated")

Use framebuffer.clone()

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:70](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L70)

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-20 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-19 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#takeownershipof)

***

### toJSON()[​](#tojson "Direct link to toJSON()")

> **toJSON**(): `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:116](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L116)

Compact serialization for assertion diffs and structured debug logs.

#### Returns[​](#returns-21 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-20 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`toJSON`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tojson)

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:111](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L111)

Returns a string representation of an object.

#### Returns[​](#returns-22 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-21 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`toString`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tostring)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:83](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L83)

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

#### Returns[​](#returns-23 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-22 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#transferownershipto)
