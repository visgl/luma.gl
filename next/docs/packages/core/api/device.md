# Device

The `Device` class manages the application's connection with the GPU, providing methods to:

* create GPU resources
* query the capabilities of the GPU
* detect GPU error conditions.

A `Device` instance is created through the `luma.createDevice(...)` method. Note that the actual `Device` returned by `luma.createDevice()` will be either a `WebGLDevice` wrapping a WebGL context or a `WebGPUDevice` wrapping a WebGPU device based on what the run-time environment supports.

The `Device` API is intentionally designed to be similar to the WebGPU [`GPUDevice`](https://www.w3.org/TR/webgpu/#gpu-device) class API with changes to enable a WebGL2 implementation.

## Usage[​](#usage "Direct link to Usage")

Create a WebGL 2 device and a default canvas. For automatic backend selection, see [luma.createDevice()](https://luma.gl/next/docs/packages/core/api/luma.md#lumacreatedevice).

```
import {luma} from '@luma.gl/core/api';

import {webgl2Adapter} from '@luma.gl/core/webgl';



const device = await luma.createDevice({

  type: 'webgl',

  adapters: [webgl2Adapter],

  createCanvasContext: true

});
```

### Attach to a WebGL 2 context[​](#attach-to-a-webgl-2-context "Direct link to Attach to a WebGL 2 context")

If another library created the context, pass it to `luma.attachDevice()`. This example creates the context directly. The application keeps ownership of the context.

```
import {luma} from '@luma.gl/core/api';

import {webgl2Adapter} from '@luma.gl/core/webgl';



const canvas = document.createElement('canvas');

document.body.append(canvas);

const gl = canvas.getContext('webgl2');

if (!gl) {

  throw new Error('WebGL 2 is unavailable');

}

const device = await luma.attachDevice(gl, {adapters: [webgl2Adapter]});
```

### Detect device loss[​](#detect-device-loss "Direct link to Detect device loss")

Use the device from either example. Stop rendering if `device.isLost` is true. To get the reason for a loss, register a callback on `device.lost`.

```
void device.lost.then(({message}) => {

  console.error('Device lost', message);

});
```

### Request WebGPU limits[​](#request-webgpu-limits "Direct link to Request WebGPU limits")

Device creation fails if the adapter cannot supply a required limit. This example requests a maximum of 10 storage buffers per shader stage.

```
import {luma} from '@luma.gl/core/api';

import {webgpuAdapter} from '@luma.gl/core/webgpu';



const device = await luma.createDevice({

  type: 'webgpu',

  adapters: [webgpuAdapter],

  requiredLimits: {maxStorageBuffersPerShaderStage: 10}

});
```

## Types[​](#types "Direct link to Types")

### `DeviceProps`[​](#deviceprops "Direct link to deviceprops")

tip

Pass [`CanvasContextProps`](https://luma.gl/next/docs/packages/core/api/canvas-context.md#canvascontextprops) in `createCanvasContext` to configure the default canvas.

Specifies props to use when luma creates the device.

| Property                                                       | Default                                                                                                                     | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id?: string`                                                  | `null`                                                                                                                      | Optional string id, mainly intended for debugging.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `createCanvasContext?: CanvasContextProps` \| `true`           | `undefined`                                                                                                                 | Create a default `CanvasContext` for the new `Device`. `true` creates a context with default props.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `powerPreference?: string`                                     | `'default'`                                                                                                                 | `'default' \| 'high-performance' \| 'low-power'` for WebGL and WebGPU. WebGPU omits the adapter hint for `default`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `featureLevel?: WebGPUFeatureLevel`                            | `'core'`                                                                                                                    | Requests a [WebGPU feature level](https://luma.gl/next/docs/packages/core/webgpu.md#feature-levels). Read `device.info.featureLevel` for the effective level. WebGL and null devices ignore this prop.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `requiredFeatures?: readonly DeviceFeature[]`                  | `[]`                                                                                                                        | Features that must be available on the created device. Creation rejects with any missing features.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `disabledFeatures?: readonly DeviceFeature[]`                  | `[]`                                                                                                                        | Exclude features from [device.features](https://luma.gl/next/docs/packages/core/api/device-features.md). Takes precedence over optional requests. Requiring a disabled feature causes device creation to fail.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `optionalFeatures?: readonly DeviceFeature[]`                  | `[]`                                                                                                                        | Features to enable when the selected backend supports them. Unsupported entries are ignored. For GPU profiling, request `'timestamp-query'` and check `device.features.has('timestamp-query')` before using it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `requiredLimits?: Partial<Record<keyof DeviceLimits, number>>` | `undefined`                                                                                                                 | WebGPU device limits to request, using the same names as `device.limits`. The device gets exactly the requested value when it is better than the WebGPU spec default (for example above the default 8 `maxStorageBuffersPerShaderStage`), which lets a high-end development GPU enforce the limits the application targets. Values worse than the spec default are raised to the default, so this cannot make a device stricter than the spec defaults. Values the adapter cannot provide, and limit names the browser does not support, make device creation fail. Explicit values override the limits requested by `core-max` and `compatibility-max`. Ignored by `attach()`, which wraps an existing device, and by WebGL and null devices. |
| `xrCompatible?: boolean`                                       | `false`                                                                                                                     | Request a WebGPU adapter that can present frames to a WebXR session. Standard adapter requests remain unchanged unless this is enabled.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `failIfMajorPerformanceCaveat?: boolean`                       | `false`                                                                                                                     | Fail device creation if only a low-performance or software GPU is available.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `webgl?: WebGLContextAttributes`                               | [`WebGLContextAttributes`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext#contextattributes) | Attributes passed on to WebGL (`canvas.getContext('webgl2', props.webgl)`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `onError?: (error: Error) => unknown`                          | `log.error()`                                                                                                               | Called if an unhandled error is generated by luma.gl.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `onResize?: (ctx: CanvasContext)`                              | `log.info(1)`                                                                                                               | Called if the size of the "device pixel content box" changes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `onPositionChange?: (ctx: CanvasContext) => unknown`           | `log.info(1)`                                                                                                               | Called if the canvas position changes. Requires `CanvasContextProps.trackPosition` to be enabled.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `onVisibilityChange?: (ctx: CanvasContext)`                    | `log.info(1)`                                                                                                               | Called if the visibility of the canvas changes (window is closed or occluded).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `onDevicePixelRatioChange?: (ctx: CanvasContext)`              | `log.info(1)`                                                                                                               | Called if the DPR changes (perhaps by moving the window to another screen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `debug?`: `boolean`                                            | Depends on the environment                                                                                                  | Enables extra checks such as waiting for shader compilation or framebuffer completion and throwing exceptions on WebGL API errors. On WebGPU, debug mode also requests `'timestamp-query'` when the adapter supports it, including when debug mode is enabled by default. Set `debug: false` to disable debug mode explicitly.                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `debugShaders?`: `'errors' 'warnings' 'always' 'never'`        | `'error'`                                                                                                                   | Display shader source code with inline errors in the canvas.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `debugFramebuffers?: boolean`                                  | `false`                                                                                                                     | Show small copy of the contents of updated Framebuffers in the canvas.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `debugFactories?: boolean`                                     | `false`                                                                                                                     | Log pipeline-factory cache create/reuse/release activity.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `debugWebGL?: boolean`                                         | `false`                                                                                                                     | traces WebGL API calls to the console (via Khronos WebGLDeveloperTools).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `debugSpectorJS?: boolean`                                     | `false`                                                                                                                     | Initialize the SpectorJS WebGL debugger.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `debugSpectorJSUrl?: string`                                   | CDN url                                                                                                                     | SpectorJS URL. Override if different SpectorJS version is desired (or if CDN is down).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

tip

Learn more GPU debugging in our [Debugging](https://luma.gl/next/docs/developer-guide/debugging.md) guide.

#### Internal caching props[​](#internal-caching-props "Direct link to Internal caching props")

These props are primarily intended for internal tuning and testing of factory-managed resource reuse.

| Property                      | Default | Description                                                                                                                                                                                                                                                                           |
| ----------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `_cacheShaders?: boolean`     | `true`  | Enable shader caching through [`ShaderFactory`](https://luma.gl/next/docs/packages/core/api/shader-factory.md).                                                                                                                                                                  |
| `_destroyShaders?: boolean`   | `false` | Destroy cached shaders when their factory reference count reaches zero. Keep this `false` by default so repeated create/destroy cycles can still hit the shader cache; enable it when an application creates very large numbers of distinct shaders and needs eviction.               |
| `_cachePipelines?: boolean`   | `true`  | Enable [`PipelineFactory`](https://luma.gl/next/docs/packages/core/api/pipeline-factory.md) wrapper caching.                                                                                                                                                                     |
| `_sharePipelines?: boolean`   | `true`  | When pipeline caching is enabled, allow compatible WebGL render-pipeline wrappers to share a linked `WebGLProgram`. See [`PipelineFactory`](https://luma.gl/next/docs/packages/core/api/pipeline-factory.md) for the distinction between wrapper reuse and shared-program reuse. |
| `_destroyPipelines?: boolean` | `false` | Destroy cached pipelines when their factory reference count reaches zero. Keep this `false` by default so repeated create/destroy cycles can still hit the pipeline cache; enable it when an application creates very large numbers of distinct pipelines and needs eviction.         |

#### WebGLContextAttributes[​](#webglcontextattributes "Direct link to WebGLContextAttributes")

For detailed control over WebGL context can specify what [`WebGLContextAttributes`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/getContext#contextattributes) to use if luma creates the WebGL context.

| `WebGLContextAttributes`                 | Default | Description                                                                                                                                                                |
| ---------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `webgl.preserveDrawingBuffers?: boolean` | `true`  | Default render target buffers will preserve their values until overwritten. Useful for screen capture.                                                                     |
| `webgl.alpha?: boolean`                  | `true`  | Default render target has an alpha buffer.                                                                                                                                 |
| `webgl.antialias?: boolean`              | `true`  | Best-effort request to antialias the WebGL default drawing buffer. See [Antialiasing and Multisampling](https://luma.gl/next/docs/api-guide/gpu/gpu-antialiasing.md). |
| `webgl.depth?: boolean`                  | `true`  | Default render target has a depth buffer of at least `16` bits.                                                                                                            |
| `webgl.premultipliedAlpha?: boolean`     | `true`  | The page compositor will assume the drawing buffer contains colors with pre-multiplied alpha.                                                                              |
| `webgl.stencil?: boolean`                | `false` | Default render target has a stencil buffer of at least `8` bits.                                                                                                           |
| `webgl.desynchronized?: boolean`         | `false` | Hint to reduce latency by desynchronizing the canvas paint cycle from the event loop (WebGL).                                                                              |
| `webgl.failIfMajorPerformanceCaveat?`    | `false` | Do not create a Device if the system performance is low (WebGL).                                                                                                           |

Note that luma.gl v9.1 and onwards set `webgl.preserveDrawingBuffers` to `true` by default. This can be disabled for some memory savings and a minor performance boost on resource limited devices, such as mobile phones, at the cost of not being able to take screenshots or render to screen without clearing.

## Fields[​](#fields "Direct link to Fields")

### id[​](#id "Direct link to id")

```
readonly id: string
```

A string identifier, for debug purposes.

### statsManager[​](#statsmanager "Direct link to statsManager")

```
statsManager: StatsManager;
```

Provides access to bags of stats containing information about resource usage and performance of the device.

### props[​](#props "Direct link to props")

```
props: Required<DeviceProps>;
```

A readonly copy of the props that were used to create this device.

### userData[​](#userdata "Direct link to userData")

```
userData: Record<string, any>;
```

Reserved for the application.

### info[​](#info "Direct link to info")

```
info: DeviceInfo;
```

Information about the device (vendor, versions etc).

Get debug information about the device:

| Field                    | Type                                      | Description                                           |
| ------------------------ | ----------------------------------------- | ----------------------------------------------------- |
| `vendor`                 | `string`                                  | GPU vendor (unmasked if possible)                     |
| `renderer`               | `string`                                  | Renderer (unmasked if possible)                       |
| `version`                | `string`                                  | WebGL version                                         |
| `gpu`                    | `string`                                  | GPU name                                              |
| `gpuBackend?`            | `string`                                  | `'angle' \| 'metal' \| 'unknown'`                     |
| `featureLevel?`          | `'core' \| 'core-max' \| 'compatibility'` | Effective WebGPU feature level.                       |
| `subgroupMinSize?`       | `number`                                  | Minimum subgroup size reported by the WebGPU adapter. |
| `subgroupMaxSize?`       | `number`                                  | Maximum subgroup size reported by the WebGPU adapter. |
| `shadingLanguage`        | `string`                                  | shading language (`'glsl' \| 'wgsl'`)                 |
| `shadingLanguageVersion` | `number`                                  | shading language version                              |

Remarks:

* Shading language version is the highest supported version of the device's shading language.
* Version numbers are calculated as: `<major version> * 100 + <minor version> * 10 + <patch version>`.
* The WGSL version is always `100`
* The GLSL version is always `300` (WebGL2).
* Sometimes a vendor provides multiple backends (e.g. Apple ANGLE vs Apple Metal)
* WebGPU Devices currently do not provide much information due to limitations in the WebGPU API.
* WebGL Devices can usually provide rich information (through the `WEBGL_debug_renderer_info` extension).
* Use `device.info.featureLevel === 'compatibility'` to detect a WebGPU compatibility-mode device. A request for `'compatibility'` can report `'core'` when the browser creates a device with `core-features-and-limits`.

### features[​](#features "Direct link to features")

```
readonly features: DeviceFeatures;
```

Check `device.features.has(name)` before using an optional capability. Iterate over `device.features` to list enabled capabilities. Both operations omit disabled features.

### wgslLanguageFeatures[​](#wgsllanguagefeatures "Direct link to wgslLanguageFeatures")

```
readonly wgslLanguageFeatures: ReadonlySet<string>;
```

WGSL language extensions exposed by the browser. Unlike `device.features`, these extensions are discovered dynamically and are not requested during device creation. Non-WebGPU devices expose an empty set.

### limits[​](#limits "Direct link to limits")

```
limits: DeviceLimits;
```

An object with various device limits. WebGPU style.

### isTextureFormatSupported[​](#istextureformatsupported "Direct link to isTextureFormatSupported")

```
isTextureFormatSupported(format: TextureFormat): boolean
```

Check if device supports a specific texture format (creation and `nearest` sampling).

### isTextureFormatFilterable[​](#istextureformatfilterable "Direct link to isTextureFormatFilterable")

```
isTextureFormatFilterable(format: TextureFormat): boolean
```

Check if linear filtering (sampler interpolation) is supported for a specific texture format.

### isTextureFormatRenderable[​](#istextureformatrenderable "Direct link to isTextureFormatRenderable")

```
isTextureFormatRenderable(format: TextureFormat): boolean
```

Check if device supports rendering to a specific texture format.

### isLost[​](#islost "Direct link to isLost")

```
isLost: boolean;
```

True if the device is already lost (GPU is disconnected).

### lost[​](#lost "Direct link to lost")

```
lost: Promise<DeviceLostInfo>;
```

Promise that resolves when the underlying device is lost. `reason` is `'destroyed'` for an application-initiated loss and `'unknown'` for every unexpected or platform-initiated loss. `message` is implementation-defined diagnostic text and must not be parsed by applications.

info

GPU disconnections normally happen when the computer goes to sleep but it can also happen when too many applications use the GPU, too many `Device` instances are created etc.

info

Recovering from a lost GPU device is typically challenging as all GPU resources need to be recreated. For applications that auto-save state, it may be better to simply reload the page or ask the user to reload the page.

### canvasContext[​](#canvascontext "Direct link to canvasContext")

```
canvasContext?: CanvasContext
```

Returns the default [`CanvasContext`](https://luma.gl/next/docs/packages/core/api/canvas-context.md).

Note that a WebGPU `Device` may not have a canvas context.

## Methods[​](#methods "Direct link to Methods")

### constructor[​](#constructor "Direct link to constructor")

info

`Device` is an abstract class and the constructor should not be called directly. Use the static `Device.create()` method to create classes.

### destroy()[​](#destroy "Direct link to destroy()")

Releases resources associated with this `Device`.

info

Calling `device.destroy()` releases GPU resources immediately on WebGPU. On WebGL it will not immediately release GPU resources. The WebGL API does not provide a context destroy function, instead relying on garbage collection to eventually release the resources.

caution

Interaction between `Device.destroy()`, `Device.lost` and `Device.isLost` is implementation-dependent. The application should not assume that destroying a device triggers a device loss, or that the `lost` promise is resolved before any API errors are triggered by access to the destroyed device.

### Scoped cleanup[​](#scoped-cleanup "Direct link to Scoped cleanup")

For applications using JavaScript explicit resource management, `using` calls `destroy()` at scope exit. On a device, `await using` waits for previously submitted GPU work before teardown. Submit commands explicitly and keep any resources needed through completion alive during the wait. Disposal runs in reverse declaration order.

Buffers, textures, and other core resources also support scoped cleanup. Render and compute passes call `end()` at scope exit.

Runtimes without native declaration syntax require transpilation. With TypeScript 5.2 or newer, include `ESNext.Disposable` in your compiler libraries. If the runtime lacks the disposal symbols, load the `Symbol.dispose` and `Symbol.asyncDispose` polyfills before importing luma.gl.

### createCanvasContext()[​](#createcanvascontext "Direct link to createCanvasContext()")

WebGPU supportedWebGL 2 not supported

```
createCanvasContext(props?: CanvasContextProps): CanvasContext
```

Creates a new [`CanvasContext`](https://luma.gl/next/docs/packages/core/api/canvas-context.md). WebGL devices can only render into the canvas they were created with.

### createPresentationContext()[​](#createpresentationcontext "Direct link to createPresentationContext()")

From v9.3Experimental

```
createPresentationContext(props?: PresentationContextProps): PresentationContext
```

Creates a new [`PresentationContext`](https://luma.gl/next/docs/packages/core/api/presentation-context.md) for multi-canvas presentation.

Experimental

`createPresentationContext()` is experimental and may change in a future release.

info

For portable WebGL and WebGPU multi-canvas rendering, create the device with a default `CanvasContext` backed by an `OffscreenCanvas`.

info

On WebGL, all `PresentationContext` instances on a device share the device's default `CanvasContext` as the actual GPU render target, so they must be used sequentially.

### getDefaultCanvasContext()[​](#getdefaultcanvascontext "Direct link to getDefaultCanvasContext()")

```
getDefaultCanvasContext(): CanvasContext
```

* Returns the primary / default canvas context of a device.
* Throws an error if no canvas context is available (a WebGPU compute device).

In TypeScript applications this helps applications avoid having to repeatedly check if `device.canvasContext` is null, otherwise the two are equivalent.

### submit[​](#submit "Direct link to submit")

```
submit(): void
```

The application should call `device.submit()` after rendering of a frame is complete to ensure that the generated command queue is submitted to the GPU.

See [GPU Commands](https://luma.gl/next/docs/api-guide/gpu/gpu-commands.md) for when `submit()` is required, how it relates to `CommandEncoder.finish()`, and why WebGL and WebGPU differ here.

### createBuffer[​](#createbuffer "Direct link to createBuffer")

```
createBuffer(props: BufferProps): Buffer

createBuffer(data: ArrayBuffer | ArrayBufferView): Buffer
```

Creates a [`Buffer`](https://luma.gl/next/docs/packages/core/api/resources/buffer.md) used to manage memory on the GPU. See [`BufferProps`](https://luma.gl/next/docs/packages/core/api/resources/buffer.md#bufferprops) for available options.

Deduces `indexType` if usage.

### createTexture[​](#createtexture "Direct link to createTexture")

```
createTexture(props: TextureProps): Texture

createTexture(data: Promise<TextureData>): Texture
```

Creates a [`Texture`](https://luma.gl/next/docs/packages/core/api/resources/texture.md), used to manage image data memory on the GPU. See [`TextureProps`](https://luma.gl/next/docs/packages/core/api/resources/texture.md#textureprops) for available options.

### createResourceTable[​](#createresourcetable "Direct link to createResourceTable")

Experimental WebGPU support for [bindless sampling](https://github.com/gpuweb/gpuweb/blob/main/proposals/bindless.md). Request `optionalFeatures: ['sampling-resource-table']` during device creation. luma.gl also recognizes Chrome's experimental feature name. Check the enabled device feature before creating a table. Other devices should keep using bind groups.

```
if (device.features.has('sampling-resource-table')) {

  const texture = device.createTexture({width: 1, height: 1, usage: Texture.SAMPLE | Texture.COPY_DST});

  const table = device.createResourceTable({size: 1024});

  const slot = table.insert(texture.view);

  const samplerSlot = table.insert(sampler);

  // Pass the slot indices to the shader through your own material data.

  const pass = device.beginRenderPass({framebuffer, resourceTable: table});

  // Draw with a pipeline whose explicit shaderLayout sets usesResourceTable: true.

  pass.end();

  device.submit();

  // When the slots are no longer needed:

  table.remove(slot);

  table.remove(samplerSlot);

  table.destroy();

  texture.destroy();

}
```

Chromium's experimental implementation requires sample-only views. The default texture also allows rendering, so request `Texture.SAMPLE | Texture.COPY_DST` for textures that you upload and sample.

#### Initial slots[​](#initial-slots "Direct link to Initial slots")

Use `insert` when a material needs an index assigned at runtime. Use `slots` when the shader or material already defines the indices. Each index holds one `TextureView` or one `Sampler`. Several views can share one sampler index.

```
const BASE_COLOR = 0;

const LINEAR_SAMPLER = 2;

const table = device.createResourceTable({

  slots: {[BASE_COLOR]: texture.view, [LINEAR_SAMPLER]: sampler}

});

table.update(1, otherTexture.view);
```

`table.size` defaults to the highest supplied index plus one. Omitted indices are vacant. Supply a larger `size` to reserve capacity or just `size` to start empty. Initial slots borrow their resources.

#### Pass scope[​](#pass-scope "Direct link to Pass scope")

A render pass can use one resource table, selected when the pass begins. All draws in that pass share it. Start a new render pass to change tables. For compute, first check `table.supportsCompute`. Chromium's experimental Metal implementation can lose the device when dispatching with a table. luma.gl rejects that binding on recognized Metal adapters. Keep a bind group fallback.

Call `computePass.setResourceTable(table)` before dispatch. Only one table is active at a time, but you can switch tables between dispatches or clear the binding with `computePass.setResourceTable(null)`. Both kinds of pass can also use ordinary bind groups.

#### Ownership and slots[​](#ownership-and-slots "Direct link to Ownership and slots")

The size counts slots. `insert` and `update` borrow texture views and samplers, including resources available for adoption. This lets several slots or tables share an entry. Keep entries and their backing textures alive through submission. Use `table.update(slot, resource)` to fill an available slot. To reuse an occupied index, remove its entry first. The current proposal keeps that index unavailable until previously submitted GPU work completes. Use `insert` to select an available slot when the exact index does not matter. Removing a slot leaves resource ownership unchanged.

To tie a sampler's lifetime to the table, explicitly adopt it.

```
const sampler = device.createSampler({});

const slot = table.insert(table.adopt(sampler));

table.remove(slot); // The table still owns the sampler.

table.destroy(); // Also destroys the adopted sampler.
```

`table.adopt(resource)` takes ownership only when `resource.owner === undefined`. A resource with `owner: null` stays caller-managed. A resource with another owner keeps that owner. To keep an adopted resource alive beyond the table, call `table.releaseOwnershipOf(resource)` before destroying the table. Adopting a texture view does not transfer ownership of its underlying texture.

### createSampler[​](#createsampler "Direct link to createSampler")

```
createSampler(props: SamplerProps): Sampler
```

Creates a [`Sampler`](https://luma.gl/next/docs/packages/core/api/resources/sampler.md). See [`SamplerProps`](https://luma.gl/next/docs/packages/core/api/resources/sampler.md#samplerprops) for available options.

### createFramebuffer[​](#createframebuffer "Direct link to createFramebuffer")

```
createFramebuffer(props: FramebufferProps): Framebuffer
```

Creates a [`Framebuffer`](https://luma.gl/next/docs/packages/core/api/resources/framebuffer.md). See [`FramebufferProps`](https://luma.gl/next/docs/packages/core/api/resources/framebuffer.md#framebufferprops) for available options.

### createShader[​](#createshader "Direct link to createShader")

```
createShader(props: ShaderProps): Shader
```

Creates a [`Shader`](https://luma.gl/next/docs/packages/core/api/resources/shader.md). See [`ShaderProps`](https://luma.gl/next/docs/packages/core/api/resources/shader.md#shaderprops) for available options.

### createRenderPipeline[​](#createrenderpipeline "Direct link to createRenderPipeline")

```
createRenderPipeline(props: RenderPipelineProps): RenderPipeline
```

Creates a [`RenderPipeline`](https://luma.gl/next/docs/packages/core/api/resources/render-pipeline.md) (aka program). See [`RenderPipelineProps`](https://luma.gl/next/docs/packages/core/api/resources/render-pipeline.md#renderpipelineprops) for available options.

### createRenderPipelineAsync[​](#createrenderpipelineasync "Direct link to createRenderPipelineAsync")

```
createRenderPipelineAsync(props: RenderPipelineProps): Promise<RenderPipeline>
```

Resolves with a pipeline whose layout is ready to use. WebGPU uses native `GPUDevice.createRenderPipelineAsync()`. WebGL polls for completion by default when `KHR_parallel_shader_compile` is available, then validates the program and reads its layout. A link or validation failure rejects the promise.

To use the synchronous WebGL status check, pass `disabledFeatures: ['parallel-shader-compile-webgl']` to `luma.createDevice()`. The method still returns a promise, but checking link status can block. See [RenderPipeline](https://luma.gl/next/docs/packages/core/api/resources/render-pipeline.md#asynchronous-creation) for usage.

### createComputePipeline[​](#createcomputepipeline "Direct link to createComputePipeline")

WebGPU supportedWebGL 2 not supported

```
createComputePipeline(props: ComputePipelineProps): ComputePipeline
```

Creates a [`ComputePipeline`](https://luma.gl/next/docs/packages/core/api/resources/compute-pipeline.md) (aka program). See [`ComputePipelineProps`](https://luma.gl/next/docs/packages/core/api/resources/compute-pipeline.md#computepipelineprops) for available options.

### createComputePipelineAsync[​](#createcomputepipelineasync "Direct link to createComputePipelineAsync")

```
createComputePipelineAsync(props: ComputePipelineProps): Promise<ComputePipeline>
```

Creates a compute pipeline through the backend's asynchronous compilation path. Start independent calls together and await them with `Promise.all()` when minimizing WebGPU preparation latency.

### createRenderBundleEncoder[​](#createrenderbundleencoder "Direct link to createRenderBundleEncoder")

From v9.4WebGPU supportedWebGL 2 not supported

```
createRenderBundleEncoder(props?: RenderBundleEncoderProps): RenderBundleEncoder
```

Creates a reusable render command encoder. Call `finish()` on the encoder, then replay the returned bundle from a `RenderPass` with `executeBundles()`.

### createFence[​](#createfence "Direct link to createFence")

```
createFence(): Fence
```

Creates a [`Fence`](https://luma.gl/next/docs/packages/core/api/resources/fence.md) used to wait for completion of submitted GPU work. See [`FenceProps`](https://luma.gl/next/docs/packages/core/api/resources/fence.md#fenceprops) for available options.

### beginRenderPass[​](#beginrenderpass "Direct link to beginRenderPass")

```
beginRenderPass(props?: RenderPassProps): RenderPass
```

Creates a [`RenderPass`](https://luma.gl/next/docs/packages/core/api/resources/render-pass.md). See [`RenderPassProps`](https://luma.gl/next/docs/packages/core/api/resources/render-pass.md#renderpassprops) for available options.

* `props.framebuffer` If omitted, renders into the default canvas context's default framebuffer.
* See [GPU Commands](https://luma.gl/next/docs/api-guide/gpu/gpu-commands.md) for the difference between pass recording on WebGPU and best-effort immediate behavior on WebGL.

### beginComputePass[​](#begincomputepass "Direct link to beginComputePass")

WebGPU supportedWebGL 2 not supported

```
beginComputePass(props?: ComputePassProps): ComputePass
```

Creates a [`ComputePass`](https://luma.gl/next/docs/packages/core/api/resources/compute-pass.md) which can be used to bind data and run compute operations using compute pipelines. See [`ComputePassProps`](https://luma.gl/next/docs/packages/core/api/resources/compute-pass.md#computepassprops) for available options.

See [GPU Commands](https://luma.gl/next/docs/api-guide/gpu/gpu-commands.md) for how compute work is recorded and submitted.

### loseDevice[​](#losedevice "Direct link to loseDevice")

```
loseDevice(): boolean
```

Triggers device loss (see below). After this call, the `Device.lost` promise resolves with a loss reason and `Device.isLost` is set to true. For WebGL, `isLost` is set synchronously and remains true for that device even if the native context is subsequently restored. Destroy the lost device and create a new device to recover.

* Returns `true` if an actual or emulated device loss was triggered, `false` otherwise. If WebGL context loss emulation is unavailable, this method returns `false` but still marks the device lost and resolves `lost`. The underlying context remains active and can still be used.

note

The `loseDevice()` method is primarily intended for debugging of device loss handling and should not be relied upon for production code. `loseDevice()` can currently only emulate context loss on WebGL devices on platforms where the WebGL API provides the required `WEBGL_lose_context` WebGL debug extension.
