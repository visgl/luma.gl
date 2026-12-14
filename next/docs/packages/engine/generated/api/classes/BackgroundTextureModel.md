# Class: BackgroundTextureModel

Defined in: [modules/engine/src/api/models/billboard-texture-model.ts:88](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/models/billboard-texture-model.ts#L88)

Model that renders a bitmap into the "background", i.e covering the screen

## Extends[​](#extends "Direct link to Extends")

* [`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new BackgroundTextureModel**(`device`, `props`): `BackgroundTextureModel`

Defined in: [modules/engine/src/api/models/billboard-texture-model.ts:92](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/models/billboard-texture-model.ts#L92)

#### Parameters[​](#parameters "Direct link to Parameters")

##### device[​](#device "Direct link to device")

`Device`

##### props[​](#props "Direct link to props")

[`BackgroundTextureModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/BackgroundTextureModelProps.md)

#### Returns[​](#returns "Direct link to Returns")

`BackgroundTextureModel`

#### Overrides[​](#overrides "Direct link to Overrides")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`constructor`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#constructor)

## Properties[​](#properties "Direct link to Properties")

### \_attributeInfos[​](#_attributeinfos "Direct link to _attributeInfos")

> **\_attributeInfos**: `Record`<`string`, `AttributeInfo`> = `{}`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:365](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L365)

#### Inherited from[​](#inherited-from "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_attributeInfos`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_attributeinfos)

***

### \_gpuGeometry[​](#_gpugeometry "Direct link to _gpuGeometry")

> **\_gpuGeometry**: [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md) | `null`

Defined in: [modules/engine/src/api/model/model.ts:75](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L75)

#### Inherited from[​](#inherited-from-1 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_gpuGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_gpugeometry)

***

### \_lastDrawTimestamp[​](#_lastdrawtimestamp "Direct link to _lastDrawTimestamp")

> **\_lastDrawTimestamp**: `number` = `-1`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:395](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L395)

"Time" of last draw. Monotonically increasing timestamp

#### Inherited from[​](#inherited-from-2 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_lastDrawTimestamp`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_lastdrawtimestamp)

***

### \_lastLogTime[​](#_lastlogtime "Direct link to _lastLogTime")

> **\_lastLogTime**: `number` = `0`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1936](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1936)

Throttle draw call logging

#### Inherited from[​](#inherited-from-3 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_lastLogTime`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_lastlogtime)

***

### \_logOpen[​](#_logopen "Direct link to _logOpen")

> **\_logOpen**: `boolean` = `false`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1937](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1937)

#### Inherited from[​](#inherited-from-4 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_logOpen`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_logopen)

***

### \_pipelineNeedsUpdate[​](#_pipelineneedsupdate "Direct link to _pipelineNeedsUpdate")

> **\_pipelineNeedsUpdate**: `string` | `false` = `'newly created'`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:387](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L387)

#### Inherited from[​](#inherited-from-5 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_pipelineNeedsUpdate`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_pipelineneedsupdate)

***

### \_uniformStore[​](#_uniformstore "Direct link to _uniformStore")

> **\_uniformStore**: `UniformStore`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:363](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L363)

#### Inherited from[​](#inherited-from-6 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_uniformStore`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_uniformstore)

***

### backgroundTexture[​](#backgroundtexture "Direct link to backgroundTexture")

> **backgroundTexture**: `Texture`

Defined in: [modules/engine/src/api/models/billboard-texture-model.ts:89](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/models/billboard-texture-model.ts#L89)

***

### bindings[​](#bindings "Direct link to bindings")

> **bindings**: `Record`<`string`, `ModelBinding`> = `{}`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:344](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L344)

Bindings (textures, samplers, uniform buffers)

#### Inherited from[​](#inherited-from-7 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`bindings`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#bindings)

***

### bufferAttributes[​](#bufferattributes "Direct link to bufferAttributes")

> **bufferAttributes**: `Record`<`string`, `Buffer`> = `{}`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:340](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L340)

Buffer-valued attributes

#### Inherited from[​](#inherited-from-8 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`bufferAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#bufferattributes)

***

### bufferLayout[​](#bufferlayout "Direct link to bufferLayout")

> **bufferLayout**: `BufferLayout`\[]

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:320](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L320)

Buffer layout

#### Inherited from[​](#inherited-from-9 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`bufferLayout`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#bufferlayout)

***

### constantAttributes[​](#constantattributes "Direct link to constantAttributes")

> **constantAttributes**: `Record`<`string`, `TypedArray`> = `{}`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:342](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L342)

Constant-valued attributes

#### Inherited from[​](#inherited-from-10 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`constantAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#constantattributes)

***

### device[​](#device-1 "Direct link to device")

> `readonly` **device**: `Device`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:290](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L290)

Device that created this model

#### Inherited from[​](#inherited-from-11 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`device`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#device)

***

### firstIndex[​](#firstindex "Direct link to firstIndex")

> **firstIndex**: `number`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:335](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L335)

First index element for WebGPU indexed draws.

#### Inherited from[​](#inherited-from-12 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`firstIndex`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#firstindex)

***

### firstVertex[​](#firstvertex "Direct link to firstVertex")

> **firstVertex**: `number`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:333](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L333)

First vertex byte offset for WebGL indexed draws or first vertex for non-indexed draws.

#### Inherited from[​](#inherited-from-13 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`firstVertex`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#firstvertex)

***

### flipY[​](#flipy "Direct link to flipY")

> **flipY**: `boolean` = `false`

Defined in: [modules/engine/src/api/models/billboard-texture-model.ts:90](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/models/billboard-texture-model.ts#L90)

***

### fs[​](#fs "Direct link to fs")

> `readonly` **fs**: `string`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:301](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L301)

GLSL fragment shader source

#### Inherited from[​](#inherited-from-14 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`fs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#fs)

***

### id[​](#id "Direct link to id")

