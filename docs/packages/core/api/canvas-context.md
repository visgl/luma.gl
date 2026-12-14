import {DocumentationBadge, DocumentationBadges} from '@site/src/components/docs/documentation-badges';
import {DeviceTabs} from '@site/src/react-luma';
import {MultiCanvasExample} from '@site/src/examples';

# CanvasContext

A `CanvasContext` connects a GPU `Device` to an `HTMLCanvasElement` or `OffscreenCanvas`.

- A `CanvasContext` lets the application render into a canvas.
- It supplies current canvas framebuffers. End render passes and submit commands to present WebGPU work.
- It handles canvas resizing, making sure the returned `Framebuffer`s correspond to the current size of the canvas.
- It also provides support for device pixel ratios (mapping between device pixels and CSS pixels)


## Drawing a frame

Acquire the current framebuffer once per draw, after any canvas changes. Use its dimensions for projection and viewport setup.

```ts
const context = device.getDefaultCanvasContext();
const framebuffer = context.getCurrentFramebuffer();
const {width, height} = framebuffer;
const pass = device.beginRenderPass({framebuffer});
pass.setParameters({viewport: [0, 0, width, height]});
// Draw here.
pass.end();
device.submit();
```

If the host can collapse the drawing buffer, use [`getCurrentFramebufferOrNull()`](#zero-sized-canvases) instead.

## Canvas Size Management

An `HTMLCanvasElement` has three relevant sizes:
- The *CSS size*, being the size in "logical units" of the canvas
- The *device pixel size*, the observed pixel coverage clamped to the device limits and at least one pixel per axis
- The *drawing buffer size*, representing the "hidden" system texture created to render into the canvas.


The drawing buffer follows the canvas unless a resize request is pending.
Choose who sizes the canvas with these options.

| Goal | Canvas context options |
| --- | --- |
| Match the display resolution | `{}` (default) |
| Use one pixel per CSS pixel | `{useDevicePixels: false}` |
| Render at half the CSS width and height | `{useDevicePixels: 0.5}` |
| Let the application or another renderer size the canvas | `{autoResize: false}` |

Use `pixelSizeSource: 'css-dpr'` when matching an overlay that rounds down CSS dimensions
multiplied by the device pixel ratio.

### Zero-sized canvases

A canvas is empty for rendering when either `canvas.width` or `canvas.height` is zero. For example, a host renderer might set `canvas.width = 0` while a panel is closed. With `autoResize: false`, luma.gl respects that size. A manual `setDrawingBufferSize(0, height)` request can also produce an empty buffer.

A CSS width or height of zero alone does not tell you whether the buffer is empty. Automatic resizing requests at least one pixel per axis, even when the element is hidden.

Use `getCurrentFramebufferOrNull()` when the drawing buffer can be empty. It applies any valid pending resize and returns `null` before requesting a WebGPU texture from an empty canvas. Skip the draw and try again on the next frame. Once both dimensions are positive, the same call returns the real framebuffer.

```ts
function draw() {
  const framebuffer = context.getCurrentFramebufferOrNull();
  if (!framebuffer) return;

  const {width, height} = framebuffer;
  const pass = device.beginRenderPass({framebuffer});
  pass.setParameters({viewport: [0, 0, width, height]});
  // Draw here.
  pass.end();
  device.submit();
}
```

`getDrawingBufferSize()` reports the pending or current size without applying a resize. `getCurrentFramebuffer()` assumes a drawable canvas and has no `null` result. Neither getter substitutes a placeholder framebuffer.

## Canvas Monitoring

For HTML canvases, `CanvasContext` monitors changes and calls callbacks on the associated `Device`:

- `DeviceProps.onResize` - called if the size of the "device pixel content box" changes.
- `DeviceProps.onPositionChange` - called if the absolute position of the canvas changes. Requires `CanvasContextProps.trackPosition`.
- `DeviceProps.onVisibilityChange` - called when the canvas's intersection with the viewport changes.
- `DeviceProps.onDevicePixelRatioChange` - called if the DPR changes (perhaps by moving the window to another screen or zooming the browser)

## Usage

A WebGL device has one canvas context. A WebGPU device can have several canvas contexts or none.
Request a default canvas when you create a device for rendering.

```ts
import {luma} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {webgl2Adapter} from '@luma.gl/core/webgl';

const device = await luma.createDevice({
  adapters: [webgpuAdapter, webgl2Adapter],
  createCanvasContext: true
});
const canvasContext = device.getDefaultCanvasContext();
```

To specify the initial size, replace `true` with `{width: 640, height: 480}`.
To use an existing canvas, replace `true` with `{canvas: 'canvas-id'}`.
The ID must identify a canvas in the document.

The same `createCanvasContext` options are also used when attaching to an externally created WebGL context through `luma.attachDevice()` or `webgl2Adapter.attach()`, including compatibility options such as `pixelSizeSource`.

### HDR presentation

On an HDR-capable display, configure a WebGPU canvas with a floating-point presentation format,
wide color gamut, and extended tone mapping:

```ts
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

`device.preferredColorFormat` becomes `'rgba16float'` for the HDR device. Render pipelines,
offscreen passes, and the final fragment shader must preserve values above `1.0`; an SDR tone
mapping curve that clamps every channel defeats HDR presentation even with an HDR canvas.

On non-HDR displays, use the normal 8-bit presentation format and standard tone mapping. WebGL
can use floating-point intermediate textures when supported, but HDR canvas presentation is
currently a WebGPU feature. See [High-dynamic-range presentation](/docs/api-guide/gpu/gpu-commands#draw-to-a-canvas)
for the complete rendering pipeline and fallback guidance.

### Draw to the default canvas

Use the device from the usage example. By default, `beginRenderPass()` uses the current framebuffer of the default canvas.

```typescript
const renderPass = device.beginRenderPass();
renderPass.end();
device.submit();
```

For an explicit target, get the current framebuffer in each frame. Use this example as an alternative to the previous pass.

```ts
const renderPass = device.beginRenderPass({
  framebuffer: device.getDefaultCanvasContext().getCurrentFramebuffer()
});
renderPass.end();
device.submit();
```

### Multiple presentation contexts

A single device can present into multiple canvases. On WebGPU each canvas is backed by its own
presentation context. On WebGL the shared device renders through an `OffscreenCanvas` before
presenting into the visible canvases.

<DeviceTabs />
<MultiCanvasExample embedded embeddedHeight="auto" showStats={false} />

### Additional canvas contexts

<DocumentationBadges>
  <DocumentationBadge tone="webgpu">WebGPU supported</DocumentationBadge>
  <DocumentationBadge tone="neutral">WebGL 2 not supported</DocumentationBadge>
</DocumentationBadges>

Use a WebGPU device to create another canvas. Keep the context for subsequent frames.

```typescript
const newCanvasContext = device.createCanvasContext({useDevicePixels: true});
const renderPass = device.beginRenderPass({
  framebuffer: newCanvasContext.getCurrentFramebuffer()
});
renderPass.end();
device.submit();
```

On high-DPI screens, an `HTMLCanvasElement` covers more device pixels than CSS pixels.
With automatic resizing enabled, `useDevicePixels: true` matches physical pixel coverage,
`false` uses CSS size, and a number applies a fixed pixel ratio to CSS size. Higher
resolutions use more GPU memory.

Set `useDevicePixels` when you create the context.

The backend may clamp dimensions that exceed its drawing-buffer limits.

To convert a CSS pixel to drawing-buffer coordinates, use:

```ts
const pixels = canvasContext.cssToDevicePixels([10, 20]);
```

## Types

### `CanvasContextProps`

| Property               | Type                                                 |                                                                                                                                        |
| ---------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `autoResize?` | `boolean` | Whether CSS and device pixel changes request a drawing buffer resize. Defaults to `true`. |
| `useDevicePixels?` | `boolean \| number` | Use physical pixels (`true`), CSS pixels (`false`), or a fixed ratio (`number`) when auto-resizing. |
| `pixelSizeSource?` | `'exact' \| 'css-dpr'` | How tracked device pixel size is derived for HTML canvases. Defaults to `'exact'`. |
| `width?` | `number` | Width in pixels of the canvas (if `canvas` is not supplied) |
| `height?` | `number` | Height in pixels of the canvas (if `canvas` is not supplied) |
| `canvas?` | `HTMLCanvasElement` \| `OffscreenCanvas` \| `string` | A new canvas will be created if not supplied. |
| `container?` | `HTMLElement \| string \| null` | Parent element or element ID for a new canvas. Defaults to `document.body`. |
| `visible?` | `boolean` | Visibility (only used if new canvas is created). |
| `alphaMode?` | `'opaque' \| 'premultiplied'` | WebGPU presentation alpha mode. |
| `colorSpace?` | `'srgb' \| 'display-p3'` | Presentation color space. Use `'display-p3'` for wide-gamut HDR output. |
| `colorFormat?` | `'rgba8unorm' \| 'bgra8unorm' \| 'rgba16float'` | Optional WebGPU presentation texture format. Use `'rgba16float'` to retain HDR values. |
| `toneMapping?` | `'standard' \| 'extended'` | WebGPU presentation tone mapping. `'extended'` preserves colors brighter than SDR white. |

### `autoResize: boolean`

When enabled, luma.gl requests a drawing buffer resize in response to observed size changes.
When disabled, luma.gl still tracks the canvas dimensions and accepts explicit
`setDrawingBufferSize()` requests. WebGL `attach()` defaults to `autoResize: false` when
creating a device. Reattaching to an existing device preserves its configuration.

### `useDevicePixels: boolean | number`

Whether the framebuffer backing this canvas context is auto resized using device pixels.

- `false` - Framebuffer is sized according to CSS pixel size.
- `true` - Framebuffer is sized according to the device pixel ratio reported by the browser.
- `number` - Drawing buffer uses CSS size multiplied by this fixed ratio.

### `pixelSizeSource: 'exact' | 'css-dpr'`

Controls how `CanvasContext` derives tracked device-pixel size for HTML canvases.

- `'exact'` - Prefer `ResizeObserver.devicePixelContentBoxSize` for pixel-perfect sizing.
- `'css-dpr'` - Use `Math.floor(cssSize * devicePixelRatio)` for compatibility with external overlays that size canvases this way.

## Fields

### `canvas: HTMLCanvasElement | OffscreenCanvas`

### `initialized: Promise<void>`

Resolves on the first HTML size measurement, including a hidden element, even with `autoResize: false`. Offscreen and Node contexts resolve at startup. Destroying an HTML context before its first measurement leaves this promise pending.

### `isInitialized: boolean`

Becomes `true` when the initial size is known. A measured canvas can still have zero width or height.

## Methods

### constructor

:::info
A `CanvasContext` should not be constructed directly. Supply `createCanvasContext` when creating a device and access it with `device.getDefaultCanvasContext()`. WebGPU also supports `device.createCanvasContext(...)` for additional renderable canvases.
:::

On `Device` instances that support it (see remarks below) additional canvas contexts are created using `device.createCanvasContext()`. Depending on options passed, this either:
- creates a new canvas element with the specified properties,
- or attaches the context to an existing canvas element

### getCurrentFramebufferOrNull(options?): Framebuffer | null

Applies pending resizes synchronously. Returns `null` for an empty canvas before acquiring a WebGPU texture, or if the acquired framebuffer has a zero dimension. The next call can draw normally once the owner restores a positive size. Backend errors still propagate. Accepts the same depth options as `getCurrentFramebuffer()`.

### cssToDevicePixels([x, y], yInvert = true, target?)

Returns the pixel rectangle covered by one CSS pixel. Each axis scales independently. Pass the picking framebuffer as `target` if its dimensions differ from the drawing buffer. Use `false` for a top-left origin.

### getCurrentFramebuffer(): Framebuffer

Acquires the current render target for a drawable canvas. Call once per redraw. If either dimension can be zero, use [`getCurrentFramebufferOrNull()`](#zero-sized-canvases).

### `setCSSSize(width, height)`

For integrations that render before the browser delivers its next resize notification, supply both CSS dimensions together. This updates logical coordinates without changing the DOM or requesting a drawing buffer resize. The next layout measurement replaces them.

### `getCSSSize(): [number, number]`

Returns the size in logical (CSS) units. This is useful when mapping DOM events (mouse clicks etc) to the canvas, as their coordinates will be in CSS units.

For an `OffscreenCanvas`, the initial logical size comes from the canvas dimensions. A host can update it with `setCSSSize()`.

### `getDevicePixelSize(): [number, number]`

Returns the size in pixels required to cover the canvas at the current device pixel resolution. Note that this value is just informational, the render buffer can be set to any value independently of this size.

### `getDrawingBufferSize(): [number, number]`

Returns the pending size if the canvas still matches the request's snapshot.
Otherwise it returns the current drawing buffer dimensions, even if another renderer
resized the canvas between frames. WebGL can allocate a smaller buffer than requested.
Reading the size leaves the canvas untouched. The framebuffer updates on acquisition.

### `setDrawingBufferSize(width: number, height: number): void`

Request a drawing surface resize, usually after the window has been resized. The resize is applied when the current framebuffer is acquired. If the canvas dimensions differ from their values at the latest pending request when it is applied, the current canvas dimensions take precedence. Repeating a pending request captures the current canvas dimensions again. Changes that return the canvas to the captured dimensions are not detected.

```typescript
canvasContext.setDrawingBufferSize(640, 480);
```

- **width**: New drawing surface width.
- **height**: New drawing surface height.

_Note: if `props.autoResize` is true, then automatic resizing is performed as size changes to the underlying canvas object are detected._
