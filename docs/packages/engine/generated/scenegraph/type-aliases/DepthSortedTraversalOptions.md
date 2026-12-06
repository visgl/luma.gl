# Type Alias: DepthSortedTraversalOptions

> **DepthSortedTraversalOptions** = `object`

Defined in: [modules/engine/src/scenegraph/group-node.ts:26](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L26)

Camera-relative ordering options for a flattened scenegraph traversal.

## Properties[​](#properties "Direct link to Properties")

### order?[​](#order "Direct link to order?")

> `optional` **order?**: `"back-to-front"` | `"front-to-back"`

Defined in: [modules/engine/src/scenegraph/group-node.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L32)

Order when supplied.

***

### viewMatrix[​](#viewmatrix "Direct link to viewMatrix")

> **viewMatrix**: `NumericArray`

Defined in: [modules/engine/src/scenegraph/group-node.ts:28](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L28)

Transform from world space into camera space.

***

### worldMatrix?[​](#worldmatrix "Direct link to worldMatrix?")

> `optional` **worldMatrix?**: `NumericArray`

Defined in: [modules/engine/src/scenegraph/group-node.ts:30](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L30)

Transform from local node coordinates into world space.