> `readonly` **id**: `string`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:292](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L292)

Application provided identifier

#### Inherited from[​](#inherited-from-15 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`id`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#id)

***

### indexBuffer[​](#indexbuffer "Direct link to indexBuffer")

> **indexBuffer**: `Buffer` | `null` = `null`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:338](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L338)

Index buffer

#### Inherited from[​](#inherited-from-16 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`indexBuffer`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#indexbuffer)

***

### indexCount[​](#indexcount "Direct link to indexCount")

> **indexCount**: `number` | `undefined`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:331](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L331)

Indexed draw count override. Undefined uses vertexCount, then the full bound index buffer.

#### Inherited from[​](#inherited-from-17 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`indexCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#indexcount)

***

### instanceCount[​](#instancecount "Direct link to instanceCount")

> **instanceCount**: `number` = `0`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:327](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L327)

instance count. `undefined` means not instanced

#### Inherited from[​](#inherited-from-18 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`instanceCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#instancecount)

***

### isInstanced[​](#isinstanced "Direct link to isInstanced")

> **isInstanced**: `boolean` | `undefined` = `undefined`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:325](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L325)

Use instanced rendering

#### Inherited from[​](#inherited-from-19 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`isInstanced`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#isinstanced)

***

### material[​](#material "Direct link to material")

> **material**: [`Material`](https://luma.gl/next/docs/packages/engine/generated/materials/classes/Material.md)<`Partial`<`Record`<`string`, `Record`<`string`, `unknown`>>>, `MaterialBindings`> | `null`

Defined in: [modules/engine/src/api/model/model.ts:74](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L74)

#### Inherited from[​](#inherited-from-20 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`material`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#material)

***

### parameters[​](#parameters-1 "Direct link to parameters")

> **parameters**: `RenderPipelineParameters`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:312](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L312)

The render pipeline GPU parameters, depth testing etc

#### Inherited from[​](#inherited-from-21 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`parameters`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#parameters)

***

### pipeline[​](#pipeline "Direct link to pipeline")

> **pipeline**: `RenderPipeline`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:357](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L357)

The underlying GPU "program".

#### Note[​](#note "Direct link to Note")

May be recreated if parameters change

#### Inherited from[​](#inherited-from-22 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`pipeline`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#pipeline)

***

### pipelineFactory[​](#pipelinefactory "Direct link to pipelineFactory")

> `readonly` **pipelineFactory**: `PipelineFactory`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:303](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L303)

Factory used to create render pipelines

#### Inherited from[​](#inherited-from-23 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`pipelineFactory`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#pipelinefactory)

***

### shaderFactory[​](#shaderfactory "Direct link to shaderFactory")

> `readonly` **shaderFactory**: `ShaderFactory`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:305](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L305)

Factory used to create shaders

#### Inherited from[​](#inherited-from-24 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`shaderFactory`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#shaderfactory)

***

### shaderInputs[​](#shaderinputs "Direct link to shaderInputs")

> **shaderInputs**: [`ShaderInputs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ShaderInputs.md)

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:361](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L361)

ShaderInputs instance

#### Inherited from[​](#inherited-from-25 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`shaderInputs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#shaderinputs)

***

### source[​](#source "Direct link to source")

> `readonly` **source**: `string`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:295](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L295)

WGSL shader source when using unified shader

#### Inherited from[​](#inherited-from-26 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`source`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#source)

***

### topology[​](#topology "Direct link to topology")

> **topology**: `PrimitiveTopology`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:318](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L318)

The primitive topology

#### Inherited from[​](#inherited-from-27 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`topology`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#topology)

***

### transformFeedback[​](#transformfeedback "Direct link to transformFeedback")

> **transformFeedback**: `TransformFeedback` | `null` = `null`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:354](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L354)

TransformFeedback, WebGL 2 only.

#### Inherited from[​](#inherited-from-28 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`transformFeedback`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#transformfeedback)

***

### userData[​](#userdata "Direct link to userData")

> **userData**: `object` = `{}`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:307](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L307)

User-supplied per-model data

#### Index Signature[​](#index-signature "Direct link to Index Signature")

\[`key`: `string`]: `unknown`

#### Inherited from[​](#inherited-from-29 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`userData`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#userdata)

***

### vertexArray[​](#vertexarray "Direct link to vertexArray")

> **vertexArray**: `VertexArray`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:351](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L351)

VertexArray

#### Note[​](#note-1 "Direct link to Note")

not implemented: if bufferLayout is updated, vertex array has to be rebuilt!

#### Todo[​](#todo "Direct link to Todo")

* allow application to define multiple vertex arrays?

#### Inherited from[​](#inherited-from-30 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`vertexArray`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#vertexarray)

***

### vertexCount[​](#vertexcount "Direct link to vertexCount")

> **vertexCount**: `number`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:329](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L329)

Vertex count

#### Inherited from[​](#inherited-from-31 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`vertexCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#vertexcount)

***

### vs[​](#vs "Direct link to vs")

> `readonly` **vs**: `string`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:298](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L298)

GLSL vertex shader source

#### Inherited from[​](#inherited-from-32 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`vs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#vs)

***

### defaultProps[​](#defaultprops "Direct link to defaultProps")

