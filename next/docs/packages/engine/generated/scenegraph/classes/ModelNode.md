# Class: ModelNode

Defined in: [modules/engine/src/scenegraph/model-node.ts:30](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L30)

Leaf node that draws a model with the scenegraph transform.

## Extends[​](#extends "Direct link to Extends")

* [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new ModelNode**(`props`): `ModelNode`

Defined in: [modules/engine/src/scenegraph/model-node.ts:46](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L46)

Creates a model node with the supplied inputs.

#### Parameters[​](#parameters "Direct link to Parameters")

##### props[​](#props "Direct link to props")

[`ModelNodeProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ModelNodeProps.md)

#### Returns[​](#returns "Direct link to Returns")

`ModelNode`

#### Overrides[​](#overrides "Direct link to Overrides")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`constructor`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### bounds[​](#bounds "Direct link to bounds")

> **bounds**: [`ScenegraphBounds`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphBounds.md) | `null` = `null`

Defined in: [modules/engine/src/scenegraph/model-node.ts:38](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L38)

Bounds.

***

### display[​](#display "Direct link to display")

> **display**: `boolean` = `true`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:47](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L47)

Whether this node participates in drawing.

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`display`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#display)

***

### gpuAnimation?[​](#gpuanimation "Direct link to gpuAnimation?")

> `readonly` `optional` **gpuAnimation?**: [`ScenegraphGPUAnimationResources`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ScenegraphGPUAnimationResources.md)

Defined in: [modules/engine/src/scenegraph/model-node.ts:34](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L34)

GPU animation when supplied.

***

### hoverable[​](#hoverable "Direct link to hoverable")

> **hoverable**: `boolean` = `true`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:51](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L51)

Local hover eligibility, independent of visibility.

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`hoverable`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#hoverable)

***

### id[​](#id "Direct link to id")

> `readonly` **id**: `string`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:42](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L42)

Stable identifier used to address this node.

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`id`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#id)

***

### instanceMatrices[​](#instancematrices "Direct link to instanceMatrices")

> `readonly` **instanceMatrices**: readonly `NumericArray`\[] | `null`

Defined in: [modules/engine/src/scenegraph/model-node.ts:36](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L36)

Instance matrices.

***

### matrix[​](#matrix "Direct link to matrix")

> **matrix**: `Matrix4`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:44](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L44)

Matrix representing the transform.

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`matrix`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#matrix)

***

### metadata[​](#metadata "Direct link to metadata")

> **metadata**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:59](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L59)

Structured metadata associated with this scene node.

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`metadata`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#metadata)

***

### model[​](#model "Direct link to model")

> `readonly` **model**: [`Model`](https://luma.gl/next/docs/packages/engine/generated/api/classes/Model.md)

Defined in: [modules/engine/src/scenegraph/model-node.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L32)

Model.

***

### position[​](#position "Direct link to position")

> **position**: `Vector3`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L53)

Current local translation relative to the parent.

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`position`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#position)

***

### props[​](#props-1 "Direct link to props")

> **props**: `ScenegraphNodeProps` = `{}`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:64](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L64)

Properties supplied when configuring this node.

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`props`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#props)

***

### rotation[​](#rotation "Direct link to rotation")

> **rotation**: `Vector3`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:55](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L55)

Local rotation relative to the parent node.

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`rotation`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#rotation)

***

### scale[​](#scale "Direct link to scale")

> **scale**: `Vector3`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:57](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L57)

Local scale relative to the parent node.

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`scale`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#scale)

***

### selectable[​](#selectable "Direct link to selectable")

> **selectable**: `boolean` = `true`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:49](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L49)

Local selection eligibility, independent of visibility.

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`selectable`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#selectable)

***

### userData[​](#userdata "Direct link to userData")

> **userData**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:61](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L61)

Application-defined data attached to this node.

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`userData`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#userdata)

## Accessors[​](#accessors "Direct link to Accessors")

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-1 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`destroyed`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#destroyed)

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-2 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`ownedResources`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-3 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`owner`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#owner)

## Methods[​](#methods "Direct link to Methods")

### \_setScenegraphNodeProps()[​](#_setscenegraphnodeprops "Direct link to _setScenegraphNodeProps()")

> **\_setScenegraphNodeProps**(`props`): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:257](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L257)

Performs the set scenegraph node props operation.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### props[​](#props-2 "Direct link to props")

`ScenegraphNodeProps`

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-14 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`_setScenegraphNodeProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#_setscenegraphnodeprops)

***

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-5 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-15 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`[dispose]`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#dispose)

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

#### Inherited from[​](#inherited-from-16 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`adopt`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#adopt)

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:83](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L83)

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

use .destroy()

#### Inherited from[​](#inherited-from-17 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`delete`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#delete)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-8 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-18 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`destroy`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#destroy)

***

### draw()[​](#draw "Direct link to draw()")

> **draw**(`renderPass`): `boolean`

Defined in: [modules/engine/src/scenegraph/model-node.ts:76](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L76)

Draws the prepared renderable objects into the supplied pass.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### renderPass[​](#renderpass "Direct link to renderPass")

`RenderPass`

#### Returns[​](#returns-9 "Direct link to Returns")

`boolean`

***

### getBounds()[​](#getbounds "Direct link to getBounds()")

> **getBounds**(): \[`number`\[], `number`\[]] | `null`

Defined in: [modules/engine/src/scenegraph/model-node.ts:70](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/model-node.ts#L70)

Returns the available bounds for this object.

#### Returns[​](#returns-10 "Direct link to Returns")

\[`number`\[], `number`\[]] | `null`

#### Overrides[​](#overrides-1 "Direct link to Overrides")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`getBounds`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#getbounds)

***

### getCoordinateUniforms()[​](#getcoordinateuniforms "Direct link to getCoordinateUniforms()")

> **getCoordinateUniforms**(`viewMatrix`, `modelMatrix?`): `object`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:198](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L198)

Returns coordinate uniforms.

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### viewMatrix[​](#viewmatrix "Direct link to viewMatrix")

`any`

##### modelMatrix?[​](#modelmatrix "Direct link to modelMatrix?")

`any`

#### Returns[​](#returns-11 "Direct link to Returns")

##### modelMatrix[​](#modelmatrix-1 "Direct link to modelMatrix")

> **modelMatrix**: `any`

Model matrix.

##### objectMatrix[​](#objectmatrix "Direct link to objectMatrix")

> **objectMatrix**: `any`

Object matrix.

##### viewMatrix[​](#viewmatrix-1 "Direct link to viewMatrix")

> **viewMatrix**: `any`

Transform from world space into camera space.

##### worldInverseMatrix[​](#worldinversematrix "Direct link to worldInverseMatrix")

> **worldInverseMatrix**: `any`

World inverse matrix.

##### worldInverseTransposeMatrix[​](#worldinversetransposematrix "Direct link to worldInverseTransposeMatrix")

> **worldInverseTransposeMatrix**: `any`

World inverse transpose matrix.

##### worldMatrix[​](#worldmatrix "Direct link to worldMatrix")

> **worldMatrix**: `any`

Transform from local node coordinates into world space.

#### Inherited from[​](#inherited-from-19 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`getCoordinateUniforms`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#getcoordinateuniforms)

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

#### Returns[​](#returns-12 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-20 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#releaseownershipof)

***

### setMatrix()[​](#setmatrix "Direct link to setMatrix()")

> **setMatrix**(`matrix`, `copyMatrix?`): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:119](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L119)

