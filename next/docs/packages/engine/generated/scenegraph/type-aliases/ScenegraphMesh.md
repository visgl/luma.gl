# Type Alias: ScenegraphMesh

> **ScenegraphMesh** = `object`

Defined in: [modules/engine/src/scenegraph/scenegraph.ts:48](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph.ts#L48)

Renderable mesh data resolved for a runtime node.

## Properties[​](#properties "Direct link to Properties")

### group[​](#group "Direct link to group")

> **group**: [`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

Defined in: [modules/engine/src/scenegraph/scenegraph.ts:50](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph.ts#L50)

Runtime group containing the drawable primitives.

***

### primitiveIndexCounts?[​](#primitiveindexcounts "Direct link to primitiveIndexCounts?")

> `optional` **primitiveIndexCounts?**: readonly (`number` | `undefined`)\[]

Defined in: [modules/engine/src/scenegraph/scenegraph.ts:52](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scenegraph.ts#L52)

Imported index counts by primitive, when supplied by the source.
