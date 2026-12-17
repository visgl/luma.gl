# luma

Use `luma` to create a [Device](https://luma.gl/next/docs/packages/core/api/device.md) or attach to an existing GPU handle.

## Device Registration[​](#device-registration "Direct link to Device Registration")

Install the core package once. It includes the WebGL 2 and WebGPU adapters.

```
yarn add @luma.gl/core
```

Pass adapters to `createDevice()` for one request. Use `registerAdapters()` to make adapters available to subsequent requests.

## Usage[​](#usage "Direct link to Usage")

Use `best-available` to request WebGPU with WebGL 2 as a fallback. Wait for device creation before you start a render pass.

```
import {luma} from '@luma.gl/core/api';

import {webgl2Adapter} from '@luma.gl/core/webgl';

import {webgpuAdapter} from '@luma.gl/core/webgpu';



const device = await luma.createDevice({

  type: 'best-available',

  adapters: [webgpuAdapter, webgl2Adapter],

  createCanvasContext: true

});



const pass = device.beginRenderPass({clearColor: [0, 0, 1, 1]});

pass.end();

device.submit();
```

This example clears the canvas to blue. Call `device.destroy()` when the application stops using the device.

## Registering Adapters[​](#registering-adapters "Direct link to Registering Adapters")

This separate example registers one adapter and requires WebGPU.

```
import {luma} from '@luma.gl/core/api';

import {webgpuAdapter} from '@luma.gl/core/webgpu';



luma.registerAdapters([webgpuAdapter]);

const device = await luma.createDevice({type: 'webgpu', createCanvasContext: true});
```

## Types[​](#types "Direct link to Types")

### `CreateDeviceProps`[​](#createdeviceprops "Direct link to createdeviceprops")

Properties for creating a new device. See [`DeviceProps`](https://luma.gl/next/docs/packages/core/api/device.md#deviceprops) for device specific options.

```
type CreateDeviceProps = {

  /** Selects the type of device. `best-available` uses webgpu if available, then webgl. */

  type?: 'webgl' | 'webgpu' | 'null' | 'unknown' | 'best-available';

  /** List of device types. Will also search any pre-registered device backends */

  adapters?: Adapter[];

  /** Whether to wait for page to be loaded, which ensures that canvas contexts can refer to existing canvases by id (defaults to true) */

  waitForPageLoad?: boolean;

} & DeviceProps
```

### `AttachDeviceProps`[​](#attachdeviceprops "Direct link to attachdeviceprops")

Properties for attaching an existing WebGL context or WebGPU device to a new luma Device. See [`DeviceProps`](https://luma.gl/next/docs/packages/core/api/device.md#deviceprops) for device specific options.

```
export type AttachDeviceProps = {

  /** List of device types. Will also search any pre-registered device backends */

  adapters?: Adapter[];

} & DeviceProps;
```

## Methods[​](#methods "Direct link to Methods")

### `luma.createDevice()`[​](#lumacreatedevice "Direct link to lumacreatedevice")

```
createDevice(props?: CreateDeviceProps): Promise<Device>
```

To create a Device instance, the application calls `luma.createDevice()`.

* `type`: `'webgl' \| 'webgpu' \| 'best-available'`
* `adapters`: list of `Adapter` instances providing support for different GPU backends. Can be omitted if `luma.registerAdapters()` has been called.
* `...deviceProps`: See [`DeviceProps`](https://luma.gl/next/docs/packages/core/api/device.md#deviceprops) for device specific options.

Unless a device `type` is specified a `Device` will be created using the `'best-available'` adapter. luma.gl prefers WebGPU. If the browser exposes WebGPU but `navigator.gpu.requestAdapter()` returns `null`, luma.gl uses a supported, registered WebGL2 adapter when available. When a device arrives already lost, luma.gl retries once with a fresh WebGPU adapter before initializing the canvas. If the retry also returns a lost device or finds no adapter, a `best-available` request can fall back to a registered WebGL2 adapter. Explicit WebGPU limits prevent this startup-loss fallback. Explicit `type: 'webgpu'` requests report the failure. Rejected device requests and canvas initialization failures propagate in either selection mode.

Use [DeviceProps](https://luma.gl/next/docs/packages/core/api/device.md#deviceprops) to select features at creation. For example, to test the fallback path on a browser that supports parallel shader compilation:

```
import {luma} from '@luma.gl/core/api';

import {webgl2Adapter} from '@luma.gl/core/webgl';



const device = await luma.createDevice({

  type: 'webgl',

  adapters: [webgl2Adapter],

  createCanvasContext: true,

  disabledFeatures: ['parallel-shader-compile-webgl']

});
```

Omit `disabledFeatures` for automatic detection. See [DeviceFeatures](https://luma.gl/next/docs/packages/core/api/device-features.md) for how exclusions interact with required and optional features.

When `debug` is enabled in a browser and device creation fails, luma.gl displays the error in a browser alert. To enable debugging from a browser URL, including on a mobile device, append the `debug` query parameter (for example, `?debug`). An explicit `debug` prop passed to `createDevice()` takes precedence over this default.

Supply the adapter in the request or register it first. The browser must support the selected backend.

### `luma.attachDevice()`[​](#lumaattachdevice "Direct link to lumaattachdevice")

```
attachDevice(handle: unknown, props: AttachDeviceProps): Promise<Device>
```

A luma.gl Device can be attached to an externally created `WebGL2RenderingContext` or `GPUDevice`. This allows applications to use the luma.gl API to "interleave" rendering with other GPU libraries.

* `handle` - The externally created `WebGL2RenderingContext` or `GPUDevice` that should be attached to a luma `Device`.
* `adapters` - list of `Device` backend classes. Can be omitted if `luma.registerAdapters()` has been called.
* `...deviceProps`: See [`DeviceProps`](https://luma.gl/next/docs/packages/core/api/device.md#deviceprops) for device specific options.

When attaching a `GPUDevice`:

* `device.limits` and `device.features` come from the `GPUDevice`, so limits and features the application requested are preserved. When attaching a new wrapper, `disabledFeatures` filters the features luma.gl reports. Creation-time props such as `featureLevel: 'core-max'` and `optionalFeatures` cannot change an existing device.
* Pass `createCanvasContext: {canvas}` if the device will render to a canvas, for example when passing it to deck.gl's `new Deck({device})`. Unlike WebGL attachment, which wraps the context's own canvas and disables `autoResize` because the application already sizes it, a WebGPU canvas context is only created when requested and uses the same defaults as `luma.createDevice()`. Pass `autoResize: false` if the application sizes the canvas itself.
* If the application already configured the canvas, luma.gl reconfigures it for rendering and `device.destroy()` restores the application's configuration. Otherwise `device.destroy()` unconfigures the canvas.
* `device.destroy()` releases luma.gl's canvas context and error listener but does not destroy the `GPUDevice`, which the application still owns. Call `gpuDevice.destroy()` to release it.
* Because the `GPUDevice` stays alive, buffers, textures, and other resources created through the luma.gl `Device` also stay allocated after `device.destroy()`. Destroy them before destroying the device. (A device created by luma.gl releases them when its `GPUDevice` is destroyed.)
* Attaching the same `GPUDevice` again returns the existing luma.gl `Device` until that device is destroyed. Attaching a lost `GPUDevice` throws.
* `device.info.featureLevel` is `'core'` if the `GPUDevice` has the `core-features-and-limits` feature or `featureLevel: 'core'` is passed, and `'compatibility'` otherwise.
* luma.gl calls `preventDefault()` on `uncapturederror` events, which suppresses the browser's console warning for those errors, until `device.destroy()`.

Note that while you cannot directly attach a luma.gl `Device` to a WebGL 1 `WebGLRenderingContext`, you may be able to work around it using `luma.enforceWebGL2()`.

### `luma.registerAdapters()`[​](#lumaregisteradapters "Direct link to lumaregisteradapters")

```
registerAdapters(adapters: Adapter[]): void
```

Pre-registers one or more adapters so that they can be used to create `Device` instances against those GPU backends. The registered adapters types will be available to `luma.createDevice()` and `luma.attachDevice()` calls.

`luma.registerAdapters()` enables separation of the application code that registers GPU backends from the application code that creates adapters, so that device types do not have to be provided at `Device` create or attach time.

### `luma.enforceWebGL2()`[​](#lumaenforcewebgl2 "Direct link to lumaenforcewebgl2")

```
luma.enforceWebGL2(enforce: boolean = true, adapters: Adapter[]);
```

Overrides `HTMLCanvasElement.prototype.getContext()` to return WebGL2 contexts even when WebGL1 context are requested. Reversible with `luma.enforceWebGL2(false);`

Since luma.gl only supports WebGL2 contexts (`WebGL2RenderingContext`), it is not possible to call`luma.attachDevice()` on a WebGL1 context (`WebGLRenderingContext`).

This becomes a problem when using luma.gl with a WebGL library that always creates WebGL1 contexts (such as Mapbox GL JS v1). Calling `luma.enforceWebGL2()` before initializing the external library makes that library create a WebGL2 context, that luma.gl can then attach a Device to.

Note that the `webgl2Adapter` must either be pre-registered or supplied to the `luma.enforceWebGL2()` call.

caution

Since WebGL2 is a essentially a superset of WebGL1, a library written for WebGL 1 will often still work with a WebGL 2 context. However there may be issues if the external library relies on WebGL1 extensions that are not available in WebGL2. To make a WebGL 2 context support WebGL1-only extensions, those extensions would also need to be emulated on top of the WebGL 2 API, and this is not currently done.

## Remarks[​](#remarks "Direct link to Remarks")

Supply at least one adapter to `createDevice()` or `attachDevice()` if you did not register one.

### Device ownership[​](#device-ownership "Direct link to Device ownership")

`device.ownsHandle` reports whether the wrapper owns its native handle. A newly created device owns its handle by default, except when using implicit WebGL device reuse. A newly attached device borrows the handle by default. Pass `ownsHandle: true` when attaching to transfer ownership, or `ownsHandle: false` when creating to retain the native handle after wrapper teardown. Reusing an existing wrapper uses its original ownership setting. When multiple consumers share a canvas, leave destruction to the canvas owner.

Call `device.destroy()` once all consumers have finished. An owned WebGPU device destroys its native GPUDevice. An owned WebGL device requests context loss if the extension is available. Destroying a borrowed wrapper leaves its native handle available for another wrapper. Existing WebGL callers relying on implicit device reuse retain their previous teardown behavior until they specify ownership.
