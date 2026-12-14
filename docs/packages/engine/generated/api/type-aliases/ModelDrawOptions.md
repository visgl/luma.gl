# Type Alias: ModelDrawOptions

> **ModelDrawOptions** = `object`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:117](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L117)

Per-draw overrides shared by Model and GPUVectorModel.

## Properties[​](#properties "Direct link to Properties")

### pipelineParameters?[​](#pipelineparameters "Direct link to pipelineParameters?")

> `optional` **pipelineParameters?**: `RenderPipelineParameters`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:119](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L119)

Fixed pipeline state scoped to this draw and its internal batches.

***

### renderPassParameters?[​](#renderpassparameters "Direct link to renderPassParameters?")

> `optional` **renderPassParameters?**: `RenderPassParameters`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:121](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L121)

Dynamic render-pass state scoped to this draw and its internal batches.