> `static` **defaultProps**: `Required`<[`GPUVectorModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelProps.md)> & `object`

Defined in: [modules/engine/src/api/model/model.ts:36](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L36)

#### Type Declaration[​](#type-declaration "Direct link to Type Declaration")

##### material[​](#material-1 "Direct link to material")

> **material**: [`Material`](https://luma.gl/next/docs/packages/engine/generated/materials/classes/Material.md)

#### Inherited from[​](#inherited-from-33 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`defaultProps`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#defaultprops)

## Accessors[​](#accessors "Direct link to Accessors")

### \[toStringTag][​](#tostringtag "Direct link to \[toStringTag]")

#### Get Signature[​](#get-signature "Direct link to Get Signature")

> **get** **\[toStringTag]**(): `string`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:399](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L399)

##### Returns[​](#returns-1 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-34 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`[toStringTag]`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#tostringtag)

***

### destroyed[​](#destroyed "Direct link to destroyed")

#### Get Signature[​](#get-signature-1 "Direct link to Get Signature")

> **get** **destroyed**(): `boolean`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:30

Whether destruction has completed, including when cleanup reported an error.

##### Returns[​](#returns-2 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-35 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`destroyed`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#destroyed)

***

### ownedResources[​](#ownedresources "Direct link to ownedResources")

#### Get Signature[​](#get-signature-2 "Direct link to Get Signature")

> **get** **ownedResources**(): readonly `Resource`\[]

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:28

A snapshot of this resource's children. Mutating the snapshot cannot change ownership.

##### Returns[​](#returns-3 "Direct link to Returns")

readonly `Resource`\[]

#### Inherited from[​](#inherited-from-36 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`ownedResources`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#ownedresources)

***

### owner[​](#owner "Direct link to owner")

#### Get Signature[​](#get-signature-3 "Direct link to Get Signature")

> **get** **owner**(): `Resource` | `null` | `undefined`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:24

The owner, null for caller-managed lifetime, or undefined when available for adoption.

##### Returns[​](#returns-4 "Direct link to Returns")

`Resource` | `null` | `undefined`

#### Inherited from[​](#inherited-from-37 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`owner`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#owner)

***

### sourceGeometry[​](#sourcegeometry "Direct link to sourceGeometry")

#### Get Signature[​](#get-signature-4 "Direct link to Get Signature")

> **get** **sourceGeometry**(): `Geometry` | [`GPUVectorGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorGeometry.md) | [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md) | `null` | `undefined`

Defined in: [modules/engine/src/api/model/model.ts:80](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L80)

Borrowed source geometry, retained for scene adapters such as physics cooking.

##### Returns[​](#returns-5 "Direct link to Returns")

`Geometry` | [`GPUVectorGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorGeometry.md) | [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md) | `null` | `undefined`

#### Inherited from[​](#inherited-from-38 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`sourceGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#sourcegeometry)

## Methods[​](#methods "Direct link to Methods")

### \_areBindingsLoading()[​](#_arebindingsloading "Direct link to _areBindingsLoading()")

> **\_areBindingsLoading**(): `string` | `false`

Defined in: [modules/engine/src/api/model/model.ts:225](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L225)

Check that bindings are loaded. Returns id of first binding that is still loading.

#### Returns[​](#returns-6 "Direct link to Returns")

`string` | `false`

#### Inherited from[​](#inherited-from-39 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_areBindingsLoading`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_arebindingsloading)

***

### \_getAttributeDebugTable()[​](#_getattributedebugtable "Direct link to _getAttributeDebugTable()")

> **\_getAttributeDebugTable**(): `Record`<`string`, `Record`<`string`, `unknown`>>

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1988](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1988)

#### Returns[​](#returns-7 "Direct link to Returns")

`Record`<`string`, `Record`<`string`, `unknown`>>

#### Inherited from[​](#inherited-from-40 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_getAttributeDebugTable`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_getattributedebugtable)

***

### \_getBindGroupCacheKeys()[​](#_getbindgroupcachekeys "Direct link to _getBindGroupCacheKeys()")

> **\_getBindGroupCacheKeys**(): `Partial`<`Record`<`number`, `object`>>

Defined in: [modules/engine/src/api/model/model.ts:248](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L248)

#### Returns[​](#returns-8 "Direct link to Returns")

`Partial`<`Record`<`number`, `object`>>

#### Inherited from[​](#inherited-from-41 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_getBindGroupCacheKeys`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_getbindgroupcachekeys)

***

### \_getBindGroups()[​](#_getbindgroups "Direct link to _getBindGroups()")

> **\_getBindGroups**(`shaderLayout?`, `bindings?`): `BindingsByGroup`

Defined in: [modules/engine/src/api/model/model.ts:234](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L234)

Groups resolved resource bindings for the current shader layout.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### shaderLayout?[​](#shaderlayout "Direct link to shaderLayout?")

`AnyShaderLayout` = `...`

Reflected bindings used to group logical binding names.

##### bindings?[​](#bindings-1 "Direct link to bindings?")

`Record`<`string`, `Binding`> = `...`

GPUVectorModel bindings already resolved for this draw preparation.

#### Returns[​](#returns-9 "Direct link to Returns")

`BindingsByGroup`

#### Inherited from[​](#inherited-from-42 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_getBindGroups`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_getbindgroups)

***

### \_getBindings()[​](#_getbindings "Direct link to _getBindings()")

> **\_getBindings**(`shaderLayout?`): `Record`<`string`, `Binding`>

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1655](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1655)

Resolves ready model bindings for the current shader layout.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### shaderLayout?[​](#shaderlayout-1 "Direct link to shaderLayout?")

`AnyShaderLayout` = `...`

Reflected bindings used to select copied or external texture resolution.

#### Returns[​](#returns-10 "Direct link to Returns")

`Record`<`string`, `Binding`>

#### Inherited from[​](#inherited-from-43 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_getBindings`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_getbindings)

***

### \_getBindingsUpdateTimestamp()[​](#_getbindingsupdatetimestamp "Direct link to _getBindingsUpdateTimestamp()")

> **\_getBindingsUpdateTimestamp**(): `number`

Defined in: [modules/engine/src/api/model/model.ts:253](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L253)

Get the timestamp of the latest updated bound GPU memory resource (buffer/texture).

#### Returns[​](#returns-11 "Direct link to Returns")

`number`

#### Inherited from[​](#inherited-from-44 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_getBindingsUpdateTimestamp`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_getbindingsupdatetimestamp)

***

