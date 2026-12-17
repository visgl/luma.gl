# RenderPipeline

[Shader](https://luma.gl/next/docs/packages/core/api/resources/shader.md)[RenderPipeline](https://luma.gl/next/docs/packages/core/api/resources/render-pipeline.md)[ComputePipeline](https://luma.gl/next/docs/packages/core/api/resources/compute-pipeline.md)[VertexArray](https://luma.gl/next/docs/packages/core/api/resources/vertex-array.md)[TransformFeedback](https://luma.gl/next/docs/packages/core/api/resources/transform-feedback.md)

A `RenderPipeline` combines a vertex shader, a fragment shader, a [`ShaderLayout`](https://luma.gl/next/docs/packages/core/api/shader-layout.md), and fixed render state into a reusable, immutable pipeline descriptor. Select it on a [`RenderPass`](https://luma.gl/next/docs/packages/core/api/resources/render-pass.md) before drawing.

**RenderPipeline**

* Creation

  Device.createRenderPipeline(), Device.createRenderPipelineAsync() or PipelineFactory

* Ownership

  Application-owned; factories may cache shared instances

* Usage

  Select on RenderPass, bind resources, then draw

* Lifecycle

  Immutable pipeline state; reuse across frames

* Backend support

  Portable with backend-compatible shaders and features

* Cost

  Pipeline creation can be expensive; never recreate it per frame

## Asynchronous creation[​](#asynchronous-creation "Direct link to Asynchronous creation")

When preparing a scene, start independent pipeline requests together so the backend can overlap work.

```
const [fill, outline] = await Promise.all([

  device.createRenderPipelineAsync({vs, fs, topology: 'triangle-list'}),

  device.createRenderPipelineAsync({vs, fs, topology: 'line-list'})

]);
```

The application owns these pipelines and calls `destroy()` on each when finished. For shared pipelines use [PipelineFactory](https://luma.gl/next/docs/packages/core/api/pipeline-factory.md) and release each acquisition.

WebGL waits for linking before it reads the shader layout. With `parallel-shader-compile-webgl` enabled, luma.gl polls for completion between turns of the event loop. Unsupported or disabled devices check status synchronously. The synchronous `createRenderPipeline()` API can block in either case. WebGPU uses its native asynchronous pipeline API.

## Deprecated pipeline-owned bindings[​](#deprecated-pipeline-owned-bindings "Direct link to Deprecated pipeline-owned bindings")

`RenderPipelineProps.bindings`, `RenderPipelineProps.bindGroups`, `pipeline.setBindings()`, and `pipeline.draw()` remain available for compatibility, but are deprecated and will be removed in the next major release. New code sets bindings and issues draws on `RenderPass`.

`bindings` is a flat `Record<string, Binding>`; `bindGroups` is grouped by bind-group index. Flat bindings are partitioned using `shaderLayout.bindings[].group`.

## Usage[​](#usage "Direct link to Usage")

```
const pipeline = device.createRenderPipeline({

  id: 'my-pipeline',

  vs,

  fs,

  shaderLayout: {

    attributes: [{name: 'positions', location: 0, type: 'vec3<f32>'}],

    bindings: [

      {name: 'frameUniforms', type: 'uniform', group: 0, location: 0},

      {name: 'lightingUniforms', type: 'uniform', group: 2, location: 0},

      {name: 'materialUniforms', type: 'uniform', group: 3, location: 0}

    ]

  }

});
```

Draw through the render pass:

```
renderPass.setPipeline(pipeline);

renderPass.setBindings({

    0: {frameUniforms},

    2: {lightingUniforms},

    3: {materialUniforms}

});

renderPass.setVertexArray(vertexArray);

renderPass.draw({vertexCount});
```

Flat bindings are also accepted:

```
renderPass.setBindings({

  frameUniforms,

  lightingUniforms,

  materialUniforms

});
```

Use one form or the other per draw call.

## `RenderPipelineProps`[​](#renderpipelineprops "Direct link to renderpipelineprops")

Important properties:

* `vs?: Shader | null`
* `fs?: Shader | null`
* `shaderLayout?: ShaderLayout | null`
* `bufferLayout?: BufferLayout[]`
* `topology?: PrimitiveTopology`
* `parameters?: RenderPipelineParameters`
* `bindings?: Bindings` (deprecated)
* `bindGroups?: BindingsByGroup` (deprecated)
* `varyings?: string[]`
* `bufferMode?: number`

### `bindings`[​](#bindings "Direct link to bindings")

Deprecated default flat bindings stored on the pipeline for compatibility paths.

### `bindGroups`[​](#bindgroups "Direct link to bindgroups")

Deprecated default grouped bindings stored on the pipeline.

## `draw()` (deprecated)[​](#draw-deprecated "Direct link to draw-deprecated")

This compatibility adapter forwards to the supplied render pass. Prefer `renderPass.setPipeline()`, `setBindings()`, `setVertexArray()`, and `draw()`. It accepts:

* `renderPass`
* `vertexArray`
* `vertexCount`
* `indexCount`
* `instanceCount`
* `bindings?: Bindings`
* `bindGroups?: BindingsByGroup`
* `parameters?: RenderPipelineParameters`
* `topology?: PrimitiveTopology`

## WebGPU vs WebGL[​](#webgpu-vs-webgl "Direct link to WebGPU vs WebGL")

WebGPU maps pass bindings to native bind groups. WebGL emulates the same pass-owned state using uniform-buffer and texture-unit bindings at draw time.

## Related Pages[​](#related-pages "Direct link to Related Pages")

* [Bind Groups and Bindings Guide](https://luma.gl/next/docs/api-guide/gpu/gpu-bindings.md)
* [Bindings](https://luma.gl/next/docs/packages/core/api/bindings.md)
* [ShaderLayout](https://luma.gl/next/docs/packages/core/api/shader-layout.md)
