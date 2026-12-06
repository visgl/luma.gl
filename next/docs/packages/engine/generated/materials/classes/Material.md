# Class: Material\<TModuleProps, TBindings>

Defined in: [modules/engine/src/materials/material.ts:91](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L91)

Material owns bind group `3` resources and uniforms for one material instance.

`setProps()` mutates uniform values in place. Structural resource changes are expressed through `clone({...})`, which creates a new material identity.

## Extends[​](#extends "Direct link to Extends")

* `Resource`

## Type Parameters[​](#type-parameters "Direct link to Type Parameters")

### TModuleProps[​](#tmoduleprops "Direct link to TModuleProps")

`TModuleProps` *extends* `MaterialModuleProps` = `MaterialModuleProps`

### TBindings[​](#tbindings "Direct link to TBindings")

`TBindings` *extends* `MaterialBindings` = `MaterialBindings`

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new Material**<`TModuleProps`, `TBindings`>(`device`, `props?`): `Material`<`TModuleProps`, `TBindings`>

Defined in: [modules/engine/src/materials/material.ts:112](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L112)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### props?[​](#props "Direct link to props?")

[`MaterialProps`](https://luma.gl/next/docs/packages/engine/generated/materials/type-aliases/MaterialProps.md)<`TModuleProps`, `TBindings`> = `{}`

#### Returns[​](#returns "Direct link to Returns")

`Material`<`TModuleProps`, `TBindings`>

#### Overrides[​](#overrides "Direct link to Overrides")

`Resource.constructor`

## Properties[​](#properties "Direct link to Properties")

### bindings[​](#bindings "Direct link to bindings")

> `readonly` **bindings**: `Record`<`string`, `MaterialBinding`> = `{}`

Defined in: [modules/engine/src/materials/material.ts:106](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L106)

Internal binding store including uniform buffers and resource bindings.

***

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: `Device`

Defined in: [modules/engine/src/materials/material.ts:100](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L100)

Device that owns the material resources.

***

### factory[​](#factory "Direct link to factory")

> `readonly` **factory**: [`MaterialFactory`](https://luma.gl/next/docs/packages/engine/generated/materials/classes/MaterialFactory.md)<`TModuleProps`, `TBindings`>

Defined in: [modules/engine/src/materials/material.ts:102](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L102)

Factory that defines the material schema.

***

### id[​](#id "Direct link to id")

> `readonly` **id**: `string`

Defined in: [modules/engine/src/materials/material.ts:96](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L96)

Application-provided identifier.

***

### metadata[​](#metadata "Direct link to metadata")

> **metadata**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/materials/material.ts:98](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L98)

Structured metadata associated with this material.

***

### shaderInputs[​](#shaderinputs "Direct link to shaderInputs")

> `readonly` **shaderInputs**: [`ShaderInputs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ShaderInputs.md)<`TModuleProps`>

Defined in: [modules/engine/src/materials/material.ts:104](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L104)

Shader inputs for the material-owned modules.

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

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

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

### clone()[​](#clone "Direct link to clone()")

> **clone**(`props?`): `Material`<`TModuleProps`, `TBindings`>

Defined in: [modules/engine/src/materials/material.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L146)

Creates a new material variant with optional structural and uniform overrides.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### props?[​](#props-1 "Direct link to props?")

`MaterialCloneProps`<`TModuleProps`, `TBindings`> = `{}`

#### Returns[​](#returns-7 "Direct link to Returns")

`Material`<`TModuleProps`, `TBindings`>

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

#### Returns[​](#returns-8 "Direct link to Returns")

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

#### Returns[​](#returns-9 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

`Resource.destroy`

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

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

`Resource.destroyAttachedResource`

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

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

`Resource.detachResource`

***

### getBindGroupCacheKey()[​](#getbindgroupcachekey "Direct link to getBindGroupCacheKey()")

> **getBindGroupCacheKey**(`group`): `object` | `null`

Defined in: [modules/engine/src/materials/material.ts:254](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L254)

Returns the stable bind-group cache token for the requested bind group.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### group[​](#group "Direct link to group")

`number`

#### Returns[​](#returns-12 "Direct link to Returns")

`object` | `null`

***

### getBindings()[​](#getbindings "Direct link to getBindings()")

> **getBindings**(`shaderLayout?`): `Partial`<{ \[K in string | number | symbol]: Binding }> & `Record`<`string`, `Binding`>

Defined in: [modules/engine/src/materials/material.ts:215](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L215)

Returns resolved bindings, including internal uniform buffers and ready texture sources.

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### shaderLayout?[​](#shaderlayout "Direct link to shaderLayout?")

`AnyShaderLayout` = `...`

Reflected bindings used to select copied or external texture resolution.

#### Returns[​](#returns-13 "Direct link to Returns")

`Partial`<{ \[K in string | number | symbol]: Binding }> & `Record`<`string`, `Binding`>

***

### getBindingsByGroup()[​](#getbindingsbygroup "Direct link to getBindingsByGroup()")

> **getBindingsByGroup**(`shaderLayout?`): `BindingsByGroup`

Defined in: [modules/engine/src/materials/material.ts:249](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L249)

Packages resolved material bindings into logical bind group `3`.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### shaderLayout?[​](#shaderlayout-1 "Direct link to shaderLayout?")

`AnyShaderLayout` = `...`

Reflected bindings used to select copied or external texture resolution.

#### Returns[​](#returns-14 "Direct link to Returns")

`BindingsByGroup`

***

### getBindingsUpdateTimestamp()[​](#getbindingsupdatetimestamp "Direct link to getBindingsUpdateTimestamp()")

> **getBindingsUpdateTimestamp**(): `number`

Defined in: [modules/engine/src/materials/material.ts:260](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L260)

Returns the latest update timestamp across material-owned resources.

#### Returns[​](#returns-15 "Direct link to Returns")

`number`

***

### getResourceBindings()[​](#getresourcebindings "Direct link to getResourceBindings()")

> **getResourceBindings**(): `Partial`<`TBindings`>

Defined in: [modules/engine/src/materials/material.ts:199](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L199)

Returns the material-owned resource bindings without internal uniform buffers.

#### Returns[​](#returns-16 "Direct link to Returns")

`Partial`<`TBindings`>

***

### ownsBinding()[​](#ownsbinding "Direct link to ownsBinding()")

> **ownsBinding**(`bindingName`): `boolean`

Defined in: [modules/engine/src/materials/material.ts:170](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L170)

Returns `true` if this material owns the supplied binding name.

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### bindingName[​](#bindingname "Direct link to bindingName")

`string`

#### Returns[​](#returns-17 "Direct link to Returns")

`boolean`

***

### ownsModule()[​](#ownsmodule "Direct link to ownsModule()")

> **ownsModule**(`moduleName`): `boolean`

Defined in: [modules/engine/src/materials/material.ts:175](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L175)

Returns `true` if this material owns the supplied shader module.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### moduleName[​](#modulename "Direct link to moduleName")

`string`

#### Returns[​](#returns-18 "Direct link to Returns")

`boolean`

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-19 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

`Resource.releaseOwnershipOf`

***

### setProps()[​](#setprops "Direct link to setProps()")

> **setProps**(`props`): `void`

Defined in: [modules/engine/src/materials/material.ts:180](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L180)

Updates material uniform/module props in place without changing material identity.

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### props[​](#props-2 "Direct link to props")

`MaterialPropsUpdate`<`TModuleProps`>

#### Returns[​](#returns-20 "Direct link to Returns")

`void`

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-3 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-21 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

`Resource.takeOwnershipOf`

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:38

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-14 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-22 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

`Resource.transferOwnershipTo`

***

### updateShaderInputs()[​](#updateshaderinputs "Direct link to updateShaderInputs()")

> **updateShaderInputs**(`commandEncoder?`): `void`

Defined in: [modules/engine/src/materials/material.ts:190](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L190)

Updates managed uniform buffers and shader-input-owned bindings.

#### Parameters[​](#parameters-15 "Direct link to Parameters")

##### commandEncoder?[​](#commandencoder "Direct link to commandEncoder?")

`CommandEncoder`

Optional encoder used to order material uniform uploads with subsequent draw commands.

#### Returns[​](#returns-23 "Direct link to Returns")

`void`