### \_getBufferOrConstantValues()[​](#_getbufferorconstantvalues "Direct link to _getBufferOrConstantValues()")

> **\_getBufferOrConstantValues**(`attribute`, `dataType`): `string`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:2016](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L2016)

#### Parameters[​](#parameters-4 "Direct link to Parameters")

##### attribute[​](#attribute "Direct link to attribute")

`TypedArray` | `Buffer`

##### dataType[​](#datatype "Direct link to dataType")

`any`

#### Returns[​](#returns-12 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-45 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_getBufferOrConstantValues`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_getbufferorconstantvalues)

***

### \_logDrawCallEnd()[​](#_logdrawcallend "Direct link to _logDrawCallEnd()")

> **\_logDrawCallEnd**(): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1952](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1952)

#### Returns[​](#returns-13 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-46 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_logDrawCallEnd`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_logdrawcallend)

***

### \_logDrawCallStart()[​](#_logdrawcallstart "Direct link to _logDrawCallStart()")

> **\_logDrawCallStart**(): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1939](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1939)

#### Returns[​](#returns-14 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-47 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_logDrawCallStart`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_logdrawcallstart)

***

### \_logFramebuffer()[​](#_logframebuffer "Direct link to _logFramebuffer()")

> **\_logFramebuffer**(`renderPass`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1973](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1973)

#### Parameters[​](#parameters-5 "Direct link to Parameters")

##### renderPass[​](#renderpass "Direct link to renderPass")

`RenderPass`

#### Returns[​](#returns-15 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-48 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_logFramebuffer`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_logframebuffer)

***

### \_setPipelineNeedsUpdate()[​](#_setpipelineneedsupdate "Direct link to _setPipelineNeedsUpdate()")

> **\_setPipelineNeedsUpdate**(`reason`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1726](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1726)

Mark pipeline as needing update

#### Parameters[​](#parameters-6 "Direct link to Parameters")

##### reason[​](#reason "Direct link to reason")

`string`

#### Returns[​](#returns-16 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-49 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_setPipelineNeedsUpdate`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_setpipelineneedsupdate)

***

### \_updatePipeline()[​](#_updatepipeline "Direct link to _updatePipeline()")

> **\_updatePipeline**(): `RenderPipeline`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1738](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1738)

Update pipeline if needed

#### Returns[​](#returns-17 "Direct link to Returns")

`RenderPipeline`

#### Inherited from[​](#inherited-from-50 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_updatePipeline`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_updatepipeline)

***

### \_updatePipelineAsync()[​](#_updatepipelineasync "Direct link to _updatePipelineAsync()")

> **\_updatePipelineAsync**(): `Promise`<`RenderPipeline`>

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1755](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1755)

Creates or replaces the render pipeline through the backend's asynchronous compilation path.

#### Returns[​](#returns-18 "Direct link to Returns")

`Promise`<`RenderPipeline`>

#### Inherited from[​](#inherited-from-51 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`_updatePipelineAsync`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#_updatepipelineasync)

***

### \[dispose]\()[​](#dispose "Direct link to \[dispose]()")

> **\[dispose]**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:42

Destroy the resource when leaving a using scope.

#### Returns[​](#returns-19 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-52 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`[dispose]`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#dispose)

***

### adopt()[​](#adopt "Direct link to adopt()")

> **adopt**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:32

Adopt a live child with an undefined owner. Caller-managed and already-owned children are borrowed.

#### Type Parameters[​](#type-parameters "Direct link to Type Parameters")

##### T[​](#t "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-7 "Direct link to Parameters")

##### child[​](#child "Direct link to child")

`T`

#### Returns[​](#returns-20 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-53 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`adopt`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#adopt)

***

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:44

Destroy children before this resource. Subclasses implement hooks instead of overriding.

#### Returns[​](#returns-21 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-54 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`destroy`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#destroy)

***

### draw()[​](#draw "Direct link to draw()")

> **draw**(`renderPass`, `options?`): `boolean`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:698](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L698)

Issue one draw call.

#### Parameters[​](#parameters-8 "Direct link to Parameters")

##### renderPass[​](#renderpass-1 "Direct link to renderPass")

`RenderPass`

render pass to draw into

##### options?[​](#options "Direct link to options?")

[`ModelDrawOptions`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/ModelDrawOptions.md)

Optional dynamic pass state and fixed pipeline overrides for this draw.

#### Returns[​](#returns-22 "Direct link to Returns")

`boolean`

`true` if the draw call was executed, `false` if resources were not ready.

#### Inherited from[​](#inherited-from-55 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`draw`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#draw)

***

### drawBatches()[​](#drawbatches "Direct link to drawBatches()")

> **drawBatches**<`Inputs`>(`renderPass`, `batches`, `options?`): `boolean`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1174](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1174)

Draws each aligned physical chunk without taking ownership of input vectors. Each batch uses a separate aligned slot for managed shader-input uniforms set by `onBatch`. Slots are reused on each call: submit previous draws before changing their values or growing the allocation. Explicit buffers remain caller-managed. Vector lengths and physical chunk boundaries must match. Draw options apply to all batches and are restored after the call, including when an `onBatch` callback throws.

#### Type Parameters[​](#type-parameters-1 "Direct link to Type Parameters")

##### Inputs[​](#inputs "Direct link to Inputs")

`Inputs` *extends* [`GPUVectorModelInputs`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInputs.md) = [`GPUVectorModelInputs`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInputs.md)

#### Parameters[​](#parameters-9 "Direct link to Parameters")

##### renderPass[​](#renderpass-2 "Direct link to renderPass")

`RenderPass`

##### batches[​](#batches "Direct link to batches")

[`GPUVectorModelDrawBatchesOptions`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelDrawBatchesOptions.md)<`Inputs`>

##### options?[​](#options-1 "Direct link to options?")

[`ModelDrawOptions`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/ModelDrawOptions.md)

