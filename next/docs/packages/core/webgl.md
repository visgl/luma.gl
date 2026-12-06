# @luma.gl/core/webgl

This subpath provides the WebGL 2 adapter for the [luma.gl Core API](https://luma.gl/next/docs/packages/core.md).

## `webgl2Adapter`[​](#webgl2adapter "Direct link to webgl2adapter")

Pass `webgl2Adapter` to [`luma.createDevice()`](https://luma.gl/next/docs/packages/core/api/luma.md#createdeviceprops) to create a WebGL 2 device.

```
import {luma} from '@luma.gl/core/api';

import {webgl2Adapter} from '@luma.gl/core/webgl';



const device = await luma.createDevice({

  adapters: [webgl2Adapter],

  createCanvasContext: {width: 800, height: 600}

});
```

[Overview](https://luma.gl/next/docs/packages/core/webgl.md)[WebGPU adapter](https://luma.gl/next/docs/packages/core/webgpu.md)

### Context options[​](#context-options "Direct link to Context options")

Pass WebGL context attributes such as `antialias` and `preserveDrawingBuffer` through the `webgl` field of [CreateDeviceProps](https://luma.gl/next/docs/packages/core/api/luma.md#createdeviceprops).

## DeviceLimits[​](#devicelimits "Direct link to DeviceLimits")

The WebGL2 adapter maps these [DeviceLimits](https://luma.gl/next/docs/packages/core/api/device-limits.md) fields to `gl.getParameter()` queries. The last three rows show values supplied by luma.gl.

| Limit                              | WebGL2 source                                        |
| ---------------------------------- | ---------------------------------------------------- |
| `maxTextureDimension2D`            | `GL.MAX_TEXTURE_SIZE`                                |
| `maxTextureDimension3D`            | `GL.MAX_3D_TEXTURE_SIZE`                             |
| `maxTextureArrayLayers`            | `GL.MAX_ARRAY_TEXTURE_LAYERS`                        |
| `maxSampledTexturesPerShaderStage` | `GL.MAX_VERTEX_TEXTURE_IMAGE_UNITS`                  |
| `maxSamplersPerShaderStage`        | `GL.MAX_COMBINED_TEXTURE_IMAGE_UNITS`                |
| `maxUniformBuffersPerShaderStage`  | `GL.MAX_UNIFORM_BUFFER_BINDINGS`                     |
| `maxUniformBufferBindingSize`      | `GL.MAX_UNIFORM_BLOCK_SIZE`                          |
| `minUniformBufferOffsetAlignment`  | `GL.UNIFORM_BUFFER_OFFSET_ALIGNMENT`                 |
| `maxVertexAttributes`              | `GL.MAX_VERTEX_ATTRIBS`                              |
| `maxInterStageShaderVariables`     | `GL.MAX_VARYING_COMPONENTS`                          |
| `maxColorAttachments`              | `GL.MAX_COLOR_ATTACHMENTS`                           |
| `maxVertexBuffers`                 | `16`                                                 |
| `maxVertexBufferArrayStride`       | `2048` bytes                                         |
| `maxBufferSize`                    | `Number.MAX_SAFE_INTEGER` indicates an unknown limit |

The adapter caches parameter queries and reports `0` for unsupported limits such as storage buffers, storage textures, bind groups, and compute workgroups.

## DeviceFeatures[​](#devicefeatures "Direct link to DeviceFeatures")

Use `device.features.has(name)` to check support. These [DeviceFeatures](https://luma.gl/next/docs/packages/core/api/device-features.md) names map to browser APIs and WebGL2 extensions. A `+` means all listed requirements must be met.

### Rendering and shaders[​](#rendering-and-shaders "Direct link to Rendering and shaders")

| Feature                                    | WebGL2 requirement                          |
| ------------------------------------------ | ------------------------------------------- |
| `html-in-canvas`                           | `texElementImage2D` and HTML-in-Canvas APIs |
| `depth-clip-control`                       | `EXT_depth_clamp`                           |
| `timestamp-query`                          | `EXT_disjoint_timer_query_webgl2`           |
| `compilation-status-async-webgl`           | `KHR_parallel_shader_compile`               |
| `stencil-texturing-webgl`                  | `WEBGL_stencil_texturing`                   |
| `clip-control-webgl`                       | `EXT_clip_control`                          |
| `polygon-mode-webgl`                       | `WEBGL_polygon_mode`                        |
| `polygon-offset-clamp-webgl`               | `EXT_polygon_offset_clamp`                  |
| `provoking-vertex-webgl`                   | `WEBGL_provoking_vertex`                    |
| `shader-clip-cull-distance-webgl`          | `WEBGL_clip_cull_distance`                  |
| `shader-noperspective-interpolation-webgl` | `NV_shader_noperspective_interpolation`     |
| `shader-conservative-depth-webgl`          | `EXT_conservative_depth`                    |

### Textures and compression[​](#textures-and-compression "Direct link to Textures and compression")

| Feature                                | WebGL2 requirement                                                                                                                       |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `float32-renderable-webgl`             | `EXT_color_buffer_float`                                                                                                                 |
| `float16-renderable-webgl`             | `EXT_color_buffer_half_float`                                                                                                            |
| `rgb9e5ufloat-renderable-webgl`        | `WEBGL_render_shared_exponent`                                                                                                           |
| `snorm8-renderable-webgl`              | `EXT_render_snorm`                                                                                                                       |
| `norm16-webgl`                         | `EXT_texture_norm16`                                                                                                                     |
| `norm16-renderable-webgl`              | `norm16-webgl`                                                                                                                           |
| `snorm16-renderable-webgl`             | `norm16-webgl` + `EXT_render_snorm`                                                                                                      |
| `float32-filterable`                   | `OES_texture_float_linear`                                                                                                               |
| `float16-filterable-webgl`             | `OES_texture_half_float_linear`                                                                                                          |
| `texture-filterable-anisotropic-webgl` | `EXT_texture_filter_anisotropic`                                                                                                         |
| `texture-blend-float-webgl`            | `EXT_float_blend`                                                                                                                        |
| `texture-compression-bc`               | `WEBGL_compressed_texture_s3tc` + `WEBGL_compressed_texture_s3tc_srgb` + `EXT_texture_compression_rgtc` + `EXT_texture_compression_bptc` |
| `texture-compression-bc5-webgl`        | `EXT_texture_compression_rgtc`                                                                                                           |
| `texture-compression-bc7-webgl`        | `EXT_texture_compression_bptc`                                                                                                           |
| `texture-compression-etc2`             | `WEBGL_compressed_texture_etc`                                                                                                           |
| `texture-compression-astc`             | `WEBGL_compressed_texture_astc`                                                                                                          |
| `texture-compression-etc1-webgl`       | `WEBGL_compressed_texture_etc1`                                                                                                          |
| `texture-compression-pvrtc-webgl`      | `WEBGL_compressed_texture_pvrtc`                                                                                                         |
| `texture-compression-atc-webgl`        | `WEBGL_compressed_texture_atc`                                                                                                           |

See [Depth buffers](https://luma.gl/next/docs/api-guide/gpu/depth-buffers.md#backend-mappings) for how the depth extensions affect rendering.

## WebGL constants[​](#webgl-constants "Direct link to WebGL constants")

Raw WebGL calls take numeric enums. Import `GL` and the associated TypeScript types when working directly with a `WebGL2RenderingContext`.

```
import {GL, type GLBlendFunction} from '@luma.gl/core/webgl-constants';



const sourceFactor: GLBlendFunction = GL.SRC_ALPHA;

gl.blendFunc(sourceFactor, GL.ONE_MINUS_SRC_ALPHA);
```

## Using with the "raw" WebGL API[​](#using-with-the-raw-webgl-api "Direct link to Using with the \"raw\" WebGL API")

To use a luma.gl WebGL `Device` with raw WebGL calls, the application can access the underlying WebGL handles (`WebGL2RenderingContext`, `WebGLBuffer`, ...) using the `.handle` properties:

```
import type {WebGLDevice} from '@luma.gl/core/webgl';



const webglDevice = device as WebGLDevice;

const gpuDevice: WebGL2RenderingContext = webglDevice.handle;



const buffer = device.createBuffer(...);

const gpuBuffer: WebGLBuffer = buffer.handle;
```
