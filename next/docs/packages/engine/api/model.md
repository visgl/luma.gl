# Model

[Model](https://luma.gl/next/docs/packages/engine/api/model.md)[Inputs workflow](https://luma.gl/next/docs/api-guide/engine/shader-inputs.md)[ShaderInputs](https://luma.gl/next/docs/packages/engine/api/shader-inputs.md)[Materials](https://luma.gl/next/docs/api-guide/engine/materials.md)

Use `Model` to draw geometry in a [render pass](https://luma.gl/next/docs/packages/core/api/resources/render-pass.md). The model combines shaders, geometry, and resource bindings. It can reuse a cached render pipeline.

**Model**

* Role

  Connect shaders, inputs, geometry, pipelines, and draw state

* Construction

  Device plus ModelProps

* Updates

  Update inputs, bindings, attributes, counts, or pipeline-defining props

* Ownership

  Can take ownership of GPU geometry and textures during construction

* Portability

  Provide WGSL and GLSL for WebGPU and WebGL portability

* Performance

  Reuse the model across frames

## Usage[​](#usage "Direct link to Usage")

Use a [Device](https://luma.gl/next/docs/packages/core/api/device.md) with a canvas context. Call `await drawTriangle(device)` to draw one red triangle on a black background. The device selects the WGSL source for WebGPU or the two GLSL shaders for WebGL.

```
import type {Device} from '@luma.gl/core/api';

import {Geometry, Model} from '@luma.gl/engine/api';

import {GPUConstant} from '@luma.gl/graph/api';



export async function drawTriangle(device: Device) {

  const model = await Model.createAsync(device, {

    geometry: new Geometry({

      topology: 'triangle-list',

      attributes: {

        positions: {size: 2, value: new Float32Array([-0.8, -0.8, 0.8, -0.8, 0, 0.8])}

      }

    }),

    attributeVectors: {

      tint: new GPUConstant({format: 'float32x4', value: new Float32Array([1, 0, 0, 1])})

    },

    shaderLayout: {

      attributes: [

        {name: 'positions', location: 0, type: 'vec2<f32>'},

        {name: 'tint', location: 1, type: 'vec4<f32>'}

      ],

      bindings: []

    },

    source: `

      struct Output {

        @builtin(position) position: vec4f,

        @location(0) color: vec4f

      }

      @vertex fn vertexMain(@location(0) positions: vec2f, @location(1) tint: vec4f) -> Output {

        return Output(vec4f(positions, 0.0, 1.0), tint);

      }

      @fragment fn fragmentMain(input: Output) -> @location(0) vec4f {

        return input.color;

      }

    `,

    vs: `#version 300 es

      in vec2 positions;

      in vec4 tint;

      out vec4 color;

      void main() {

        gl_Position = vec4(positions, 0.0, 1.0);

        color = tint;

      }

    `,

    fs: `#version 300 es

      precision highp float;

      in vec4 color;

      out vec4 fragColor;

      void main() {

        fragColor = color;

      }

    `

  });



  try {

    const pass = device.beginRenderPass({clearColor: [0, 0, 0, 1]});

    let drawn: boolean;

    try {

      drawn = model.draw(pass);

    } finally {

      pass.end();

    }

    device.submit();

    return drawn;

  } finally {

    model.destroy();

  }

}
```

The geometry supplies three positions. The constant supplies the same color for each vertex. The shader input names must match the attribute names.

### Draw more than one frame[​](#draw-more-than-one-frame "Direct link to Draw more than one frame")

Create the model once before the first frame. Keep the model until you submit the last frame.

1. Update the data that changed. For example, use `setAttributeVectors({tint})` to replace the color.
2. Begin a render pass and call `model.draw(pass)`.
3. End the pass and submit the commands.
4. If `draw()` returns `false`, try again on a subsequent frame. The model does not schedule a frame.

Call `model.destroy()` after the last submission. Keep shared buffers available until all models finish using them.

### Draw GPU Graph outputs[​](#draw-gpu-graph-outputs "Direct link to Draw GPU Graph outputs")

A particle update can write the angles that the vertex shader reads in the same frame. Use a getter when [persistent execution](https://luma.gl/next/docs/packages/graph/api/gpu-graph-executable.md) can replace the output with `rebind()`. For fixed resources, pass the vector directly.

```
const model = new Model(device, {

  ...particleProps,

  graphOutputs: {bindings: {angles: () => executable.outputs.angles}}

});



// Each frame

const encoder = device.createCommandEncoder();

try {

  executable.encode(encoder);

  model.predraw(encoder);

  const pass = encoder.beginRenderPass({framebuffer});

  model.draw(pass);

  pass.end();

  device.submit(encoder.finish());

} finally {

  encoder.destroy();

}
```

* `graphOutputs.attributes` maps shader names to vertex or instance vectors. For example, `{positions: () => executable.outputs.positions}` follows compatible target replacements. Use vertex-capable buffers and aligned chunk boundaries. Set `inferDrawCount` to `'vertex'` or `'instance'` for automatic per-chunk counts. This group occupies the `attributeVectors` slot. Conventional attributes can supply other names.
* `graphOutputs.bindings` accepts a texture, texture view, single-chunk vector or individual `GPUData` chunk. The shader layout selects uniform or storage access. Use a dense, nonempty range with the corresponding buffer usage and device offset alignment. For uniforms, supply a compatible output target with `Buffer.UNIFORM` usage and the shader's uniform layout. Graph-created vectors normally have storage and vertex usage. Select chunks explicitly for storage bindings spanning several batches.
* Sampled textures require `Texture.SAMPLE` and storage textures require `Texture.STORAGE`, including when binding a view. Each attribute must have a single source.
* The model borrows every graph resource, including textures. Keep the producer and its resources live through submission. Destroy the model before releasing the executable. The application owns the encoder and submission. No intermediate readback is required.

### Define a graph-native draw[​](#define-a-graph-native-draw "Direct link to Define a graph-native draw")

Use `gpuModel` from `@luma.gl/engine/api` to reuse shader and pipeline state across graph draws. Creating the definition allocates no GPU resources. A compiled draw owns its internal model. The application still owns imported resources and any separate `Model` instances.

```
import {gpuModel} from '@luma.gl/engine/api';

import {GPUGraph, gpuExpression, gpuUpload} from '@luma.gl/graph/api';



// The vertex shader reads a float attribute named intensity at location 0.

// Supply source for WebGPU or vs and fs for WebGL 2.

const triangle = gpuModel({

  source, vs, fs, topology: 'triangle-list',

  shaderLayout: {

    attributes: [{name: 'intensity', location: 0, type: 'f32'}],

    bindings: []

  }

});

const graph = new GPUGraph();

graph.add(gpuUpload, {

  output: 'values', format: 'float32', data: new Float32Array([0.25, 0.5, 0.25])

});

graph.add(gpuExpression, {output: 'brightness', expression: 'values * 2'});

graph.add(triangle, {

  id: 'draw-triangle',

  attributes: {intensity: {source: 'brightness'}},

  draw: {vertexCount: 3},

  colors: [{output: 'image', format: 'rgba8unorm', extent: {width, height}}]

});

const compiled = graph.compile(device, {outputs: ['image']});

try {

  await compiled.run({}, {outputTargets: {image: target}});

} finally {

  compiled.destroy();

}
```

The graph derives dependencies from the draw. Use `stepMode: 'instance'` on an attribute for instancing. A named vector must have one chunk. For multiple chunks, declare a draw per chunk with explicit views or pack the data first. Output colors follow shader location order. Each starts at transparent black unless `clear` supplies a color. Use `depth` for an optional depth attachment with the same extent. Its default clear depth is 1.

On WebGPU, replace `draw` with `indirect: {source: 'records', type: 'draw', index: 1}` to select the second packed record of a uint32 vector. Each draw record contains four words. Indexed records use five words and `type: 'draw-indexed'`. Supply `indices` as a packed uint32 vector for indexed draws. For direct indexed drawing use `draw: {indexCount: 3}`. Indirect draws use the record's first index relative to the beginning of the index buffer.

With a `GPUCommandGraph`, pass concrete views and an existing `DrawCommandView`. For example, a selection can write directly into `command.instanceCount`.

```
const command = commands.importToGraph(commandGraph).getCommand(1);

commandGraph.add(triangle, {

  id: 'visible',

  attributes: {intensity: {source: brightnessView}},

  indirect: command,

  colors: [{output: colorView, clear: [0, 0, 0, 1]}]

});
```

Concrete index views can use uint16 or uint32. Set the buffer's `indexType` to match. Concrete attachments also accept `clear: false` to load existing contents. Shader inputs use the same names as `GPURenderInputs`, including `textures`, `samplers`, `uniforms` and WebGPU `storage`. WebGL 2 supports direct draws with full 2D color textures. On WebGL, upload or import indices. Transform feedback cannot write an element buffer, so generating indices with `gpuExpression` requires WebGPU.

Keep using `new Model(device, props)` and `model.draw(pass)` for imperative rendering. Use `addSceneCapturePass` for custom draws inside the same graph.

### Render inside a graph[​](#render-inside-a-graph "Direct link to Render inside a graph")

Use the same `GPURenderInputs` instance for a render node's `inputs` and `Model.createRenderExecutable(device, inputs, props)`. The node derives dependencies from that plan. The helper adds its attribute layouts to the model, resolves current resources and calls `predraw` before the graph opens the pass. The compiled node owns the model.

```
const inputs = new GPURenderInputs({attributes: {color: {source: colorView}}});

const node = {

  type: 'render' as const,

  id: 'points',

  inputs,

  attachments,

  compile: () => Model.createRenderExecutable(device, inputs, pointProps)

};
```

`Model.createRenderExecutable` rejects `graphOutputs`. Reserve `graphOutputs` for draws outside the graph where the caller orders computation and rendering.

## Types[​](#types "Direct link to Types")

### `ModelProps`[​](#modelprops "Direct link to modelprops")

| Property                        | Type                                                                                     | Description                                                                                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sourceLanguage?`               | `string`                                                                                 | Input language for a transpiler that you register with the shader assembler.                                                                           |
| `shaderLayout?`                 | `ShaderLayout \| null`                                                                   | Shader attributes and resource bindings.                                                                                                               |
| `bufferLayout?`                 | `BufferLayout[]`                                                                         | Formats, offsets, strides, and step modes for vertex buffers.                                                                                          |
| `topology?`                     | `PrimitiveTopology`                                                                      | Primitive type for the draw.                                                                                                                           |
| `source?`                       | `string`                                                                                 | Unified WGSL source that contains both stages.                                                                                                         |
| `vs?`                           | `string \| null`                                                                         | GLSL vertex shader source.                                                                                                                             |
| `fs?`                           | `string \| null`                                                                         | GLSL fragment shader source.                                                                                                                           |
| `modules?`                      | `ShaderModule[]`                                                                         | Shader modules to assemble into the shader source.                                                                                                     |
| `defines?`                      | `Record<string, boolean \| number>`                                                      | Shader module defines.                                                                                                                                 |
| `plugins?`                      | `ShaderPlugin[]`                                                                         | Plugins for GLSL or WGSL. Supply layouts and data for the attributes that `vertexInputs` adds.                                                         |
| `shaderInputs?`                 | `ShaderInputs`                                                                           | Pre-created shader input manager.                                                                                                                      |
| `bindings?`                     | `Record<string, Binding \| DynamicBuffer \| DynamicBufferRange \| TextureBindingSource>` | Textures, samplers, uniform buffers, dynamic buffers, and texture binding sources such as `DynamicTexture` and `VideoTexture`.                         |
| `parameters?`                   | `RenderPipelineParameters`                                                               | Default parameters for draw calls.                                                                                                                     |
| `geometry?`                     | `GPUVectorGeometry \| Geometry \| GPUGeometry \| null`                                   | Geometry source for attributes and indices.                                                                                                            |
| `sourceGeometry?`               | `Geometry`                                                                               | Original CPU geometry for an adapted GPU geometry.                                                                                                     |
| `material?`                     | `Material`                                                                               | Supplies uniforms and bindings for group 3.                                                                                                            |
| `graphOutputs?`                 | `ModelGraphOutputs`                                                                      | Borrow graph vectors as attributes, or bind dense buffer ranges, textures and views by shader name.                                                    |
| `attributeVectors?`             | `GPUVectorModelAttributes`                                                               | Additional vectors and constants.                                                                                                                      |
| `inferDrawCount?`               | `'vertex' \| 'instance' \| 'no'`                                                         | Select the count to get from vector lengths. The default is `'no'`.                                                                                    |
| `enforceMatchingVectorLengths?` | `boolean`                                                                                | Require matching lengths and chunks. The default is `true`.                                                                                            |
| `firstVertex?`                  | `number`                                                                                 | First vertex for a non-indexed draw. For a WebGL indexed draw, specify a byte offset.                                                                  |
| `firstIndex?`                   | `number`                                                                                 | First index element for a WebGPU indexed draw.                                                                                                         |
| `isInstanced?`                  | `boolean`                                                                                | Deprecated override for instancing.                                                                                                                    |
| `instanceCount?`                | `number`                                                                                 | Number of instances to draw.                                                                                                                           |
| `vertexCount?`                  | `number`                                                                                 | Number of vertices to draw. For indexed models, this is used as the index count when `indexCount` is not provided, including an explicit value of `0`. |
| `indexBuffer?`                  | `Buffer \| DynamicBuffer \| null`                                                        | Optional index buffer.                                                                                                                                 |
| `indexCount?`                   | `number`                                                                                 | Number of indices to draw. Takes precedence over `vertexCount`. If you omit both counts, the model uses the full index buffer.                         |
| `attributes?`                   | `Record<string, Buffer \| DynamicBuffer>`                                                | Buffer-valued attributes.                                                                                                                              |
| `constantAttributes?`           | `Record<string, TypedArray>`                                                             | WebGL only. Use `GPUConstant` in `attributeVectors` for both backends.                                                                                 |
| `disableWarnings?`              | `boolean`                                                                                | Suppress warnings for unused attributes and bindings.                                                                                                  |
| `varyings?`                     | `string[]`                                                                               | WebGL transform-feedback varyings.                                                                                                                     |
| `transformFeedback?`            | `TransformFeedback`                                                                      | Optional transform feedback object.                                                                                                                    |
| `debugShaders?`                 | `'never' \| 'errors' \| 'warnings' \| 'always'`                                          | Debug shader output policy.                                                                                                                            |
| `pipelineFactory?`              | `PipelineFactory`                                                                        | Factory from `@luma.gl/core` used to create cached pipelines.                                                                                          |
| `shaderFactory?`                | `ShaderFactory`                                                                          | Factory from `@luma.gl/core` used to create cached shaders.                                                                                            |
| `shaderAssembler?`              | `ShaderAssembler`                                                                        | Shader assembler override.                                                                                                                             |

`ModelProps` also includes the standard [`RenderPipelineProps`](https://luma.gl/next/docs/packages/core/api/resources/render-pipeline.md), except that `bindings`, `vs`, and `fs` are specialized for engine usage.

## Properties[​](#properties "Direct link to Properties")

### `id`, `device`[​](#id-device "Direct link to id-device")

Application-provided identifier and owning device.

### `source`, `vs`, `fs`[​](#source-vs-fs "Direct link to source-vs-fs")

The assembled WGSL source or the GLSL stage sources used to create the current pipeline.

### `pipelineFactory`, `shaderFactory`[​](#pipelinefactory-shaderfactory "Direct link to pipelinefactory-shaderfactory")

Factories from `@luma.gl/core` used to reuse cached pipelines and shaders.

### `parameters`, `topology`, `bufferLayout`[​](#parameters-topology-bufferlayout "Direct link to parameters-topology-bufferlayout")

Current pipeline parameters and geometry layout.

### `isInstanced`, `instanceCount`, `vertexCount`[​](#isinstanced-instancecount-vertexcount "Direct link to isinstanced-instancecount-vertexcount")

Draw-count state for the model.

### `indexBuffer`, `bufferAttributes`, `constantAttributes`[​](#indexbuffer-bufferattributes-constantattributes "Direct link to indexbuffer-bufferattributes-constantattributes")

`indexBuffer` identifies the current index buffer. The two attribute maps do not track all changes to the vertex array.

### `sourceGeometry`, `material`[​](#sourcegeometry-material "Direct link to sourcegeometry-material")

The geometry source and the current material.

### `bindings`[​](#bindings "Direct link to bindings")

Current binding map, including `DynamicBuffer` instances that may replace their backing buffer and `TextureBindingSource` instances such as `DynamicTexture` and `VideoTexture` that resolve to concrete texture bindings during draw preparation.

### `vertexArray`[​](#vertexarray "Direct link to vertexarray")

Underlying vertex array object used to track attribute bindings.

### `transformFeedback`[​](#transformfeedback "Direct link to transformfeedback")

Optional WebGL transform-feedback object.

### `pipeline`[​](#pipeline "Direct link to pipeline")

Current render pipeline.

### `shaderInputs`[​](#shaderinputs "Direct link to shaderinputs")

Active `ShaderInputs` manager.

### `userData`[​](#userdata "Direct link to userdata")

Application-owned metadata attached to the model.

## Methods[​](#methods "Direct link to Methods")

### `constructor(device: Device, props: ModelProps)`[​](#constructordevice-device-props-modelprops "Direct link to constructordevice-device-props-modelprops")

Creates a render model for one device.

### `Model.createAsync(device: Device, props: ModelProps): Promise<Model>`[​](#modelcreateasyncdevice-device-props-modelprops-promisemodel "Direct link to modelcreateasyncdevice-device-props-modelprops-promisemodel")

Creates the model through the device's asynchronous render-pipeline path and resolves after its pipeline and vertex array are ready. Use `Promise.all()` to prepare independent models together. WebGL uses [parallel link polling](https://luma.gl/next/docs/packages/core/api/device.md#createrenderpipelineasync) when available. WebGPU uses native asynchronous pipeline creation. The `new Model(...)` constructor and later draw-time pipeline changes remain synchronous.

### `destroy(): void`[​](#destroy-void "Direct link to destroy-void")

Releases references to cached pipelines and shaders. Destroys the uniform store and resources that the model owns. The model borrows the buffers and vectors that you supply. Release them separately.

A scope-owned model also supports [scoped cleanup](https://luma.gl/next/docs/packages/core/api/device.md#scoped-cleanup).

### `needsRedraw(): false | string`[​](#needsredraw-false--string "Direct link to needsredraw-false--string")

Returns the current redraw reason and clears the internal redraw flag.

### `setNeedsRedraw(reason: string): void`[​](#setneedsredrawreason-string-void "Direct link to setneedsredrawreason-string-void")

Marks the model as needing redraw.

### `predraw(commandEncoder: CommandEncoder): void`[​](#predrawcommandencoder-commandencoder-void "Direct link to predrawcommandencoder-commandencoder-void")

Updates shader inputs and rebuilds the pipeline if necessary. Call this method before the pass to record uniform uploads on the specified encoder.

### `draw(renderPass: RenderPass, options?: ModelDrawOptions): boolean`[​](#drawrenderpass-renderpass-options-modeldrawoptions-boolean "Direct link to drawrenderpass-renderpass-options-modeldrawoptions-boolean")

Draws once into the supplied render pass. The model selects its pipeline, bindings, and vertex array on that pass before issuing the draw. Returns `false` when required resources, such as unresolved texture binding sources, are not ready yet.

`options.renderPassParameters` accepts dynamic state such as viewport, scissor rectangle, blend constant, and stencil reference. The prior pass state is restored even when drawing throws or resources are unavailable.

`options.pipelineParameters` accepts fixed overrides such as blend enable and culling, applied over the model's effective parameters. WebGPU selects a pipeline variant. For WebGPU point and line models, pipeline selection omits depth bias, slope scale, and clamp. WebGL applies the overrides as draw state. Both options apply across all of the draw's internal batches.

Dynamic overrides cannot be recorded into a render bundle. Set them on the executing render pass instead. Native-handle parameter mutations bypass luma's state tracking.

### `drawCommand(renderPass, commands, commandIndex = 0, options?: ModelDrawOptions): boolean`[​](#drawcommandrenderpass-commands-commandindex--0-options-modeldrawoptions-boolean "Direct link to drawcommandrenderpass-commands-commandindex--0-options-modeldrawoptions-boolean")

Draw one record from a borrowed [DrawCommandBuffer](https://luma.gl/next/docs/packages/graph/gpu-primitives/draw-command-buffer.md). Pass a record index. The model checks the indexed or non-indexed layout and resolves the byte offset. One record drives one physical batch. The instance count can come directly from a [GPU row selection](https://luma.gl/next/docs/packages/graph/gpu-primitives/gpu-visibility-workflow.md#share-a-row-selection).

For graph-managed passes, supply `indirect: commands.importToGraph(graph).getCommand(0)` in the node's `GPURenderInputs` and use `Model.createRenderExecutable`. This declares indirect access to the command buffer and resolves the current buffer during encoding.

### `drawIndirect(renderPass, buffer, byteOffset = 0, options?: ModelDrawOptions): boolean`[​](#drawindirectrenderpass-buffer-byteoffset--0-options-modeldrawoptions-boolean "Direct link to drawindirectrenderpass-buffer-byteoffset--0-options-modeldrawoptions-boolean")

Records one WebGPU draw using the model's pipeline and bindings. Supply a caller-owned `Buffer.INDIRECT` buffer and a four-byte-aligned byte offset. A model with an index buffer reads five words (index count, instance count, first index, signed base vertex, first instance). Other models read four (vertex count, instance count, first vertex, first instance). The producer writes the complete record before the render pass. A later `draw()` uses the model's regular counts. Each indirect draw supports a single physical vector batch. The optional draw options scope pipeline and render-pass overrides to the recorded draw. Pass `0` as the byte offset when the record starts at the beginning of the buffer.

Inside a command graph render node, declare the record as an `indirect` buffer read and pass the resolved buffer to `model.drawIndirect(renderPass, getBuffer(record), byteOffset)`.

### `setGeometry(geometry: GPUVectorGeometry | Geometry | GPUGeometry | null): void`[​](#setgeometrygeometry-gpuvectorgeometry--geometry--gpugeometry--null-void "Direct link to setgeometrygeometry-gpuvectorgeometry--geometry--gpugeometry--null-void")

Replaces the geometry source. `Model` adopts GPU geometry with an undefined owner and releases its previously owned geometry. An existing owner or explicit `null` keeps the new geometry borrowed. CPU geometry is uploaded into model-owned storage.

### `setTopology(topology: PrimitiveTopology): void`[​](#settopologytopology-primitivetopology-void "Direct link to settopologytopology-primitivetopology-void")

Updates the primitive topology.

### `setBufferLayout(bufferLayout: BufferLayout[]): void`[​](#setbufferlayoutbufferlayout-bufferlayout-void "Direct link to setbufferlayoutbufferlayout-bufferlayout-void")

Replaces the buffer layout and marks the pipeline dirty.

### `setParameters(parameters: RenderPipelineParameters): void`[​](#setparametersparameters-renderpipelineparameters-void "Direct link to setparametersparameters-renderpipelineparameters-void")

Replaces the pipeline parameters. On WebGPU, where parameters are part of the render pipeline, this marks the pipeline dirty when the parameters change. On WebGL the model keeps its pipeline and passes its parameters to each draw call, so `model.pipeline.props.parameters` keeps the parameters the retained pipeline was created with.

### `setInstanceCount(instanceCount: number): void`[​](#setinstancecountinstancecount-number-void "Direct link to setinstancecountinstancecount-number-void")

Updates the instance count.

### `setVertexCount(vertexCount: number): void`[​](#setvertexcountvertexcount-number-void "Direct link to setvertexcountvertexcount-number-void")

Updates the vertex count. For indexed models without an explicit index count, this also limits the number of indices drawn.

### `setIndexCount(indexCount: number | undefined): void`[​](#setindexcountindexcount-number--undefined-void "Direct link to setindexcountindexcount-number--undefined-void")

Updates the indexed draw count. An explicit index count takes precedence over the vertex count.

### `setShaderInputs(shaderInputs: ShaderInputs): void`[​](#setshaderinputsshaderinputs-shaderinputs-void "Direct link to setshaderinputsshaderinputs-shaderinputs-void")

Replaces the current `ShaderInputs` instance.

### `updateShaderInputs(commandEncoder?: CommandEncoder): void`[​](#updateshaderinputscommandencoder-commandencoder-void "Direct link to updateshaderinputscommandencoder-commandencoder-void")

Flushes current `ShaderInputs` values into the model's internal uniform store and bindings. On WebGPU, pass the same `CommandEncoder` that will later open the render pass when uploads must be ordered with subsequent draws.

### `setBindings(bindings: Record<string, Binding | DynamicBuffer | DynamicBufferRange | TextureBindingSource>): void`[​](#setbindingsbindings-recordstring-binding--dynamicbuffer--dynamicbufferrange--texturebindingsource-void "Direct link to setbindingsbindings-recordstring-binding--dynamicbuffer--dynamicbufferrange--texturebindingsource-void")

The constructor adopts direct texture bindings whose owner is undefined. Later calls to `setBindings()` borrow their inputs and preserve each resource’s owner.

Updates the specified bindings. Other bindings keep their values.

### `setTransformFeedback(transformFeedback: TransformFeedback | null): void`[​](#settransformfeedbacktransformfeedback-transformfeedback--null-void "Direct link to settransformfeedbacktransformfeedback-transformfeedback--null-void")

Attaches or removes a transform-feedback object.

### `setIndexBuffer(indexBuffer: Buffer | DynamicBuffer | null): void`[​](#setindexbufferindexbuffer-buffer--dynamicbuffer--null-void "Direct link to setindexbufferindexbuffer-buffer--dynamicbuffer--null-void")

Replaces the index buffer.

### `setAttributes(buffers: Record<string, Buffer | DynamicBuffer>, options?): void`[​](#setattributesbuffers-recordstring-buffer--dynamicbuffer-options-void "Direct link to setattributesbuffers-recordstring-buffer--dynamicbuffer-options-void")

Sets buffer-valued attributes.

* `options.disableWarnings` suppresses warnings for buffers without a matching layout or attribute.
* `options.byteOffsets` maps buffer names to the byte offset where their vertex data starts. Buffers without an entry are bound at offset `0`. Use this for views into a shared buffer. The buffer layout and render pipeline do not change.

### `setConstantAttributes(attributes: Record<string, TypedArray>, options?): void`[​](#setconstantattributesattributes-recordstring-typedarray-options-void "Direct link to setconstantattributesattributes-recordstring-typedarray-options-void")

Sets WebGL constant attributes. For WebGPU, use `setAttributeVectors()` with a `GPUConstant`.

### `setMaterial(material: Material | null): void`[​](#setmaterialmaterial-material--null-void "Direct link to setmaterialmaterial-material--null-void")

Sets or removes the material and requests a redraw.

### `setDrawOffsets({firstVertex, firstIndex}): void`[​](#setdrawoffsetsfirstvertex-firstindex-void "Direct link to setdrawoffsetsfirstvertex-firstindex-void")

Sets both start offsets. Use `0` for the unused offset. See `ModelProps` for the units on each backend.

### `getBindingDebugTable()`[​](#getbindingdebugtable "Direct link to getbindingdebugtable")

Returns the WGSL binding table for shader diagnostics. For GLSL, the table is empty.

### `setGeometryVectors(vectors, bufferLayouts?)`[​](#setgeometryvectorsvectors-bufferlayouts "Direct link to setgeometryvectorsvectors-bufferlayouts")

Replaces the geometry columns. Omit the layouts to get the formats, strides, and offsets from the vectors.

### `setAttributeVectors(vectors, bufferLayouts?)`[​](#setattributevectorsvectors-bufferlayouts "Direct link to setattributevectorsvectors-bufferlayouts")

Replaces the additional attributes and keeps the geometry. Supply all the additional attributes that you want to keep.

### `setGPUAttributes(vectors, bufferLayouts)`[​](#setgpuattributesvectors-bufferlayouts "Direct link to setgpuattributesvectors-bufferlayouts")

Applies explicit layouts to additional vectors and constants. Use this method for packed data.

### `setIndexVector(vector)`[​](#setindexvectorvector "Direct link to setindexvectorvector")

Sets a contiguous index vector. Use `uint16` or `uint32`. WebGL also accepts `uint8`.

### `setGPUVectors(vectors, options?)`[​](#setgpuvectorsvectors-options "Direct link to setgpuvectorsvectors-options")

Binds vectors to matching buffer layouts and keeps their byte offsets. Each vector can have at most one chunk.

### `drawBatches(renderPass, {vectors, onBatch}, options?)`[​](#drawbatchesrenderpass-vectors-onbatch-options "Direct link to drawbatchesrenderpass-vectors-onbatch-options")

Draws one batch for each set of matching chunks. Configure the layouts and initial bindings first. Use `onBatch` to set [per-batch uniforms](#per-batch-uniforms).

## Remarks[​](#remarks "Direct link to Remarks")

* `Model` integrates with [`ShaderInputs`](https://luma.gl/next/docs/packages/engine/api/shader-inputs.md), [`PipelineFactory`](https://luma.gl/next/docs/packages/core/api/pipeline-factory.md), and [`ShaderFactory`](https://luma.gl/next/docs/packages/core/api/shader-factory.md) by default.
* `DynamicBuffer` attributes, index buffers, and bindings are resolved before drawing so resized buffers are rebound automatically.
* `DynamicTexture` and `VideoTexture` bindings are supported directly. `Model.draw()` defers rendering until texture binding sources are ready.

### Draw count inference and independent lengths[​](#draw-count-inference-and-independent-lengths "Direct link to Draw count inference and independent lengths")

`inferDrawCount` accepts `'instance'`, `'vertex'`, or `'no'` and defaults to `'no'`. It selects the count updated from vector lengths (or each batch's row count), preserving the other count. `'no'` preserves both caller-supplied counts.

`enforceMatchingVectorLengths` defaults to `true`. Set it to `false` together with `inferDrawCount: 'no'` to bind attributes with independent lengths and single physical chunks. Layout and buffer validation still apply. `drawBatches()` always requires matching lengths and chunk boundaries.

## GPUVectorModel base[​](#gpuvectormodel-base "Direct link to GPUVectorModel base")

`Model` extends `GPUVectorModel`. Import both classes and `GPUVectorGeometry` from `@luma.gl/engine/api`. Import `GPUData`, `GPUVector`, and `GPUConstant` from `@luma.gl/graph/api`. The base class manages shaders, uniforms, bindings, and draws. `Model` adds CPU geometry, `GPUGeometry`, and materials. `BufferTransform` and `TextureTransform` use the base class directly. `TableTransform` inherits from `BufferTransform`.

## GPU vector geometry and attributes[​](#gpu-vector-geometry-and-attributes "Direct link to GPU vector geometry and attributes")

`GPUVectorGeometry` groups vertex columns, topology, and an optional index vector. Use `setGeometry()` to change all three together. Additional vectors use the instance step mode for instanced models and the vertex step mode for other models. A constant supplies one value for all rows. It does not set the draw count.

Within each vector input group, inferred constants share one model-owned, zero-stride vertex buffer on WebGPU. WebGL continues to use constant attribute values. Inferred vector views share one layout when every corresponding chunk uses the same buffer, stride, and relative attribute offsets within a row. This recognizes existing interleaved storage without copying it. Separate column allocations remain separate bindings. Layout inference does not interleave or concatenate their data to fit device limits.

Explicit layouts and layouts carried by packed vectors remain authoritative and are not consolidated. Geometry and supplemental attribute groups are consolidated independently.

Geometry vectors must share logical length and chunk boundaries, as must supplemental attribute vectors. Non-instanced models require both groups to share their batch structure. `draw()` renders matching batches together for non-instanced models. Instanced models draw each geometry batch with each instance-stepped attribute batch. Supplemental vertex inputs share the geometry batch structure. Buffer layouts and model draw counts are restored after batched rendering. Indices remain a single contiguous stream shared by geometry batches.

`validateGPUVectorBatchStructure(vectors)`, exported from `@luma.gl/engine/api`, validates row counts, chunk counts, and per-chunk row counts. It accepts a named map or array of vectors, ignores constants and undefined entries, and neither modifies nor repacks input storage.

### Per-batch uniforms[​](#per-batch-uniforms "Direct link to Per-batch uniforms")

`drawBatches()` calls `onBatch` before each draw. The callback receives the first row number (`rowIndexOffset`) and the number of rows (`rowCount`) for the current chunk. For example, use `model.shaderInputs.setProps({picking: {indexOffset: rowIndexOffset}})` with a picking module.

WebGL updates uniforms immediately. WebGPU uses a separate range in one uniform buffer for each block and batch. Each range starts at a multiple of `minUniformBufferOffsetAlignment`. The model increases the buffer size as necessary and releases the buffer when you destroy the model.

**Submit the commands before you call `drawBatches()` again on the same model.** The next call can overwrite the uniform values or replace the buffer. Keep the model available while pending commands or render bundles use its buffers. Record the bundles again if their buffer references change.

The callback's shader input values stay set. The model restores temporary bindings, attributes, draw counts, and draw overrides even if the callback throws. The third argument accepts the same `ModelDrawOptions` as `draw()`. The overrides apply to all batches and callbacks.

### `ArrowPolygonRenderer.draw()`[​](#arrowpolygonrendererdraw "Direct link to arrowpolygonrendererdraw")

Pass the viewport aspect ratio and any optional `ModelDrawOptions` fields in one object. Overrides apply across all polygon batches in the current call. A separate `renderer.pick()` call uses its own picking configuration.