#### Returns[​](#returns-23 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-56 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`drawBatches`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#drawbatches)

***

### drawCommand()[​](#drawcommand "Direct link to drawCommand()")

> **drawCommand**(`renderPass`, `commands`, `commandIndex?`, `options?`): `boolean`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:727](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L727)

Draw a typed record by index. The command buffer and all counts stay caller-owned.

#### Parameters[​](#parameters-10 "Direct link to Parameters")

##### renderPass[​](#renderpass-3 "Direct link to renderPass")

`RenderPass`

##### commands[​](#commands "Direct link to commands")

`DrawCommandBuffer`

##### commandIndex?[​](#commandindex "Direct link to commandIndex?")

`number` = `0`

##### options?[​](#options-2 "Direct link to options?")

[`ModelDrawOptions`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/ModelDrawOptions.md)

#### Returns[​](#returns-24 "Direct link to Returns")

`boolean`

#### Inherited from[​](#inherited-from-57 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`drawCommand`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#drawcommand)

***

### drawIndirect()[​](#drawindirect "Direct link to drawIndirect()")

> **drawIndirect**(`renderPass`, `buffer`, `byteOffset?`, `options?`): `boolean`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:752](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L752)

Draws one caller-owned WebGPU indirect record in the open pass. The active index buffer selects the indexed (20-byte) or non-indexed (16-byte) layout. The record supplies all counts and offsets for this call. Subsequent direct draws use the model's own counts.

#### Parameters[​](#parameters-11 "Direct link to Parameters")

##### renderPass[​](#renderpass-4 "Direct link to renderPass")

`RenderPass`

##### buffer[​](#buffer "Direct link to buffer")

`Buffer`

##### byteOffset?[​](#byteoffset "Direct link to byteOffset?")

`number` = `0`

Four-byte-aligned start of the record in a buffer with INDIRECT usage.

##### options?[​](#options-3 "Direct link to options?")

[`ModelDrawOptions`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/ModelDrawOptions.md)

Draw-scoped pipeline and render-pass overrides.

#### Returns[​](#returns-25 "Direct link to Returns")

`boolean`

Whether the draw completed using the same readiness rules as draw().

#### Inherited from[​](#inherited-from-58 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`drawIndirect`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#drawindirect)

***

### getBindingDebugTable()[​](#getbindingdebugtable "Direct link to getBindingDebugTable()")

> **getBindingDebugTable**(): readonly `ShaderBindingDebugRow`\[]

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:674](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L674)

Returns WGSL binding debug rows for the assembled shader. Returns an empty array for GLSL models.

#### Returns[​](#returns-26 "Direct link to Returns")

readonly `ShaderBindingDebugRow`\[]

#### Inherited from[​](#inherited-from-59 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`getBindingDebugTable`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#getbindingdebugtable)

***

### needsRedraw()[​](#needsredraw "Direct link to needsRedraw()")

> **needsRedraw**(): `string` | `false`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:658](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L658)

Query redraw status. Clears the status.

#### Returns[​](#returns-27 "Direct link to Returns")

`string` | `false`

#### Inherited from[​](#inherited-from-60 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`needsRedraw`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#needsredraw)

***

### predraw()[​](#predraw "Direct link to predraw()")

> **predraw**(`commandEncoder`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:684](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L684)

Updates uniforms and pipeline state before opening a render pass.

#### Parameters[​](#parameters-12 "Direct link to Parameters")

##### commandEncoder[​](#commandencoder "Direct link to commandEncoder")

`CommandEncoder`

Encoder that should own any GPU uploads emitted during draw preparation.

#### Returns[​](#returns-28 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-61 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`predraw`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#predraw)

***

### releaseOwnershipOf()[​](#releaseownershipof "Direct link to releaseOwnershipOf()")

> **releaseOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:36

Return a direct child to caller-managed lifetime.

#### Type Parameters[​](#type-parameters-2 "Direct link to Type Parameters")

##### T[​](#t-1 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-13 "Direct link to Parameters")

##### child[​](#child-1 "Direct link to child")

`T`

#### Returns[​](#returns-29 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-62 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`releaseOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#releaseownershipof)

***

### setAttributes()[​](#setattributes "Direct link to setAttributes()")

> **setAttributes**(`buffers`, `options?`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1536](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1536)

Sets attributes (buffers)

#### Parameters[​](#parameters-14 "Direct link to Parameters")

##### buffers[​](#buffers "Direct link to buffers")

`Record`<`string`, `ModelBuffer`>

##### options?[​](#options-4 "Direct link to options?")

###### byteOffsets?[​](#byteoffsets "Direct link to byteOffsets?")

`Record`<`string`, `number`>

Optional byte offsets, keyed by buffer name, where each buffer's vertex data starts. Buffers without an entry are bound at offset 0.

###### disableWarnings?[​](#disablewarnings "Direct link to disableWarnings?")

`boolean`

#### Returns[​](#returns-30 "Direct link to Returns")

`void`

#### Note[​](#note-2 "Direct link to Note")

Overrides any attributes previously set with the same name

#### Inherited from[​](#inherited-from-63 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setattributes)

***

### setAttributeVectors()[​](#setattributevectors "Direct link to setAttributeVectors()")

> **setAttributeVectors**(`vectors`, `bufferLayouts?`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:967](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L967)

Replaces supplemental vectors; instanced models default these inputs to instance step mode.

#### Parameters[​](#parameters-15 "Direct link to Parameters")

##### vectors[​](#vectors "Direct link to vectors")

[`GPUVectorModelAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelAttributes.md)

##### bufferLayouts?[​](#bufferlayouts "Direct link to bufferLayouts?")

`BufferLayout`\[]

#### Returns[​](#returns-31 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-64 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setAttributeVectors`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setattributevectors)

***

### setBindings()[​](#setbindings "Direct link to setBindings()")

> **setBindings**(`bindings`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1492](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1492)

