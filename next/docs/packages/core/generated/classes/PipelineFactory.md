# Class: PipelineFactory

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L32)

Efficiently creates / caches pipelines

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new PipelineFactory**(`device`): `PipelineFactory`

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:92](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L92)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

[`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

#### Returns[​](#returns "Direct link to Returns")

`PipelineFactory`

## Properties[​](#properties "Direct link to Properties")

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: [`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:72](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L72)

***

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<[`PipelineFactoryProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/PipelineFactoryProps.md)>

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:33](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L33)

## Accessors[​](#accessors "Direct link to Accessors")

### \[toStringTag][​](#tostringtag "Direct link to \[toStringTag]")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **\[toStringTag]**(): `string`

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:84](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L84)

##### Returns[​](#returns-1 "Direct link to Returns")

`string`

## Methods[​](#methods "Direct link to Methods")

### createComputePipeline()[​](#createcomputepipeline "Direct link to createComputePipeline()")

> **createComputePipeline**(`props`): [`ComputePipeline`](https://luma.gl/next/docs/packages/core/generated/classes/ComputePipeline.md)

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:158](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L158)

Return a ComputePipeline matching supplied props. Reuses an equivalent pipeline if already created.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### props[​](#props "Direct link to props")

[`ComputePipelineProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ComputePipelineProps.md)

#### Returns[​](#returns-2 "Direct link to Returns")

[`ComputePipeline`](https://luma.gl/next/docs/packages/core/generated/classes/ComputePipeline.md)

***

### createComputePipelineAsync()[​](#createcomputepipelineasync "Direct link to createComputePipelineAsync()")

> **createComputePipelineAsync**(`props`): `Promise`<[`ComputePipeline`](https://luma.gl/next/docs/packages/core/generated/classes/ComputePipeline.md)>

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:197](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L197)

Asynchronously returns a compute pipeline matching the supplied props.

Concurrent requests for an equivalent pipeline share one pending backend compilation.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### props[​](#props-1 "Direct link to props")

[`ComputePipelineProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/ComputePipelineProps.md)

#### Returns[​](#returns-3 "Direct link to Returns")

`Promise`<[`ComputePipeline`](https://luma.gl/next/docs/packages/core/generated/classes/ComputePipeline.md)>

***

### createRenderPipeline()[​](#createrenderpipeline "Direct link to createRenderPipeline()")

> **createRenderPipeline**(`props`): [`RenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPipeline.md)

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:109](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L109)

Return a RenderPipeline matching supplied props. Reuses an equivalent pipeline if already created.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### props[​](#props-2 "Direct link to props")

[`RenderPipelineProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/RenderPipelineProps.md)

#### Returns[​](#returns-4 "Direct link to Returns")

[`RenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPipeline.md)

***

### createRenderPipelineAsync()[​](#createrenderpipelineasync "Direct link to createRenderPipelineAsync()")

> **createRenderPipelineAsync**(`props`): `Promise`<[`RenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPipeline.md)>

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:143](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L143)

Asynchronously returns a render pipeline matching the supplied props.

Concurrent requests for an equivalent pipeline share one pending backend compilation.

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### props[​](#props-3 "Direct link to props")

[`RenderPipelineProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/RenderPipelineProps.md)

#### Returns[​](#returns-5 "Direct link to Returns")

`Promise`<[`RenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPipeline.md)>

***

### createSharedRenderPipeline()[​](#createsharedrenderpipeline "Direct link to createSharedRenderPipeline()")

> **createSharedRenderPipeline**(`props`): [`SharedRenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/SharedRenderPipeline.md)

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:239](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L239)

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### props[​](#props-4 "Direct link to props")

[`RenderPipelineProps`](https://luma.gl/next/docs/packages/core/generated/type-aliases/RenderPipelineProps.md)

#### Returns[​](#returns-6 "Direct link to Returns")

[`SharedRenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/SharedRenderPipeline.md)

***

### release()[​](#release "Direct link to release()")

> **release**(`pipeline`): `void`

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:216](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L216)

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### pipeline[​](#pipeline "Direct link to pipeline")

[`RenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPipeline.md) | [`ComputePipeline`](https://luma.gl/next/docs/packages/core/generated/classes/ComputePipeline.md)

#### Returns[​](#returns-7 "Direct link to Returns")

`void`

***

### releaseSharedRenderPipeline()[​](#releasesharedrenderpipeline "Direct link to releaseSharedRenderPipeline()")

> **releaseSharedRenderPipeline**(`pipeline`): `void`

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:251](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L251)

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### pipeline[​](#pipeline-1 "Direct link to pipeline")

[`RenderPipeline`](https://luma.gl/next/docs/packages/core/generated/classes/RenderPipeline.md)

#### Returns[​](#returns-8 "Direct link to Returns")

`void`

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:88](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L88)

#### Returns[​](#returns-9 "Direct link to Returns")

`string`

***

### getDefaultPipelineFactory()[​](#getdefaultpipelinefactory "Direct link to getDefaultPipelineFactory()")

> `static` **getDefaultPipelineFactory**(`device`): `PipelineFactory`

Defined in: [modules/core/src/api/factories/pipeline-factory.ts:36](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/factories/pipeline-factory.ts#L36)

Get the singleton default pipeline factory for the specified device

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### device[​](#device-2 "Direct link to device")

[`Device`](https://luma.gl/next/docs/packages/core/generated/classes/Device.md)

#### Returns[​](#returns-10 "Direct link to Returns")

`PipelineFactory`
