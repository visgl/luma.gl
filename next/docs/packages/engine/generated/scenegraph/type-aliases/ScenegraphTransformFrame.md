# Type Alias: ScenegraphTransformFrame

> **ScenegraphTransformFrame** = `object`

Defined in: [modules/engine/src/scenegraph/transform-source.ts:20](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/transform-source.ts#L20)

An accepted GPU publication. Buffers are borrowed, never owned by a renderer.

## Properties[​](#properties "Direct link to Properties")

### bindings[​](#bindings "Direct link to bindings")

> **bindings**: `ReadonlyMap`<[`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md), [`ScenegraphTransformBinding`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphTransformBinding.md)>

Defined in: [modules/engine/src/scenegraph/transform-source.ts:28](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/transform-source.ts#L28)

Bindings.

***

### matrices[​](#matrices "Direct link to matrices")

> **matrices**: `Buffer`

Defined in: [modules/engine/src/scenegraph/transform-source.ts:22](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/transform-source.ts#L22)

Column-major float32 mat4 array, with STORAGE usage.

***

### matrixCount[​](#matrixcount "Direct link to matrixCount")

> **matrixCount**: `number`

Defined in: [modules/engine/src/scenegraph/transform-source.ts:24](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/transform-source.ts#L24)

Number of matrix entries.

***

### revision[​](#revision "Direct link to revision")

> **revision**: `number`

Defined in: [modules/engine/src/scenegraph/transform-source.ts:26](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/transform-source.ts#L26)

Changes when the producer replaces its buffers or index mapping.
