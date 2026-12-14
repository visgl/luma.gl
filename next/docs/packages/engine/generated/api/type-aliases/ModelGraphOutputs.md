# Type Alias: ModelGraphOutputs

> **ModelGraphOutputs** = `object`

Defined in: [modules/engine/src/api/model/model-graph-outputs.ts:22](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model-graph-outputs.ts#L22)

Borrowed graph resources keyed by shader name. Use a getter for replaceable outputs.

## Properties[​](#properties "Direct link to Properties")

### attributes?[​](#attributes "Direct link to attributes?")

> `optional` **attributes?**: `Readonly`<`Record`<`string`, `OutputSource`<`GPUVector`>>>

Defined in: [modules/engine/src/api/model/model-graph-outputs.ts:24](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model-graph-outputs.ts#L24)

Vertex or instance vectors with aligned chunk boundaries.

***

### bindings?[​](#bindings "Direct link to bindings?")

> `optional` **bindings?**: `Readonly`<`Record`<`string`, `OutputSource`<`GraphBinding`>>>

Defined in: [modules/engine/src/api/model/model-graph-outputs.ts:26](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model-graph-outputs.ts#L26)

One dense buffer range per uniform/storage binding, or a texture or view.