Sets bindings (textures, samplers, uniform buffers)

#### Parameters[​](#parameters-16 "Direct link to Parameters")

##### bindings[​](#bindings-2 "Direct link to bindings")

`Record`<`string`, `ModelBinding`>

#### Returns[​](#returns-32 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-65 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setBindings`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setbindings)

***

### setBufferLayout()[​](#setbufferlayout "Direct link to setBufferLayout()")

> **setBufferLayout**(`bufferLayout`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1315](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1315)

Updates the buffer layout.

#### Parameters[​](#parameters-17 "Direct link to Parameters")

##### bufferLayout[​](#bufferlayout-1 "Direct link to bufferLayout")

`BufferLayout`\[]

#### Returns[​](#returns-33 "Direct link to Returns")

`void`

#### Note[​](#note-3 "Direct link to Note")

Triggers a pipeline rebuild / pipeline cache fetch

#### Inherited from[​](#inherited-from-66 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setBufferLayout`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setbufferlayout)

***

### setConstantAttributes()[​](#setconstantattributes "Direct link to setConstantAttributes()")

> **setConstantAttributes**(`attributes`, `options?`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1622](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1622)

Sets constant attributes

#### Parameters[​](#parameters-18 "Direct link to Parameters")

##### attributes[​](#attributes "Direct link to attributes")

`Record`<`string`, `TypedArray`>

##### options?[​](#options-5 "Direct link to options?")

###### disableWarnings?[​](#disablewarnings-1 "Direct link to disableWarnings?")

`boolean`

#### Returns[​](#returns-34 "Direct link to Returns")

`void`

#### Note[​](#note-4 "Direct link to Note")

Overrides any attributes previously set with the same name Constant attributes are only supported in WebGL, not in WebGPU Any attribute that is disabled in the current vertex array object is read from the context's global constant value for that attribute location.

#### Inherited from[​](#inherited-from-67 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setConstantAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setconstantattributes)

***

### setDrawOffsets()[​](#setdrawoffsets "Direct link to setDrawOffsets()")

> **setDrawOffsets**(`__namedParameters`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1428](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1428)

Updates the first indexed/non-indexed draw offsets.

#### Parameters[​](#parameters-19 "Direct link to Parameters")

##### \_\_namedParameters[​](#__namedparameters "Direct link to __namedParameters")

###### firstIndex[​](#firstindex-1 "Direct link to firstIndex")

`number`

###### firstVertex[​](#firstvertex-1 "Direct link to firstVertex")

`number`

#### Returns[​](#returns-35 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-68 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setDrawOffsets`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setdrawoffsets)

***

### setGeometry()[​](#setgeometry "Direct link to setGeometry()")

> **setGeometry**(`geometry`): `void`

Defined in: [modules/engine/src/api/model/model.ts:157](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L157)

Adapts CPU and legacy buffer geometry into the GPU vector geometry API.

#### Parameters[​](#parameters-20 "Direct link to Parameters")

##### geometry[​](#geometry "Direct link to geometry")

`Geometry` | [`GPUVectorGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorGeometry.md) | [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md) | `null`

#### Returns[​](#returns-36 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-69 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setgeometry)

***

### setGeometryVectors()[​](#setgeometryvectors "Direct link to setGeometryVectors()")

> **setGeometryVectors**(`vectors`, `bufferLayouts?`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:934](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L934)

Replaces per-vertex mesh vectors while preserving supplemental attributes.

#### Parameters[​](#parameters-21 "Direct link to Parameters")

##### vectors[​](#vectors-1 "Direct link to vectors")

[`GPUVectorModelAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelAttributes.md)

##### bufferLayouts?[​](#bufferlayouts-1 "Direct link to bufferLayouts?")

`BufferLayout`\[]

#### Returns[​](#returns-37 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-70 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setGeometryVectors`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setgeometryvectors)

***

### setGPUAttributes()[​](#setgpuattributes "Direct link to setGPUAttributes()")

> **setGPUAttributes**(`vectors`, `bufferLayouts`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1020](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1020)

Binds typed columns using caller-resolved layouts, including packed groups.

#### Parameters[​](#parameters-22 "Direct link to Parameters")

##### vectors[​](#vectors-2 "Direct link to vectors")

[`GPUVectorModelAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelAttributes.md)

##### bufferLayouts[​](#bufferlayouts-2 "Direct link to bufferLayouts")

`BufferLayout`\[]

#### Returns[​](#returns-38 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-71 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setGPUAttributes`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setgpuattributes)

***

### setGPUVectors()[​](#setgpuvectors "Direct link to setGPUVectors()")

> **setGPUVectors**(`vectors`, `options?`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1133](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1133)

Binds contiguous borrowed vectors; use drawBatches() for multi-chunk inputs.

#### Parameters[​](#parameters-23 "Direct link to Parameters")

##### vectors[​](#vectors-3 "Direct link to vectors")

[`GPUVectorModelInputs`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInputs.md)

##### options?[​](#options-6 "Direct link to options?")

###### count?[​](#count "Direct link to count?")

[`GPUVectorModelCount`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelCount.md)

#### Returns[​](#returns-39 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-72 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setGPUVectors`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setgpuvectors)

***

### setIndexBuffer()[​](#setindexbuffer "Direct link to setIndexBuffer()")

> **setIndexBuffer**(`indexBuffer`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1513](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1513)

Sets the index buffer

#### Parameters[​](#parameters-24 "Direct link to Parameters")

##### indexBuffer[​](#indexbuffer-1 "Direct link to indexBuffer")

`ModelBuffer` | `null`

#### Returns[​](#returns-40 "Direct link to Returns")

`void`

#### Todo[​](#todo-1 "Direct link to Todo")

* how to unset it if we change geometry?

#### Inherited from[​](#inherited-from-73 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setIndexBuffer`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setindexbuffer)

***

### setIndexCount()[​](#setindexcount "Direct link to setIndexCount()")

