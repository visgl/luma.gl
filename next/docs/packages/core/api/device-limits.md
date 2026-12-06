# DeviceLimits

Each platform, including its GPU, driver, and browser, limits how large GPU resources can be and how many resources a single GPU call can use. Applications can read `device.limits` to find out what their platform supports.

## Usage[​](#usage "Direct link to Usage")

Access the current `Device` limits using the `device.limits` field

```
import type {DeviceLimits} from '@luma.gl/core/api';

import {Device} from '@luma.gl/core/api';



const limits: DeviceLimits = device.limits;

console.log(limits);

if (limits.maxTextureDimension2D > 2048) {

   ...

}
```

## Limits and Values[​](#limits-and-values "Direct link to Limits and Values")

| Limit                                       | WebGPU<br />core-max | WebGPU<br />core | WebGPU<br />compat | WebGPU<br />compat-max | WebGL2 | WebGL parameter                                                  |
| ------------------------------------------- | -------------------- | ---------------- | ------------------ | ---------------------- | ------ | ---------------------------------------------------------------- |
| `maxTextureDimension1D`                     | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxTextureDimension2D`                     | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_TEXTURE_SIZE`                                            |
| `maxTextureDimension3D`                     | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_3D_TEXTURE_SIZE`                                         |
| `maxTextureArrayLayers`                     | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_ARRAY_TEXTURE_LAYERS`                                    |
| `maxBindGroups`                             | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxBindGroupsPlusVertexBuffers`            | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxBindingsPerBindGroup`                   | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxDynamicUniformBuffersPerPipelineLayout` | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxDynamicStorageBuffersPerPipelineLayout` | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxSampledTexturesPerShaderStage`          | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_VERTEX_TEXTURE_IMAGE_UNITS`                              |
| `maxSamplersPerShaderStage`                 | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_COMBINED_TEXTURE_IMAGE_UNITS`                            |
| `maxStorageBuffersPerShaderStage`           | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxStorageBuffersInVertexStage`            | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxStorageBuffersInFragmentStage`          | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxStorageTexturesPerShaderStage`          | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxStorageTexturesInVertexStage`           | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxStorageTexturesInFragmentStage`         | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxUniformBuffersPerShaderStage`           | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_UNIFORM_BUFFER_BINDINGS`                                 |
| `maxUniformBufferBindingSize`               | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_UNIFORM_BLOCK_SIZE`                                      |
| `maxStorageBufferBindingSize`               | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxBufferSize`                             | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | ❌     | —                                                                |
| `minUniformBufferOffsetAlignment`           | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.UNIFORM_BUFFER_OFFSET_ALIGNMENT`                             |
| `minStorageBufferOffsetAlignment`           | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxVertexBuffers`                          | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | See [WebGPU issue](https://github.com/gpuweb/gpuweb/issues/4284) |
| `maxVertexAttributes`                       | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_VERTEX_ATTRIBS`                                          |
| `maxVertexBufferArrayStride`                | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Can't be reliably determined on WebGL                            |
| `maxInterStageShaderVariables`              | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_VARYING_COMPONENTS`                                      |
| `maxColorAttachments`                       | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | `GL.MAX_COLOR_ATTACHMENTS`                                       |
| `maxColorAttachmentBytesPerSample`          | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxComputeWorkgroupStorageSize`            | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxComputeInvocationsPerWorkgroup`         | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxComputeWorkgroupSizeX`                  | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxComputeWorkgroupSizeY`                  | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxComputeWorkgroupSizeZ`                  | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |
| `maxComputeWorkgroupsPerDimension`          | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | ❌                                                               |

## Remarks[​](#remarks "Direct link to Remarks")

* This table reads device limits from your current browser. Values can vary by browser and GPU.
* When available, the WebGPU core and compat columns use the default device limits defined by the [WebGPU specification](https://www.w3.org/TR/webgpu/#limits). Variation in limit values is expected in the WebGPU core-max, WebGPU compat-max, and WebGL2 columns.
* In WebGPU, check the stage-specific storage limits before reading storage resources from a vertex or fragment shader.
* A WebGPU core device can report `0` for vertex-stage storage buffers. Check `maxStorageBuffersInVertexStage` before using storage-backed vertex rendering. See the platform define in [WGSL Support](https://luma.gl/next/docs/api-guide/shaders/wgsl-bindings.md) for the same check in shader source.
* WebGL2 has no 1D textures, bind groups, storage textures, or compute shaders.
* WebGL2 has no storage buffers, so `maxStorageBufferBindingSize` does not apply.
* In the WebGL parameter column, ❌ marks an unsupported limit with no corresponding WebGL query.
* WebGL2 does not expose `maxBufferSize`. luma.gl returns `Number.MAX_SAFE_INTEGER` to indicate that the limit is unknown.
* luma.gl caches WebGL2 limit queries to avoid repeated, expensive driver calls.
