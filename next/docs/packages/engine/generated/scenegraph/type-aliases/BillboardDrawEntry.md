# Type Alias: BillboardDrawEntry

> **BillboardDrawEntry** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:34](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L34)

Data describing billboard draw entry.

## Properties[​](#properties "Direct link to Properties")

### modelMatrix[​](#modelmatrix "Direct link to modelMatrix")

> **modelMatrix**: `Matrix4`

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:38](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L38)

Complete leaf transform, including its own matrix.

***

### node[​](#node "Direct link to node")

> **node**: [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:36](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L36)

Node.

***

### overlay[​](#overlay "Direct link to overlay")

> **overlay**: `boolean`

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:40](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L40)

Draw after ordinary geometry, with depth testing/writing disabled.