> **setIndexCount**(`indexCount`): `void`

Defined in: [modules/engine/src/api/model/model.ts:197](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L197)

Updates the indexed draw count override.

#### Parameters[​](#parameters-25 "Direct link to Parameters")

##### indexCount[​](#indexcount-1 "Direct link to indexCount")

`number` | `undefined`

#### Returns[​](#returns-41 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-74 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setIndexCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setindexcount)

***

### setIndexVector()[​](#setindexvector "Direct link to setIndexVector()")

> **setIndexVector**(`vector`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1025](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1025)

Replaces the borrowed contiguous uint16/uint32 index vector.

#### Parameters[​](#parameters-26 "Direct link to Parameters")

##### vector[​](#vector "Direct link to vector")

[`GPUVectorModelInput`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelInput.md) | `null`

#### Returns[​](#returns-42 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-75 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setIndexVector`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setindexvector)

***

### setInstanceCount()[​](#setinstancecount "Direct link to setInstanceCount()")

> **setInstanceCount**(`instanceCount`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1401](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1401)

Updates the instance count (used in draw calls)

#### Parameters[​](#parameters-27 "Direct link to Parameters")

##### instanceCount[​](#instancecount-1 "Direct link to instanceCount")

`number`

#### Returns[​](#returns-43 "Direct link to Returns")

`void`

#### Note[​](#note-5 "Direct link to Note")

Any attributes with stepMode=instance need to be at least this big

#### Inherited from[​](#inherited-from-76 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setInstanceCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setinstancecount)

***

### setMaterial()[​](#setmaterial "Direct link to setMaterial()")

> **setMaterial**(`material`): `void`

Defined in: [modules/engine/src/api/model/model.ts:202](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L202)

#### Parameters[​](#parameters-28 "Direct link to Parameters")

##### material[​](#material-2 "Direct link to material")

[`Material`](https://luma.gl/next/docs/packages/engine/generated/materials/classes/Material.md)<`Partial`<`Record`<`string`, `Record`<`string`, `unknown`>>>, `MaterialBindings`> | `null`

#### Returns[​](#returns-44 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-77 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setMaterial`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setmaterial)

***

### setNeedsRedraw()[​](#setneedsredraw "Direct link to setNeedsRedraw()")

> **setNeedsRedraw**(`reason`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:669](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L669)

Mark the model as needing a redraw

#### Parameters[​](#parameters-29 "Direct link to Parameters")

##### reason[​](#reason-1 "Direct link to reason")

`string`

#### Returns[​](#returns-45 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-78 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setNeedsRedraw`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setneedsredraw)

***

### setParameters()[​](#setparameters "Direct link to setParameters()")

> **setParameters**(`parameters`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1384](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1384)

Set GPU parameters.

#### Parameters[​](#parameters-30 "Direct link to Parameters")

##### parameters[​](#parameters-31 "Direct link to parameters")

`RenderPipelineParameters`

#### Returns[​](#returns-46 "Direct link to Returns")

`void`

#### Note[​](#note-6 "Direct link to Note")

Can trigger a pipeline rebuild / pipeline cache fetch on WebGPU. On WebGL, parameters are applied at each draw call, so the pipeline is kept.

#### Inherited from[​](#inherited-from-79 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setParameters`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setparameters)

***

### setProps()[​](#setprops "Direct link to setProps()")

> **setProps**(`props`, `targetSize?`): `void`

Defined in: [modules/engine/src/api/models/billboard-texture-model.ts:123](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/models/billboard-texture-model.ts#L123)

Updates the background texture for the supplied destination size or the default canvas.

#### Parameters[​](#parameters-32 "Direct link to Parameters")

##### props[​](#props-1 "Direct link to props")

`Partial`<[`BackgroundTextureModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/BackgroundTextureModelProps.md)>

##### targetSize?[​](#targetsize "Direct link to targetSize?")

readonly \[`number`, `number`]

#### Returns[​](#returns-47 "Direct link to Returns")

`void`

***

### setShaderInputs()[​](#setshaderinputs "Direct link to setShaderInputs()")

> **setShaderInputs**(`shaderInputs`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1435](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1435)

Replaces shader inputs and retires the previous managed uniform buffers.

#### Parameters[​](#parameters-33 "Direct link to Parameters")

##### shaderInputs[​](#shaderinputs-1 "Direct link to shaderInputs")

[`ShaderInputs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ShaderInputs.md)

#### Returns[​](#returns-48 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-80 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setShaderInputs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setshaderinputs)

***

### setTopology()[​](#settopology "Direct link to setTopology()")

> **setTopology**(`topology`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1304](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1304)

Updates the primitive topology ('triangle-list', 'triangle-strip' etc).

#### Parameters[​](#parameters-34 "Direct link to Parameters")

##### topology[​](#topology-1 "Direct link to topology")

`PrimitiveTopology`

#### Returns[​](#returns-49 "Direct link to Returns")

`void`

#### Note[​](#note-7 "Direct link to Note")

Triggers a pipeline rebuild / pipeline cache fetch on WebGPU

#### Inherited from[​](#inherited-from-81 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setTopology`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#settopology)

***

### setTransformFeedback()[​](#settransformfeedback "Direct link to setTransformFeedback()")

> **setTransformFeedback**(`transformFeedback`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1504](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1504)

Updates optional transform feedback. WebGL only.

#### Parameters[​](#parameters-35 "Direct link to Parameters")

##### transformFeedback[​](#transformfeedback-1 "Direct link to transformFeedback")

`TransformFeedback` | `null`

#### Returns[​](#returns-50 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-82 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setTransformFeedback`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#settransformfeedback)

***

### setVertexCount()[​](#setvertexcount "Direct link to setVertexCount()")

> **setVertexCount**(`vertexCount`): `void`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:1415](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L1415)

Updates the vertex count (used in draw calls)

#### Parameters[​](#parameters-36 "Direct link to Parameters")

##### vertexCount[​](#vertexcount-1 "Direct link to vertexCount")

`number`

#### Returns[​](#returns-51 "Direct link to Returns")

`void`

#### Note[​](#note-8 "Direct link to Note")

Any attributes with stepMode=vertex need to be at least this big

#### Inherited from[​](#inherited-from-83 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`setVertexCount`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#setvertexcount)

***

### takeOwnershipOf()[​](#takeownershipof "Direct link to takeOwnershipOf()")

> **takeOwnershipOf**<`T`>(`child`): `T`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:34

Move a live child into this resource's lifetime.

#### Type Parameters[​](#type-parameters-3 "Direct link to Type Parameters")

##### T[​](#t-2 "Direct link to T")

`T` *extends* `Resource`

#### Parameters[​](#parameters-37 "Direct link to Parameters")

##### child[​](#child-2 "Direct link to child")

`T`

#### Returns[​](#returns-52 "Direct link to Returns")

`T`

#### Inherited from[​](#inherited-from-84 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`takeOwnershipOf`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#takeownershipof)

***

### toString()[​](#tostring "Direct link to toString()")

> **toString**(): `string`

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:403](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L403)

