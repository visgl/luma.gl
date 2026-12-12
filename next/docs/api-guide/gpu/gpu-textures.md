# Textures and sampling

[Bindings](https://luma.gl/next/docs/api-guide/gpu/gpu-bindings.md)[Attributes](https://luma.gl/next/docs/api-guide/gpu/gpu-attributes.md)[Uniforms](https://luma.gl/next/docs/api-guide/gpu/gpu-uniforms.md)[Textures](https://luma.gl/next/docs/api-guide/gpu/gpu-textures.md)[Tabular data](https://luma.gl/next/docs/api-guide/gpu/tabular-data-in-wgsl.md)

A texture stores an image or other data. A sampler decides how the GPU reads it. Drag the dividers below to see how filtering changes the same surface up close, in the distance, and at a shallow angle.

## Sampling[​](#sampling "Direct link to Sampling")

All three comparisons use the same camera on both sides. Drag either side to orbit. Hold Command or Ctrl while scrolling to zoom.

### Filtering[​](#filtering "Direct link to Filtering")

When a texel covers several screen pixels, `magFilter` controls **magnification**. On the left, nearest filtering picks one texel. On the right, linear filtering blends the four neighbors around the sample position. Drag the divider across a corner of this 8 × 8 checkerboard to see the difference.

Loading WebGPU preview…

```
// Right sampler

const sampler = device.createSampler({

  addressModeU: 'repeat',

  addressModeV: 'repeat',

  // Left: magFilter = 'nearest'

  magFilter: 'linear'

});
```

Repeats11.00

Increase **Repeats** to fit more copies of the same texture on the plane.

### Mipmaps[​](#mipmaps "Direct link to Mipmaps")

A mipmap chain stores successively smaller versions of an image. In the distance, four neighboring texels from the original image may cover only a fraction of a pixel’s footprint. Sampling a smaller image averages more of the original area.

On the left, the sampler is restricted to level zero. Watch for false bands as you move the camera. On the right, filtering across mip levels lets the distant checks settle into their average color.

Loading WebGPU preview…

```
// Right sampler

const sampler = device.createSampler({

  addressModeU: 'repeat',

  addressModeV: 'repeat',

  // Left: lodMaxClamp = 0

  minFilter: 'linear',

  mipmapFilter: 'linear',

  lodMaxClamp: 6

});
```

Repeats44.00

### Anisotropic filtering[​](#anisotropic-filtering "Direct link to Anisotropic filtering")

At a shallow angle, a screen pixel can cover a long, narrow patch of texture. Trilinear filtering on the left can blur stripes that are still wide enough to see. On the right, anisotropic filtering takes samples along the longer direction to preserve detail across the stripes.

Loading WebGPU preview…

```
// Right sampler

const sampler = device.createSampler({

  addressModeU: 'repeat',

  addressModeV: 'repeat',

  // Left: maxAnisotropy = 1

  magFilter: 'linear',

  minFilter: 'linear',

  mipmapFilter: 'linear',

  maxAnisotropy: 16

});
```

Repeats33.00

Raise the camera toward a top-down view to reduce the difference. The sampler’s `maxAnisotropy` sets an upper limit. The actual result depends on the GPU. On WebGPU, set all three filters to `'linear'` when requesting anisotropy above one.

## Allocate and upload[​](#allocate-and-upload "Direct link to Allocate and upload")

Choose a texture's dimensions, format, and usage before allocating it. An image sampled by a fragment shader, an offscreen render target, and an array of data values can all use textures, but they have different format and filtering requirements. Check the [texture format reference](https://luma.gl/next/docs/packages/core/shadertypes/texture-formats.md) and device capabilities when selecting a format.

Use a sampled texture for shader reads. Add render attachment usage if a pass will write into it. Recreate a size-dependent texture when its dimensions change. See [Commands, passes, and presentation](https://luma.gl/next/docs/api-guide/gpu/gpu-commands.md#draw-to-a-texture) for a framebuffer example.

To upload an `ImageBitmap` for sampling, allocate a texture with the dimensions of the bitmap and copy its pixels.

```
import {Texture} from '@luma.gl/core/api';



const texture = device.createTexture({

  width: bitmap.width,

  height: bitmap.height,

  format: 'rgba8unorm',

  usage: Texture.SAMPLE | Texture.COPY_DST | Texture.RENDER

});

texture.copyExternalImage({image: bitmap});
```

For compressed image assets, check the device's supported formats before upload. Choose a transfer method based on where the pixels live.

| Method                    | Description                                                                                                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `Texture.writeData()`     | Writes typed-array data into a texture subresource, including mip levels, array layers, depth slices, and optional row layout. |
| `Texture.readDataAsync()` | Deprecated convenience wrapper. Prefer `Texture.readBuffer()` or `DynamicTexture.readAsync()`.                                 |
| `Texture.writeBuffer()`   | Copies data from a GPU buffer into a texture subresource using the provided destination region and layout.                     |
| `Texture.readBuffer()`    | Copies texture data into a caller-supplied GPU buffer. The source texture must support `Texture.COPY_SRC`.                     |

`Texture.copyImageData()` remains available for compatibility, but it is a deprecated wrapper over `Texture.writeData()`.

### Choosing a texture upload method[​](#choosing-a-texture-upload-method "Direct link to Choosing a texture upload method")

Use the texture write method that matches your source data:

* `copyExternalImage()`:
  <!-- -->
  * for browser image-like sources such as `ImageBitmap`, `ImageData`, canvases, videos, and images
* [`VideoTexture`](https://luma.gl/next/docs/packages/engine/api/video-texture.md):
  <!-- -->
  * for live `HTMLVideoElement` or `VideoFrame` bindings that should update across draws; see [Working With Video Textures](https://luma.gl/next/docs/api-guide/gpu/gpu-textures.md#video-frames)
* [HTML-in-Canvas](https://luma.gl/next/docs/api-guide/gpu/html-in-canvas.md):
  <!-- -->
  * for experimental DOM subtree rasterization into Canvas, WebGL, or WebGPU texture paths
* `writeData()`:
  <!-- -->
  * for CPU-side typed-array or `ArrayBuffer` uploads
* `writeBuffer()`:
  <!-- -->
  * for uploads sourced from a GPU buffer

`writeData()` and `writeBuffer()` use the same destination model:

* `mipLevel` selects which mip to update
* `x`, `y`, `z` select the origin inside that mip
* `width`, `height`, `depthOrArrayLayers` define the written extent
* `byteOffset`, `bytesPerRow`, `rowsPerImage` describe the source memory layout

This means the difference between `writeData()` and `writeBuffer()` is the source, not the shape of the update.

For readback, `readBuffer()` is similarly explicit: the destination buffer is caller-owned, and the texture being read must have been created with `Texture.COPY_SRC`.

### Texture upload semantics[​](#texture-upload-semantics "Direct link to Texture upload semantics")

For non-2D textures, `z` is interpreted by texture dimension:

* `cube`: cube face index
* `2d-array`: array layer index
* `3d`: depth slice index

If you omit layout fields for `writeData()`, luma.gl computes a tightly packed layout for the write region you requested. For example, when writing a lower mip, row stride defaults are computed from that mip's width, not from the base level width.

Provide explicit layout fields when:

* your rows are padded
* multiple layers or slices are packed into the same source allocation
* the source data begins after a nonzero byte offset

## Row alignment[​](#row-alignment "Direct link to Row alignment")

When copying between buffers and textures on WebGPU, explicit row strides may need padding to 256-byte boundaries. Keep the logical image width separate from the padded buffer stride. Check the upload method's layout requirements before reusing a buffer prepared for another backend.

## Sampling in shaders[​](#sampling-in-shaders "Direct link to Sampling in shaders")

Sampling reads a texture at coordinates supplied by a shader. For a 2D texture, normalized coordinates run from zero to one along each axis. The sampler decides how to handle coordinates outside that range and how to combine nearby texels.

In GLSL ES 3.00, a `sampler2D` uniform refers to the texture and sampler together.

```
vec4 color = texture(imageTexture, uv);
```

In WGSL, pass the texture and sampler separately.

```
let color = textureSample(imageTexture, imageSampler, uv);
```

## Filter and mip level settings[​](#filter-and-mip-level-settings "Direct link to Filter and mip level settings")

When a pixel covers several texels, `minFilter` controls **minification** within each mip level. Linear filtering requires a filterable format. With transparent images, use premultiplied colors to avoid halos from transparent texels. [Polygon antialiasing](https://luma.gl/next/docs/api-guide/gpu/gpu-antialiasing.md) addresses a different problem at the edges of geometry.

The [mipmap comparison](#mipmaps) uses a 64 × 64 image with seven levels down to 1 × 1. Allocate the levels with `mipLevels` and initialize each with `texture.writeData(data, {mipLevel})`. Allocating levels alone leaves the smaller images empty.

On WebGPU, automatic mipmap generation is provided by `DynamicTexture`. For non-3D textures luma.gl uses a render path, and for 3D textures it uses a compute path. If the texture format does not support the required capabilities, mipmap generation throws when it is requested.

The sampler's `mipmapFilter` chooses how to combine levels.

| Setting                   | Effect                                                                                       |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `minFilter: 'nearest'`    | Pick one texel within each selected level.                                                   |
| `minFilter: 'linear'`     | Blend neighboring texels within each selected level (bilinear filtering).                    |
| `mipmapFilter: 'nearest'` | Pick the nearest available level.                                                            |
| `mipmapFilter: 'linear'`  | Blend two adjacent levels. Combined with linear minification this gives trilinear filtering. |
| `lodMaxClamp: 0`          | Restrict sampling to the base level.                                                         |

## Video frames[​](#video-frames "Direct link to Video frames")

Watch the generated video wrap around the cylinder. WebGL 2 copies each frame into a texture. WebGPU samples the video directly. Camera input is optional.

Loading interactive example…

### Choose a video texture[​](#choose-a-video-texture "Direct link to Choose a video texture")

Use copied sampling when the same shader must run on WebGL 2 and WebGPU. Use an external texture when the WebGPU shader accepts `texture_external` and the frame is consumed immediately.

| Need                                                    | luma.gl API                                                                                         | Shader binding                           | Notes                                                              |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------ |
| One uploaded image or one copied video frame            | [`Texture`](https://luma.gl/next/docs/packages/core/api/resources/texture.md)                  | GLSL `sampler2D`, WGSL `texture_2d<f32>` | Concrete GPU allocation with ordinary texture sampling.            |
| Async or replaceable copied texture data                | [`DynamicTexture`](https://luma.gl/next/docs/packages/engine/api/dynamic-texture.md)           | GLSL `sampler2D`, WGSL `texture_2d<f32>` | Engine wrapper around a concrete luma `Texture`.                   |
| Playing `HTMLVideoElement` or caller-owned `VideoFrame` | [`VideoTexture`](https://luma.gl/next/docs/packages/engine/api/video-texture.md)               | Depends on shader declaration            | Live engine binding source that resolves per draw.                 |
| Native WebGPU direct-video sampling                     | [`ExternalTexture`](https://luma.gl/next/docs/packages/core/api/resources/external-texture.md) | WGSL `texture_external`                  | Concrete, short-lived WebGPU binding acquired from a video source. |

Use an ordinary `Texture` when the shader needs normal texture features: `textureSample`, repeat address modes, mipmaps, render-target usage, storage usage, or one shader shape shared with non-video textures. A single video frame can be copied into such a texture with `Texture.copyExternalImage()`.

Use `VideoTexture` when the application owns a live video source and wants luma.gl to update the binding as frames arrive. For an `HTMLVideoElement` named `video`, bind the same wrapper across draws.

```
import {Model, VideoTexture} from '@luma.gl/engine/api';



const videoTexture = new VideoTexture(device, {source: video});

const model = new Model(device, {source, bindings: {videoTexture}});
```

`VideoTexture` also accepts caller-owned `VideoFrame` objects, which is useful for decoded or timeline-selected frames:

```
let currentFrame: VideoFrame | null = null;



function showFrame(nextFrame: VideoFrame) {

  const previousFrame = currentFrame;

  currentFrame = nextFrame;

  videoTexture.setSource(nextFrame);

  previousFrame?.close();

}



// Keep currentFrame open while VideoTexture can still resolve it.

videoTexture.destroy();

currentFrame?.close();
```

Do not close the current frame immediately after `setSource()`. The frame must stay open through draw binding resolution; `VideoTexture` deliberately never calls `VideoFrame.close()` for you.

See [VideoTexture](https://luma.gl/next/docs/packages/engine/api/video-texture.md) for the engine binding and [ExternalTexture](https://luma.gl/next/docs/packages/core/api/resources/external-texture.md) for native external sampling.

## HTML-in-Canvas[​](#html-in-canvas "Direct link to HTML-in-Canvas")

A browser can also paint a live HTML element into a texture. Drag the prism to rotate it and try the controls on its front face. Each face uses a panel laid out by the browser, so changes to the panel appear on the 3D surface.

Loading interactive example…

HTML-in-Canvas is experimental. The example shows a support notice if the browser or graphics backend lacks the required APIs. Check support before creating an `HTMLTexture` and attach the source element directly to the canvas.

```
import {HTMLTexture} from '@luma.gl/engine/api';



if (HTMLTexture.isSupported(device, canvas)) {

  HTMLTexture.configureCanvas(canvas);

  canvas.appendChild(panel);

  const texture = new HTMLTexture(device, {

    canvas,

    element: panel,

    width: 640,

    height: 640,

    autoUpdate: true

  });

  model.setBindings({panelTexture: texture});

}
```

When the panel is no longer in use, call `texture.destroy()` and `panel.remove()`. See the [HTML-in-Canvas guide](https://luma.gl/next/docs/api-guide/gpu/html-in-canvas.md) for paint events, texture updates, and how to keep pointer interaction aligned with the rendered panel.
