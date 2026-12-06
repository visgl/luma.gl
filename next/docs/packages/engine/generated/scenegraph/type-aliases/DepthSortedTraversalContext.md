# Type Alias: DepthSortedTraversalContext

> **DepthSortedTraversalContext** = `object`

Defined in: [modules/engine/src/scenegraph/group-node.ts:36](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L36)

Model transform, local aggregate bounds, and positive camera depth for one visited node.

## Properties[​](#properties "Direct link to Properties")

### bounds[​](#bounds "Direct link to bounds")

> **bounds**: \[`number`\[], `number`\[]] | `null`

Defined in: [modules/engine/src/scenegraph/group-node.ts:40](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L40)

Bounds.

***

### depth[​](#depth "Direct link to depth")

> **depth**: `number`

Defined in: [modules/engine/src/scenegraph/group-node.ts:42](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L42)

Depth.

***

### worldMatrix[​](#worldmatrix "Direct link to worldMatrix")

> **worldMatrix**: `Matrix4`

Defined in: [modules/engine/src/scenegraph/group-node.ts:38](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/group-node.ts#L38)

Transform from local node coordinates into world space.
