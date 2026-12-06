# Abstract Class: VertexArray

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:28](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L28)

Stores attribute bindings. Makes it easy to share a render pipeline and use separate vertex arrays.

## Note[​](#note "Direct link to Note")

Backend-specific attribute accessor metadata is no longer stored in the shared base class. WebGL derives and caches that information in its own implementation, while WebGPU only tracks the logical buffer bindings it needs to rebind at draw time.

## Extends[​](#extends "Direct link to Extends")

* [`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md)<[`VertexArrayProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/VertexArrayProps.md)>

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new VertexArray**(`device`, `props`): `VertexArray`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:54](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L54)

Creates a backend-agnostic vertex-array container.

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

[`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

The device that owns the vertex array.

##### props[​](#props "Direct link to props")

[`VertexArrayProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/VertexArrayProps.md)

Vertex-array initialization properties.

#### Returns[​](#returns "Direct link to Returns")

`VertexArray`

#### Overrides[​](#overrides "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`constructor`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### attributeByteOffsets[​](#attributebyteoffsets "Direct link to attributeByteOffsets")

> **attributeByteOffsets**: `number`\[]

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:47](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L47)

Byte offsets added to every attribute read from each buffer slot or attribute location.

***

### attributes[​](#attributes "Direct link to attributes")

> **attributes**: ([`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md) | [`TypedArray`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TypedArray.md) | `null`)\[]

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:45](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L45)

Buffers or constants indexed by backend-defined buffer slot or attribute location.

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

### id[​](#id "Direct link to id")

> **id**: `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:121](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L121)

props.id, for debugging.

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`id`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#id)

***

### indexBuffer[​](#indexbuffer "Direct link to indexBuffer")

> **indexBuffer**: [`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md) | `null` = `null`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:43](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L43)

Index buffer

***

### maxVertexAttributes[​](#maxvertexattributes "Direct link to maxVertexAttributes")

> `readonly` **maxVertexAttributes**: `number`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:40](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L40)

Max number of vertex attributes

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

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<[`VertexArrayProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/VertexArrayProps.md)>

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:29](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L29)

Default properties for resource

#### Overrides[​](#overrides-1 "Direct link to Overrides")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`defaultProps`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#defaultprops)

## Accessors[​](#accessors "Direct link to Accessors")

### \[toStringTag][​](#tostringtag "Direct link to \[toStringTag]")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **\[toStringTag]**(): `string`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L35)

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

### bindBeforeRender()[​](#bindbeforerender "Direct link to bindBeforeRender()")

> `abstract` **bindBeforeRender**(`renderPass`): `void`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:71](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L71)

Applies any backend-specific bindings required before a draw call.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### renderPass[​](#renderpass "Direct link to renderPass")

[`RenderPass`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPass.md)

#### Returns[​](#returns-10 "Direct link to Returns")

`void`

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

### getBufferSlot()[​](#getbufferslot "Direct link to getBufferSlot()")

> **getBufferSlot**(`bufferName`): `number` | `null`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:76](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L76)

Returns the backend-defined slot for a logical buffer name, if known.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### bufferName[​](#buffername "Direct link to bufferName")

`string`

#### Returns[​](#returns-15 "Direct link to Returns")

`number` | `null`

***

### getDrawValidationError()[​](#getdrawvalidationerror "Direct link to getDrawValidationError()")

> **getDrawValidationError**(): `string` | `null`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:81](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L81)

Returns a draw-blocking validation error, or null if this vertex array can be drawn.

#### Returns[​](#returns-16 "Direct link to Returns")

`string` | `null`

***

### getProps()[​](#getprops "Direct link to getProps()")

> **getProps**(): `object`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:174](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L174)

Combines a map of user props and default props, only including props from defaultProps

#### Returns[​](#returns-17 "Direct link to Returns")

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

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-18 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-18 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#releaseownershipof)

***

### setBuffer()[​](#setbuffer "Direct link to setBuffer()")

> `abstract` **setBuffer**(`bufferSlot`, `buffer`, `byteOffset?`): `void`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:68](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L68)

Sets one backend-defined buffer slot or attribute location.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### bufferSlot[​](#bufferslot "Direct link to bufferSlot")

`number`

##### buffer[​](#buffer "Direct link to buffer")

[`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md) | `null`

##### byteOffset?[​](#byteoffset "Direct link to byteOffset?")

`number`

Byte offset added to every attribute read from this buffer, for example when the buffer is shared and the vertex data starts inside it. Defaults to 0.

#### Returns[​](#returns-19 "Direct link to Returns")

`void`

***

### ~~setConstantWebGL()~~[​](#setconstantwebgl "Direct link to setconstantwebgl")

> **setConstantWebGL**(`location`, `value`): `void`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:88](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L88)

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### location[​](#location "Direct link to location")

`number`

##### value[​](#value "Direct link to value")

[`TypedArray`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TypedArray.md) | `null`

#### Returns[​](#returns-20 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated-4 "Direct link to Deprecated")

Set constant attributes (WebGL only)

***

### setIndexBuffer()[​](#setindexbuffer "Direct link to setIndexBuffer()")

> `abstract` **setIndexBuffer**(`indices`): `void`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:62](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L62)

Sets the index buffer used for indexed rendering.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### indices[​](#indices "Direct link to indices")

[`Buffer`](https://luma.gl/next/docs/packages/core/generated/classes/Buffer.md) | `null`

#### Returns[​](#returns-21 "Direct link to Returns")

`void`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:70](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L70)

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md)

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-22 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-19 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#takeownershipof)

***

### toJSON()[​](#tojson "Direct link to toJSON()")

> **toJSON**(): `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:116](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L116)

Compact serialization for assertion diffs and structured debug logs.

#### Returns[​](#returns-23 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-20 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`toJSON`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tojson)

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/core/src/api/adapter/resources/device-resource.ts:111](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/device-resource.ts#L111)

Returns a string representation of an object.

#### Returns[​](#returns-24 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-21 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`toString`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#tostring)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:83](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L83)

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

[`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null` | `undefined`

#### Returns[​](#returns-25 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-22 "Direct link to Inherited from")

[`DeviceResource`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/core/generated/classes/DeviceResource.md#transferownershipto)

***

### unbindAfterRender()[​](#unbindafterrender "Direct link to unbindAfterRender()")

> `abstract` **unbindAfterRender**(`renderPass`): `void`

Defined in: [modules/core/src/api/adapter/resources/vertex-array.ts:73](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/vertex-array.ts#L73)

Clears any backend-specific bindings after a draw call.

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### renderPass[​](#renderpass-1 "Direct link to renderPass")

[`RenderPass`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPass.md)

#### Returns[​](#returns-26 "Direct link to Returns")

`void`