Returns a string representation of an object.

#### Returns[​](#returns-53 "Direct link to Returns")

`string`

#### Inherited from[​](#inherited-from-85 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`toString`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#tostring)

***

### transferOwnershipTo()[​](#transferownershipto "Direct link to transferOwnershipTo()")

> **transferOwnershipTo**(`owner`): `this`

Defined in: modules/core/dist/api/adapter/resources/resource.d.ts:40

Transfer exclusive ownership, use null for caller management, or undefined to allow adoption.

#### Parameters[​](#parameters-38 "Direct link to Parameters")

##### owner[​](#owner-1 "Direct link to owner")

`Resource` | `null` | `undefined`

#### Returns[​](#returns-54 "Direct link to Returns")

`this`

#### Inherited from[​](#inherited-from-86 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`transferOwnershipTo`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#transferownershipto)

***

### updateScale()[​](#updatescale "Direct link to updateScale()")

> **updateScale**(`texture`, `targetSize?`): `void`

Defined in: [modules/engine/src/api/models/billboard-texture-model.ts:155](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/models/billboard-texture-model.ts#L155)

Fits the sampled texture to the actual destination aspect ratio.

#### Parameters[​](#parameters-39 "Direct link to Parameters")

##### texture[​](#texture "Direct link to texture")

`Texture`

##### targetSize?[​](#targetsize-1 "Direct link to targetSize?")

readonly \[`number`, `number`]

#### Returns[​](#returns-55 "Direct link to Returns")

`void`

***

### updateShaderInputs()[​](#updateshaderinputs "Direct link to updateShaderInputs()")

> **updateShaderInputs**(`commandEncoder?`): `void`

Defined in: [modules/engine/src/api/model/model.ts:211](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L211)

Flushes current shader-input values into managed uniform buffers and resource bindings.

#### Parameters[​](#parameters-40 "Direct link to Parameters")

##### commandEncoder?[​](#commandencoder-1 "Direct link to commandEncoder?")

`CommandEncoder`

Optional encoder used to order uniform uploads with subsequent draw commands.

#### Returns[​](#returns-56 "Direct link to Returns")

`void`

#### Inherited from[​](#inherited-from-87 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`updateShaderInputs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#updateshaderinputs)

***

### createAsync()[​](#createasync "Direct link to createAsync()")

> `static` **createAsync**<`ModelType`, `Props`>(`this`, `device`, `props`): `Promise`<`ModelType`>

Defined in: [modules/engine/src/api/model/gpu-vector-model.ts:217](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/gpu-vector-model.ts#L217)

Creates a model while allowing the backend to compile its render pipeline asynchronously.

#### Type Parameters[​](#type-parameters-4 "Direct link to Type Parameters")

##### ModelType[​](#modeltype "Direct link to ModelType")

`ModelType` *extends* [`GPUVectorModel`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorModel.md)

##### Props[​](#props-2 "Direct link to Props")

`Props` = [`GPUVectorModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelProps.md)

#### Parameters[​](#parameters-41 "Direct link to Parameters")

##### this[​](#this "Direct link to this")

(`device`, `props`) => `ModelType`

##### device[​](#device-2 "Direct link to device")

`Device`

##### props[​](#props-3 "Direct link to props")

`Props`

#### Returns[​](#returns-57 "Direct link to Returns")

`Promise`<`ModelType`>

#### Inherited from[​](#inherited-from-88 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`createAsync`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#createasync)

***

### createRenderExecutable()[​](#createrenderexecutable "Direct link to createRenderExecutable()")

> `static` **createRenderExecutable**<`Parameters`>(`device`, `inputs`, `props`): `GPUCommandGraphRenderExecutable`<`Parameters`>

Defined in: [modules/engine/src/api/model/model.ts:42](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L42)

Compile a graph-owned model using the render node's dependency and binding plan.

#### Type Parameters[​](#type-parameters-5 "Direct link to Type Parameters")

##### Parameters[​](#parameters-42 "Direct link to Parameters")

`Parameters` = `void`

#### Parameters[​](#parameters-43 "Direct link to Parameters")

##### device[​](#device-3 "Direct link to device")

`Device`

##### inputs[​](#inputs-1 "Direct link to inputs")

`GPURenderInputs`

##### props[​](#props-4 "Direct link to props")

[`ModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/ModelProps.md)

#### Returns[​](#returns-58 "Direct link to Returns")

`GPUCommandGraphRenderExecutable`<`Parameters`>

#### Inherited from[​](#inherited-from-89 "Direct link to Inherited from")

[`ClipSpace`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md).[`createRenderExecutable`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ClipSpace.md#createrenderexecutable)
