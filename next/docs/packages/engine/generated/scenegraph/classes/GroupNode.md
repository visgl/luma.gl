# Class: GroupNode

Defined in: [modules/engine/src/scenegraph/group-node.ts:46](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L46)

Transform node that groups, traverses, and disposes its child nodes.

## Extends[​](#extends "Direct link to Extends")

* [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new GroupNode**(`children`): `GroupNode`

Defined in: [modules/engine/src/scenegraph/group-node.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L53)

Creates a group node with the supplied inputs.

#### Parameters[​](#parameters "Direct link to Parameters")

##### children[​](#children "Direct link to children")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)\[]

#### Returns[​](#returns "Direct link to Returns")

`GroupNode`

#### Overrides[​](#overrides "Direct link to Overrides")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`constructor`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#constructor)

### Constructor[​](#constructor-1 "Direct link to Constructor")

> **new GroupNode**(`props?`): `GroupNode`

Defined in: [modules/engine/src/scenegraph/group-node.ts:55](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L55)

Creates a group node with the supplied inputs.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### props?[​](#props "Direct link to props?")

[`GroupNodeProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/GroupNodeProps.md)

#### Returns[​](#returns-1 "Direct link to Returns")

`GroupNode`

#### Overrides[​](#overrides-1 "Direct link to Overrides")

`ScenegraphNode.constructor`

## Properties[​](#properties "Direct link to Properties")

### children[​](#children-1 "Direct link to children")

> **children**: [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)\[]

Defined in: [modules/engine/src/scenegraph/group-node.ts:48](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L48)

Child nodes in traversal order.

***

### display[​](#display "Direct link to display")

> **display**: `boolean` = `true`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:47](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L47)

Whether this node participates in drawing.

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`display`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#display)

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

### transformSource[​](#transformsource "Direct link to transformSource")

> **transformSource**: [`ScenegraphTransformSource`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/interfaces/ScenegraphTransformSource.md) | `null`

Defined in: [modules/engine/src/scenegraph/group-node.ts:50](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L50)

Optional evaluated GPU poses; authored matrices remain unchanged.

***

### userData[​](#userdata "Direct link to userData")

> **userData**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:61](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L61)

Application-defined data attached to this node.

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`userData`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#userdata)

## Methods[​](#methods "Direct link to Methods")

### \_setScenegraphNodeProps()[​](#_setscenegraphnodeprops "Direct link to _setScenegraphNodeProps()")

> **\_setScenegraphNodeProps**(`props`): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:263](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L263)

Performs the set scenegraph node props operation.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### props[​](#props-2 "Direct link to props")

`ScenegraphNodeProps`

#### Returns[​](#returns-2 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`_setScenegraphNodeProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#_setscenegraphnodeprops)

***

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:81](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L81)

Destroys the node when leaving a using scope.

#### Returns[​](#returns-3 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`[dispose]`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#dispose)

***

### add()[​](#add "Direct link to add()")

> **add**(...`children`): `this`

Defined in: [modules/engine/src/scenegraph/group-node.ts:95](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L95)

Adds nodes to the end of the group traversal order.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### children[​](#children-2 "Direct link to children")

...([`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md) | [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)\[])\[]

#### Returns[​](#returns-4 "Direct link to Returns")

`this`

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:89](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L89)

#### Returns[​](#returns-5 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

use .destroy()

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`delete`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#delete)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/engine/src/scenegraph/group-node.ts:86](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L86)

Releases the resources managed by this object.

#### Returns[​](#returns-6 "Direct link to Returns")

`void`

#### Overrides[​](#overrides-2 "Direct link to Overrides")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`destroy`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#destroy)

***

### findNode()[​](#findnode "Direct link to findNode()")

> **findNode**(`path`): [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md) | `undefined`

Defined in: [modules/engine/src/scenegraph/group-node.ts:123](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L123)

Resolve one exact ID or path. Missing nodes return undefined; ambiguous paths throw.

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### path[​](#path "Direct link to path")

`string`

#### Returns[​](#returns-7 "Direct link to Returns")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md) | `undefined`

***

### findNodes()[​](#findnodes "Direct link to findNodes()")

> **findNodes**(`path`): [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)\[]

Defined in: [modules/engine/src/scenegraph/group-node.ts:132](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L132)

Find structural matches in preorder, including hidden nodes and the search root.

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### path[​](#path-1 "Direct link to path")

`string`

#### Returns[​](#returns-8 "Direct link to Returns")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)\[]

***

### getBounds()[​](#getbounds "Direct link to getBounds()")

> **getBounds**(): [`ScenegraphBounds`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphBounds.md) | `null`

Defined in: [modules/engine/src/scenegraph/group-node.ts:71](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L71)

Returns the available bounds for this object.

#### Returns[​](#returns-9 "Direct link to Returns")

[`ScenegraphBounds`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphBounds.md) | `null`

#### Overrides[​](#overrides-3 "Direct link to Overrides")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`getBounds`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#getbounds)

***

### getCoordinateUniforms()[​](#getcoordinateuniforms "Direct link to getCoordinateUniforms()")

> **getCoordinateUniforms**(`viewMatrix`, `modelMatrix?`): `object`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:204](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L204)

Returns coordinate uniforms.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### viewMatrix[​](#viewmatrix "Direct link to viewMatrix")

`any`

##### modelMatrix?[​](#modelmatrix "Direct link to modelMatrix?")

`any`

#### Returns[​](#returns-10 "Direct link to Returns")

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

#### Inherited from[​](#inherited-from-14 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`getCoordinateUniforms`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#getcoordinateuniforms)

***

### preorderTraversal()[​](#preordertraversal "Direct link to preorderTraversal()")

> **preorderTraversal**(`visitor`, `__namedParameters?`): `void`

Defined in: [modules/engine/src/scenegraph/group-node.ts:248](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L248)

Visits each parent before its children with the accumulated world matrix.

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### visitor[​](#visitor "Direct link to visitor")

(`node`, `context`) => `void`

##### \_\_namedParameters?[​](#__namedparameters "Direct link to __namedParameters?")

###### worldMatrix?[​](#worldmatrix-1 "Direct link to worldMatrix?")

`Matrix4` = `...`

#### Returns[​](#returns-11 "Direct link to Returns")

`void`

***

### remove()[​](#remove "Direct link to remove()")

> **remove**(`child`): `this`

Defined in: [modules/engine/src/scenegraph/group-node.ts:107](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L107)

Removes the supplied child from this group.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)

#### Returns[​](#returns-12 "Direct link to Returns")

`this`

***

### removeAll()[​](#removeall "Direct link to removeAll()")

> **removeAll**(): `this`

Defined in: [modules/engine/src/scenegraph/group-node.ts:117](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L117)

Removes the child references from this group.

#### Returns[​](#returns-13 "Direct link to Returns")

`this`

***

### setMatrix()[​](#setmatrix "Direct link to setMatrix()")

> **setMatrix**(`matrix`, `copyMatrix?`): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:125](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L125)

Updates the local matrix used during scene traversal.

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### matrix[​](#matrix-1 "Direct link to matrix")

`any`

##### copyMatrix?[​](#copymatrix "Direct link to copyMatrix?")

`boolean` = `true`

#### Returns[​](#returns-14 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-15 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setMatrix`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setmatrix)

***

### setMatrixComponents()[​](#setmatrixcomponents "Direct link to setMatrixComponents()")

> **setMatrixComponents**(`components`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:134](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L134)

Sets the supplied transform components and optionally recomposes the matrix.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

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

#### Returns[​](#returns-15 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-16 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setMatrixComponents`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setmatrixcomponents)

***

### setPosition()[​](#setposition "Direct link to setPosition()")

> **setPosition**(`position`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:104](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L104)

Sets the local translation. Call updateMatrix() to apply it.

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### position[​](#position-2 "Direct link to position")

`any`

#### Returns[​](#returns-16 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-17 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setPosition`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setposition)

***

### setProps()[​](#setprops "Direct link to setProps()")

> **setProps**(`props`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:93](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L93)

Updates props.

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### props[​](#props-3 "Direct link to props")

`ScenegraphNodeProps`

#### Returns[​](#returns-17 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-18 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setprops)

***

### setRotation()[​](#setrotation "Direct link to setRotation()")

> **setRotation**(`rotation`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:111](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L111)

Sets the local Euler angles or quaternion. Call updateMatrix() to apply it.

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### rotation[​](#rotation-2 "Direct link to rotation")

`any`

#### Returns[​](#returns-18 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-19 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setRotation`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setrotation)

***

### setScale()[​](#setscale "Direct link to setScale()")

> **setScale**(`scale`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:118](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L118)

Sets the local scale factors. Call updateMatrix() to apply them.

#### Parameters[​](#parameters-14 "Direct link to Parameters")

##### scale[​](#scale-2 "Direct link to scale")

`any`

#### Returns[​](#returns-19 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-20 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`setScale`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#setscale)

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:99](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L99)

Returns the human-readable debug label.

#### Returns[​](#returns-20 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-21 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`toString`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#tostring)

***

### traverse()[​](#traverse "Direct link to traverse()")

> **traverse**(`visitor`, `__namedParameters?`): `void`

Defined in: [modules/engine/src/scenegraph/group-node.ts:176](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L176)

Visits the node hierarchy with the accumulated world matrix.

#### Parameters[​](#parameters-15 "Direct link to Parameters")

##### visitor[​](#visitor-1 "Direct link to visitor")

(`node`, `context`) => `void`

##### \_\_namedParameters?[​](#__namedparameters-1 "Direct link to __namedParameters?")

###### worldMatrix?[​](#worldmatrix-2 "Direct link to worldMatrix?")

`Matrix4` = `...`

#### Returns[​](#returns-21 "Direct link to Returns")

`void`

***

### traverseDepthSorted()[​](#traversedepthsorted "Direct link to traverseDepthSorted()")

> **traverseDepthSorted**(`visitor`, `__namedParameters`): `void`

Defined in: [modules/engine/src/scenegraph/group-node.ts:205](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L205)

Visits leaf nodes ordered by the camera-space centers of their aggregate bounds.

#### Parameters[​](#parameters-16 "Direct link to Parameters")

##### visitor[​](#visitor-2 "Direct link to visitor")

(`node`, `context`) => `void`

##### \_\_namedParameters[​](#__namedparameters-2 "Direct link to __namedParameters")

[`DepthSortedTraversalOptions`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/DepthSortedTraversalOptions.md)

#### Returns[​](#returns-22 "Direct link to Returns")

`void`

***

### update()[​](#update-1 "Direct link to update()")

> **update**(`__namedParameters?`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:176](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L176)

Performs the update operation.

#### Parameters[​](#parameters-17 "Direct link to Parameters")

##### \_\_namedParameters?[​](#__namedparameters-3 "Direct link to __namedParameters?")

###### position?[​](#position-3 "Direct link to position?")

`any`

Local translation as a three-component vector.

###### rotation?[​](#rotation-3 "Direct link to rotation?")

`any`

Local rotation relative to the parent node.

###### scale?[​](#scale-3 "Direct link to scale?")

`any`

Local scale relative to the parent node.

#### Returns[​](#returns-23 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-22 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`update`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#update)

***

### updateMatrix()[​](#updatematrix "Direct link to updateMatrix()")

> **updateMatrix**(): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:161](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L161)

Updates the local matrix used during scene traversal.

#### Returns[​](#returns-24 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-23 "Direct link to Inherited from")

[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md).[`updateMatrix`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md#updatematrix)
