# Class: ScenegraphNode

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:40](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L40)

Base node for transforms, visibility, and spatial bounds in a scenegraph.

## Extended by[​](#extended-by "Direct link to Extended by")

* [`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)
* [`GeometryNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GeometryNode.md)
* [`ModelNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ModelNode.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new ScenegraphNode**(`props?`): `ScenegraphNode`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:67](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L67)

Creates a scenegraph node with the supplied inputs.

#### Parameters[​](#parameters "Direct link to Parameters")

##### props?[​](#props "Direct link to props?")

`ScenegraphNodeProps` = `{}`

#### Returns[​](#returns "Direct link to Returns")

`ScenegraphNode`

## Properties[​](#properties "Direct link to Properties")

### display[​](#display "Direct link to display")

> **display**: `boolean` = `true`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:47](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L47)

Whether this node participates in drawing.

***

### hoverable[​](#hoverable "Direct link to hoverable")

> **hoverable**: `boolean` = `true`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:51](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L51)

Local hover eligibility, independent of visibility.

***

### id[​](#id "Direct link to id")

> `readonly` **id**: `string`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:42](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L42)

Stable identifier used to address this node.

***

### matrix[​](#matrix "Direct link to matrix")

> **matrix**: `Matrix4`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:44](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L44)

Matrix representing the transform.

***

### metadata[​](#metadata "Direct link to metadata")

> **metadata**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:59](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L59)

Structured metadata associated with this scene node.

***

### position[​](#position "Direct link to position")

> **position**: `Vector3`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L53)

Current local translation relative to the parent.

***

### props[​](#props-1 "Direct link to props")

> **props**: `ScenegraphNodeProps` = `{}`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:64](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L64)

Properties supplied when configuring this node.

***

### rotation[​](#rotation "Direct link to rotation")

> **rotation**: `Vector3`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:55](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L55)

Local rotation relative to the parent node.

***

### scale[​](#scale "Direct link to scale")

> **scale**: `Vector3`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:57](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L57)

Local scale relative to the parent node.

***

### selectable[​](#selectable "Direct link to selectable")

> **selectable**: `boolean` = `true`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:49](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L49)

Local selection eligibility, independent of visibility.

***

### userData[​](#userdata "Direct link to userData")

> **userData**: `Record`<`string`, `unknown`> = `{}`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:61](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L61)

Application-defined data attached to this node.

## Methods[​](#methods "Direct link to Methods")

### \_setScenegraphNodeProps()[​](#_setscenegraphnodeprops "Direct link to _setScenegraphNodeProps()")

> **\_setScenegraphNodeProps**(`props`): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:263](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L263)

Performs the set scenegraph node props operation.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### props[​](#props-2 "Direct link to props")

`ScenegraphNodeProps`

#### Returns[​](#returns-1 "Direct link to Returns")

`void`

***

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:81](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L81)

Destroys the node when leaving a using scope.

#### Returns[​](#returns-2 "Direct link to Returns")

`void`

***

### ~~delete()~~[​](#delete "Direct link to delete")

> **delete**(): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:89](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L89)

#### Returns[​](#returns-3 "Direct link to Returns")

`void`

#### Deprecated[​](#deprecated "Direct link to Deprecated")

use .destroy()

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:86](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L86)

Allows subclasses to release resources they manage.

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

***

### getBounds()[​](#getbounds "Direct link to getBounds()")

> **getBounds**(): \[`number`\[], `number`\[]] | `null`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:76](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L76)

Returns the available bounds for this object.

#### Returns[​](#returns-5 "Direct link to Returns")

\[`number`\[], `number`\[]] | `null`

***

### getCoordinateUniforms()[​](#getcoordinateuniforms "Direct link to getCoordinateUniforms()")

> **getCoordinateUniforms**(`viewMatrix`, `modelMatrix?`): `object`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:204](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L204)

Returns coordinate uniforms.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### viewMatrix[​](#viewmatrix "Direct link to viewMatrix")

`any`

##### modelMatrix?[​](#modelmatrix "Direct link to modelMatrix?")

`any`

#### Returns[​](#returns-6 "Direct link to Returns")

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

***

### setMatrix()[​](#setmatrix "Direct link to setMatrix()")

> **setMatrix**(`matrix`, `copyMatrix?`): `void`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:125](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L125)

Updates the local matrix used during scene traversal.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### matrix[​](#matrix-1 "Direct link to matrix")

`any`

##### copyMatrix?[​](#copymatrix "Direct link to copyMatrix?")

`boolean` = `true`

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

***

### setMatrixComponents()[​](#setmatrixcomponents "Direct link to setMatrixComponents()")

> **setMatrixComponents**(`components`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:134](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L134)

Sets the supplied transform components and optionally recomposes the matrix.

#### Parameters[​](#parameters-4 "Direct link to Parameters")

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

#### Returns[​](#returns-8 "Direct link to Returns")

`this`

***

### setPosition()[​](#setposition "Direct link to setPosition()")

> **setPosition**(`position`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:104](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L104)

Sets the local translation. Call updateMatrix() to apply it.

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### position[​](#position-2 "Direct link to position")

`any`

#### Returns[​](#returns-9 "Direct link to Returns")

`this`

***

### setProps()[​](#setprops "Direct link to setProps()")

> **setProps**(`props`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:93](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L93)

Updates props.

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### props[​](#props-3 "Direct link to props")

`ScenegraphNodeProps`

#### Returns[​](#returns-10 "Direct link to Returns")

`this`

***

### setRotation()[​](#setrotation "Direct link to setRotation()")

> **setRotation**(`rotation`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:111](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L111)

Sets the local Euler angles or quaternion. Call updateMatrix() to apply it.

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### rotation[​](#rotation-2 "Direct link to rotation")

`any`

#### Returns[​](#returns-11 "Direct link to Returns")

`this`

***

### setScale()[​](#setscale "Direct link to setScale()")

> **setScale**(`scale`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:118](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L118)

Sets the local scale factors. Call updateMatrix() to apply them.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### scale[​](#scale-2 "Direct link to scale")

`any`

#### Returns[​](#returns-12 "Direct link to Returns")

`this`

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:99](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L99)

Returns the human-readable debug label.

#### Returns[​](#returns-13 "Direct link to Returns")

`string`

***

### update()[​](#update-1 "Direct link to update()")

> **update**(`__namedParameters?`): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:176](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L176)

Performs the update operation.

#### Parameters[​](#parameters-9 "Direct link to Parameters")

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

#### Returns[​](#returns-14 "Direct link to Returns")

`this`

***

### updateMatrix()[​](#updatematrix "Direct link to updateMatrix()")

> **updateMatrix**(): `this`

Defined in: [modules/engine/src/scenegraph/scenegraph-node.ts:161](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph-node.ts#L161)

Updates the local matrix used during scene traversal.

#### Returns[​](#returns-15 "Direct link to Returns")

`this`