Updates the local matrix used during scene traversal.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### matrix[​](#matrix-1 "Direct link to matrix")

`any`

##### copyMatrix?[​](#copymatrix "Direct link to copyMatrix?")

`boolean` = `true`

#### Returns[​](#returns-13 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-21 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setMatrix`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setmatrix)

***

### setMatrixComponents()[​](#setmatrixcomponents "Direct link to setMatrixComponents()")

> **setMatrixComponents**(`components`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:128](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L128)

Sets the supplied transform components and optionally recomposes the matrix.

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### components[​](#components "Direct link to components")

###### position?[​](#position-1 "Direct link to position?")

`any`

Local translation as a three-component vector.

###### rotation?[​](#rotation-1 "Direct link to rotation?")

`any`

Local rotation relative to the parent node.

###### scale?[​](#scale-1 "Direct link to scale?")

`any`

Local scale relative to the parent node.

###### update?[​](#update "Direct link to update?")

`boolean`

Whether to recompose the local matrix after applying component changes.

#### Returns[​](#returns-14 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-22 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setMatrixComponents`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setmatrixcomponents)

***

### setPosition()[​](#setposition "Direct link to setPosition()")

> **setPosition**(`position`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:98](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L98)

Sets the local translation. Call updateMatrix() to apply it.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### position[​](#position-2 "Direct link to position")

`any`

#### Returns[​](#returns-15 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-23 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setPosition`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setposition)

***

### setProps()[​](#setprops "Direct link to setProps()")

> **setProps**(`props`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:87](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L87)

Updates props.

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### props[​](#props-3 "Direct link to props")

`ScenegraphNodeProps`

#### Returns[​](#returns-16 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-24 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setprops)

***

### setRotation()[​](#setrotation "Direct link to setRotation()")

> **setRotation**(`rotation`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:105](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L105)

Sets the local Euler angles or quaternion. Call updateMatrix() to apply it.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### rotation[​](#rotation-2 "Direct link to rotation")

`any`

#### Returns[​](#returns-17 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-25 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setRotation`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setrotation)

***

### setScale()[​](#setscale "Direct link to setScale()")

> **setScale**(`scale`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:112](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L112)

Sets the local scale factors. Call updateMatrix() to apply them.

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### scale[​](#scale-2 "Direct link to scale")

`any`

#### Returns[​](#returns-18 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-26 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setScale`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setscale)

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-19 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-27 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#takeownershipof)

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:93](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L93)

Returns the human-readable debug label.

#### Returns[​](#returns-20 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-28 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`toString`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#tostring)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-21 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-29 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#transferownershipto)

***

### update()[​](#update-1 "Direct link to update()")

> **update**(`__namedParameters?`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:170](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L170)

Performs the update operation.

#### Parameters[​](#parameters-14 "Direct link to Parameters")

##### \_\_namedParameters?[​](#__namedparameters "Direct link to __namedParameters?")

###### position?[​](#position-3 "Direct link to position?")

`any`

Local translation as a three-component vector.

###### rotation?[​](#rotation-3 "Direct link to rotation?")

`any`

Local rotation relative to the parent node.

###### scale?[​](#scale-3 "Direct link to scale?")

`any`

Local scale relative to the parent node.

#### Returns[​](#returns-22 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-30 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`update`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#update)

***

### updateMatrix()[​](#updatematrix "Direct link to updateMatrix()")

> **updateMatrix**(): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:155](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L155)

Updates the local matrix used during scene traversal.

#### Returns[​](#returns-23 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-31 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`updateMatrix`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#updatematrix)
