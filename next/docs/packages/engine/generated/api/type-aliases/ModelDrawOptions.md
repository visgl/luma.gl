# Type Alias: ModelDrawOptions

> **ModelDrawOptions** = `object`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:116](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L116)

Per-draw overrides shared by Model and GPUVectorModel.

## Properties[​](#properties "Direct link to Properties")

### pipelineParameters?[​](#pipelineparameters "Direct link to pipelineParameters?")

> `optional` **pipelineParameters?**: `RenderPipelineParameters`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:118](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L118)

Fixed pipeline state scoped to this draw and its internal batches.

***

### renderPassParameters?[​](#renderpassparameters "Direct link to renderPassParameters?")

> `optional` **renderPassParameters?**: `RenderPassParameters`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:120](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L120)

Dynamic render-pass state scoped to this draw and its internal batches.
