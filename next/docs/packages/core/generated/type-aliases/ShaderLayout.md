# Type Alias: ShaderLayout

> **ShaderLayout** = `object`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:25

Describes all shader binding points for a `RenderPipeline` or `ComputePipeline` A ShaderLayout describes the static structure of a shader pipeline. It also allows the numeric locations in the shader to accessed with the same variable names used in the shader.

## Note[​](#note "Direct link to Note")

A ShaderLayout needs to be complemented by a BufferLayout that describes the actual memory layout of the buffers that will be used with the pipeline.

## Example[​](#example "Direct link to Example")

```
 device.createRenderPipeline({

   shaderLayout: [

     attributes: [

       {name: 'instancePositions', location: 0, format: 'vec3<f32>', stepMode: 'instance'},

       {name: 'instanceVelocities', location: 1, format: 'vec3<f32>', stepMode: 'instance'},

       {name: 'vertexPositions', location: 2, format: 'vec3<f32>', stepMode: 'vertex'}

     ],

     bindings: [...]

   ]

 })
```

## Properties[​](#properties "Direct link to Properties")

### attributes[​](#attributes "Direct link to attributes")

> **attributes**: [`AttributeDeclaration`](https://luma.gl/next/docs/packages/core/generated/type-aliases/AttributeDeclaration.md)\[]

Defined in: modules/shaders/dist/types/shader-layout.d.ts:29

All attributes, their locations, and basic type information. Also an auto-deduced step mode

***

### bindings[​](#bindings "Direct link to bindings")

> **bindings**: [`BindingDeclaration`](https://luma.gl/next/docs/packages/core/generated/type-aliases/BindingDeclaration.md)\[]

Defined in: modules/shaders/dist/types/shader-layout.d.ts:31

All binding points (textures, samplers, uniform buffers) with their locations and type

***

### uniforms?[​](#uniforms "Direct link to uniforms?")

> `optional` **uniforms?**: `any`\[]

Defined in: modules/shaders/dist/types/shader-layout.d.ts:33

WebGL only (WebGPU use bindings and uniform buffers)

***

### usesResourceTable?[​](#usesresourcetable "Direct link to usesResourceTable?")

> `optional` **usesResourceTable?**: `boolean`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:27

Experimental WebGPU render pipelines that access the pass sampling table.

***

### varyings?[​](#varyings "Direct link to varyings?")

> `optional` **varyings?**: [`VaryingBinding`](https://luma.gl/next/docs/packages/core/generated/type-aliases/VaryingBinding.md)\[]

Defined in: modules/shaders/dist/types/shader-layout.d.ts:35

WebGL2 only (WebGPU use compute shaders)
