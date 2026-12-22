# CanvasContext

A `CanvasContext` connects a GPU `Device` to an `HTMLCanvasElement` or `OffscreenCanvas`.

* A `CanvasContext` lets the application render into a canvas.
* It supplies current canvas framebuffers. End render passes and submit commands to present WebGPU work.
* It handles canvas resizing, making sure the returned `Framebuffer`s correspond to the current size of the canvas.
* It also provides support for device pixel ratios (mapping between device pixels and CSS pixels)

## Drawing a frame[​](#drawing-a-frame "Direct link to Drawing a frame")

Acquire the current framebuffer once per draw, after any canvas changes. The render pass defaults to the full target. Use the framebuffer dimensions for projection setup.

```
const context = device.getDefaultCanvasContext();

const framebuffer = context.getCurrentFramebuffer();

if (!framebuffer) return;

const pass = device.beginRenderPass({framebuffer});

// Draw here.

pass.end();

device.submit();
```

The guard skips [zero-sized canvases](#zero-sized-canvases).

## Canvas Size Management[​](#canvas-size-management "Direct link to Canvas Size Management")

An `HTMLCanvasElement` has three relevant sizes:

* The *CSS size*, being the size in "logical units" of the canvas
* The *device pixel size*, the observed pixel coverage clamped to the device limits and at least one pixel per axis
* The *drawing buffer size*, representing the "hidden" system texture created to render into the canvas.

The drawing buffer follows the canvas unless a resize request is pending. Choose who sizes the canvas with these options.

| Goal                                                    | Canvas context options     |
| ------------------------------------------------------- | -------------------------- |
| Match the display resolution                            | `{}` (default)             |
| Use one pixel per CSS pixel                             | `{useDevicePixels: false}` |
| Render at half the CSS width and height                 | `{useDevicePixels: 0.5}`   |
| Let the application or another renderer size the canvas | `{autoResize: false}`      |

Use `pixelSizeSource: 'css-dpr'` when matching an overlay that rounds down CSS dimensions multiplied by the device pixel ratio.

### Zero-sized canvases[​](#zero-sized-canvases "Direct link to Zero-sized canvases")

A canvas is empty for rendering when either `canvas.width` or `canvas.height` is zero. For example, a host renderer might set `canvas.width = 0` while a panel is closed. With `autoResize: false`, luma.gl respects that size. A manual `setDrawingBufferSize(0, height)` request can also produce an empty buffer.

A CSS width or height of zero alone does not tell you whether the buffer is empty. Automatic resizing requests at least one pixel per axis, even when the element is hidden.

`getCurrentFramebuffer()` applies any valid pending resize and returns `null` before requesting a WebGPU texture from an empty canvas. Skip that destination, including `present()`, and try again on the next frame. Once both dimensions are positive, the same call returns the real framebuffer.

`getDrawingBufferSize()` reports the pending or current size without applying a resize. Use the acquired framebuffer for projection setup because a WebGL allocation may be smaller than requested.

Omitting the framebuffer in `beginRenderPass()` selects the default canvas. On WebGPU that call throws if the default canvas is empty. Acquire explicitly and check for `null` when either dimension can be zero.

## Canvas Monitoring[​](#canvas-monitoring "Direct link to Canvas Monitoring")

For HTML canvases, `CanvasContext` monitors changes and calls callbacks on the associated `Device`:

* `DeviceProps.onResize` - called if the size of the "device pixel content box" changes.
* `DeviceProps.onPositionChange` - called if the absolute position of the canvas changes. Requires `CanvasContextProps.trackPosition`.
* `DeviceProps.onVisibilityChange` - called when the canvas's intersection with the viewport changes.
* `DeviceProps.onDevicePixelRatioChange` - called if the DPR changes (perhaps by moving the window to another screen or zooming the browser)

## Usage[​](#usage "Direct link to Usage")

A WebGL device has one canvas context. A WebGPU device can have several canvas contexts or none. Request a default canvas when you create a device for rendering.

```
import {luma} from '@luma.gl/core/api';

import {webgpuAdapter} from '@luma.gl/core/webgpu';

import {webgl2Adapter} from '@luma.gl/core/webgl';



const device = await luma.createDevice({

  adapters: [webgpuAdapter, webgl2Adapter],

  createCanvasContext: true

});

const canvasContext = device.getDefaultCanvasContext();
```

To specify the initial size, replace `true` with `{width: 640, height: 480}`. To use an existing canvas, replace `true` with `{canvas: 'canvas-id'}`. The ID must identify a canvas in the document.

The same `createCanvasContext` options are also used when attaching to an externally created WebGL context through `luma.attachDevice()` or `webgl2Adapter.attach()`, including compatibility options such as `pixelSizeSource`.

### HDR presentation[​](#hdr-presentation "Direct link to HDR presentation")

On an HDR-capable display, configure a WebGPU canvas with a floating-point presentation format, wide color gamut, and extended tone mapping:

```
import {luma} from '@luma.gl/core/api';

import {webgpuAdapter} from '@luma.gl/core/webgpu';



const supportsHighDynamicRange = window.matchMedia('(dynamic-range: high)').matches;



const device = await luma.createDevice({

  adapters: [webgpuAdapter],

  createCanvasContext: supportsHighDynamicRange

    ? {

        colorFormat: 'rgba16float',

        colorSpace: 'display-p3',

        toneMapping: 'extended'

      }

    : true

});
```

`device.preferredColorFormat` becomes `'rgba16float'` for the HDR device. Render pipelines, offscreen passes, and the final fragment shader must preserve values above `1.0`; an SDR tone mapping curve that clamps every channel defeats HDR presentation even with an HDR canvas.

On non-HDR displays, use the normal 8-bit presentation format and standard tone mapping. WebGL can use floating-point intermediate textures when supported, but HDR canvas presentation is currently a WebGPU feature. See [High-dynamic-range presentation](https://luma.gl/next/docs/api-guide/gpu/gpu-commands.md#draw-to-a-canvas) for the complete rendering pipeline and fallback guidance.

### Draw to the default canvas[​](#draw-to-the-default-canvas "Direct link to Draw to the default canvas")

Use the device from the usage example. By default, `beginRenderPass()` uses the current framebuffer of the default canvas.

```
const renderPass = device.beginRenderPass();

renderPass.end();

device.submit();
```

For an explicit target, get the current framebuffer in each frame. Use this example as an alternative to the previous pass.

```
const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();

if (framebuffer) {

  const renderPass = device.beginRenderPass({framebuffer});

  renderPass.end();

  device.submit();

}
```

### Multiple presentation contexts[​](#multiple-presentation-contexts "Direct link to Multiple presentation contexts")

A single device can present into multiple canvases. On WebGPU each canvas is backed by its own presentation context. On WebGL the shared device renders through an `OffscreenCanvas` before presenting into the visible canvases.

<!-- -->

Initializing device...

0.0

<!-- -->

s

Scroll to move the page

### Additional canvas contexts[​](#additional-canvas-contexts "Direct link to Additional canvas contexts")

WebGPU supportedWebGL 2 not supported

Use a WebGPU device to create another canvas. Keep the context for subsequent frames.

```
const newCanvasContext = device.createCanvasContext({useDevicePixels: true});

const framebuffer = newCanvasContext.getCurrentFramebuffer();

if (framebuffer) {

  const renderPass = device.beginRenderPass({framebuffer});

  renderPass.end();

  device.submit();

}
```

On high-DPI screens, an `HTMLCanvasElement` covers more device pixels than CSS pixels. With automatic resizing enabled, `useDevicePixels: true` matches physical pixel coverage, `false` uses CSS size, and a number applies a fixed pixel ratio to CSS size. Higher resolutions use more GPU memory.

Set `useDevicePixels` when you create the context.

The backend may clamp dimensions that exceed its drawing-buffer limits.

To convert a CSS pixel to drawing-buffer coordinates, use:

```
const pixels = canvasContext.cssToDevicePixels([10, 20]);
```

## Types[​](#types "Direct link to Types")

### `CanvasContextProps`[​](#canvascontextprops "Direct link to canvascontextprops")

| Property           | Type                                                             |                                                                                                                                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `autoResize?`      | `boolean`                                                        | Whether CSS and device pixel changes request a drawing buffer resize. Defaults to `true`.                                                                                                                                                                                   |
| `useDevicePixels?` | `boolean \| number`                                              | Use physical pixels (`true`), CSS pixels (`false`), or a fixed ratio (`number`) when auto-resizing.                                                                                                                                                                         |
| `pixelSizeSource?` | `'exact' \| 'css-dpr'`                                           | How tracked device pixel size is derived for HTML canvases. Defaults to `'exact'`.                                                                                                                                                                                          |
| `width?`           | `number`                                                         | Width in pixels of the canvas (if `canvas` is not supplied)                                                                                                                                                                                                                 |
| `height?`          | `number`                                                         | Height in pixels of the canvas (if `canvas` is not supplied)                                                                                                                                                                                                                |
| `canvas?`          | `HTMLCanvasElement` \| `OffscreenCanvas` \| `string`             | A new canvas will be created if not supplied.                                                                                                                                                                                                                               |
| `container?`       | `HTMLElement \| string \| null`                                  | Parent element or element ID for a new canvas. Defaults to `document.body`.                                                                                                                                                                                                 |
| `visible?`         | `boolean`                                                        | Visibility (only used if new canvas is created).                                                                                                                                                                                                                            |
| `alphaMode?`       | `'opaque' \| 'premultiplied'`                                    | WebGPU presentation alpha mode.                                                                                                                                                                                                                                             |
| `colorSpace?`      | `'srgb' \| 'display-p3' \| 'srgb-linear' \| 'display-p3-linear'` | Presentation color space. Use `'display-p3'` for wide-gamut HDR output. Use `rgba16float` and linear shader output for [linear WebGPU color spaces](https://developer.chrome.com/blog/new-in-webgpu-155-156). Older browsers can reject these values at configuration time. |
| `colorFormat?`     | `'rgba8unorm' \| 'bgra8unorm' \| 'rgba16float'`                  | Optional WebGPU presentation texture format. Use `'rgba16float'` to retain HDR values.                                                                                                                                                                                      |
| `toneMapping?`     | `'standard' \| 'extended'`                                       | WebGPU presentation tone mapping. `'extended'` preserves colors brighter than SDR white.                                                                                                                                                                                    |

### `autoResize: boolean`[​](#autoresize-boolean "Direct link to autoresize-boolean")

When enabled, luma.gl requests a drawing buffer resize in response to observed size changes. When disabled, luma.gl still tracks the canvas dimensions and accepts explicit `setDrawingBufferSize()` requests. WebGL `attach()` defaults to `autoResize: false` when creating a device. Reattaching to an existing device preserves its configuration.

### `useDevicePixels: boolean | number`[​](#usedevicepixels-boolean--number "Direct link to usedevicepixels-boolean--number")

Whether the framebuffer backing this canvas context is auto resized using device pixels.

* `false` - Framebuffer is sized according to CSS pixel size.
* `true` - Framebuffer is sized according to the device pixel ratio reported by the browser.
* `number` - Drawing buffer uses CSS size multiplied by this fixed ratio.

### `pixelSizeSource: 'exact' | 'css-dpr'`[​](#pixelsizesource-exact--css-dpr "Direct link to pixelsizesource-exact--css-dpr")

Controls how `CanvasContext` derives tracked device-pixel size for HTML canvases.

* `'exact'` - Prefer `ResizeObserver.devicePixelContentBoxSize` for pixel-perfect sizing.
* `'css-dpr'` - Use `Math.floor(cssSize * devicePixelRatio)` for compatibility with external overlays that size canvases this way.

## Fields[​](#fields "Direct link to Fields")

### `canvas: HTMLCanvasElement | OffscreenCanvas`[​](#canvas-htmlcanvaselement--offscreencanvas "Direct link to canvas-htmlcanvaselement--offscreencanvas")

### `initialized: Promise<void>`[​](#initialized-promisevoid "Direct link to initialized-promisevoid")

Resolves on the first HTML size measurement, including a hidden element, even with `autoResize: false`. Offscreen and Node contexts resolve at startup. Destroying an HTML context before its first measurement leaves this promise pending.

### `isInitialized: boolean`[​](#isinitialized-boolean "Direct link to isinitialized-boolean")

Becomes `true` when the initial size is known. A measured canvas can still have zero width or height.

### `drawingBufferWidth: number`[​](#drawingbufferwidth-number "Direct link to drawingbufferwidth-number")

### `drawingBufferHeight: number`[​](#drawingbufferheight-number "Direct link to drawingbufferheight-number")

Reading either field returns the matching value from `getDrawingBufferSize()`: the pending size while a resize request still applies, otherwise the current drawing buffer size.

Assigning either field calls `setDrawingBufferSize()`. It keeps the other dimension from the pending request, or from the canvas if none is pending. The resize is deferred like any other request, so reading the field back can return a different value. This happens if the canvas owner resizes the canvas before the next frame, or if WebGL allocates a smaller buffer. If the resulting size equals the canvas size, the pending request is canceled.

```
canvasContext.drawingBufferWidth = 640; // same as setDrawingBufferSize(640, height)
```

## Methods[​](#methods "Direct link to Methods")

### constructor[​](#constructor "Direct link to constructor")

info

A `CanvasContext` should not be constructed directly. Supply `createCanvasContext` when creating a device and access it with `device.getDefaultCanvasContext()`. WebGPU also supports `device.createCanvasContext(...)` for additional renderable canvases.

On `Device` instances that support it (see remarks below) additional canvas contexts are created using `device.createCanvasContext()`. Depending on options passed, this either:

* creates a new canvas element with the specified properties,
* or attaches the context to an existing canvas element

### getCurrentFramebuffer(options?): Framebuffer | null[​](#getcurrentframebufferoptions-framebuffer--null "Direct link to getCurrentFramebuffer(options?): Framebuffer | null")

Applies pending resizes synchronously. Returns `null` for an empty canvas before acquiring a WebGPU texture, or if the acquired framebuffer has a zero dimension. The next call can draw normally once the owner restores a positive size. Backend errors still propagate. Pass `{depthStencilFormat: false}` to omit the WebGPU depth attachment.

### cssToDevicePixels(\[x, y], yInvert = true, target?)[​](#csstodevicepixelsx-y-yinvert--true-target "Direct link to cssToDevicePixels(\[x, y], yInvert = true, target?)")

Returns the pixel rectangle covered by one CSS pixel. Each axis scales independently. Pass the picking framebuffer as `target` if its dimensions differ from the drawing buffer. Use `false` for a top-left origin.

### `setCSSSize(width, height)`[​](#setcsssizewidth-height "Direct link to setcsssizewidth-height")

For integrations that render before the browser delivers its next resize notification, supply both CSS dimensions together. This updates logical coordinates without changing the DOM or requesting a drawing buffer resize. The next layout measurement replaces them.

### `getCSSSize(): [number, number]`[​](#getcsssize-number-number "Direct link to getcsssize-number-number")

Returns the size in logical (CSS) units. This is useful when mapping DOM events (mouse clicks etc) to the canvas, as their coordinates will be in CSS units.

For an `OffscreenCanvas`, the initial logical size comes from the canvas dimensions. A host can update it with `setCSSSize()`.

### `getDevicePixelSize(): [number, number]`[​](#getdevicepixelsize-number-number "Direct link to getdevicepixelsize-number-number")

Returns the size in pixels required to cover the canvas at the current device pixel resolution. Note that this value is just informational, the render buffer can be set to any value independently of this size.

### `getDrawingBufferSize(): [number, number]`[​](#getdrawingbuffersize-number-number "Direct link to getdrawingbuffersize-number-number")

Returns the pending size if the canvas still matches the request's snapshot. Otherwise it returns the current drawing buffer dimensions, even if another renderer resized the canvas between frames. WebGL can allocate a smaller buffer than requested. Reading the size leaves the canvas untouched. The framebuffer updates on acquisition.

### `setDrawingBufferSize(width: number, height: number): void`[​](#setdrawingbuffersizewidth-number-height-number-void "Direct link to setdrawingbuffersizewidth-number-height-number-void")

Request a drawing surface resize, usually after the window has been resized. The resize is applied when the current framebuffer is acquired. If the canvas dimensions differ from their values at the latest pending request when it is applied, the current canvas dimensions take precedence. Repeating a pending request captures the current canvas dimensions again. Changes that return the canvas to the captured dimensions are not detected.

```
canvasContext.setDrawingBufferSize(640, 480);
```

* **width**: New drawing surface width.
* **height**: New drawing surface height.

*Note: if `props.autoResize` is true, then automatic resizing is performed as size changes to the underlying canvas object are detected.*
