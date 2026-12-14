# Function: addSceneCapturePass()

> **addSceneCapturePass**<`Frame`, `Target`>(`graph`, `definition`, `options`): `void`

Defined in: [modules/engine/src/api/passes/scene-capture-pass.ts:64](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/passes/scene-capture-pass.ts#L64)

Records a borrowed scene in a graph-managed pass. Declare reads hidden inside scene draws (including indirect buffers) so producers run before capture.

## Type Parameters[​](#type-parameters "Direct link to Type Parameters")

### Frame[​](#frame "Direct link to Frame")

`Frame`

### Target[​](#target "Direct link to Target")

`Target` *extends* `string`

## Parameters[​](#parameters "Direct link to Parameters")

### graph[​](#graph "Direct link to graph")

`GPUCommandGraph`<`Frame`>

### definition[​](#definition "Direct link to definition")

[`SceneCapturePassDefinition`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/SceneCapturePassDefinition.md)<`Frame`, `Target`>

### options[​](#options "Direct link to options")

#### id?[​](#id "Direct link to id?")

`string`

#### resources?[​](#resources "Direct link to resources?")

`GPUGraphResourceUse`\[]

#### targets[​](#targets "Direct link to targets")

`Record`<`Target`, `GPUGraphRenderPassAttachments`>

## Returns[​](#returns "Direct link to Returns")

`void`
