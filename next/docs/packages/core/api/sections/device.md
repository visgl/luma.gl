# Devices

A GPU device manages resources, submits work, and exposes the capabilities of its backend. Use [`luma.createDevice()`](https://luma.gl/next/docs/packages/core/api/luma.md) to create a device with a WebGPU or WebGL [adapter](https://luma.gl/next/docs/packages/core/api/adapter.md).

* [Device class](https://luma.gl/next/docs/packages/core/api/device.md) documents resource creation, command submission, canvas setup, and device loss.
* [DeviceFeatures](https://luma.gl/next/docs/packages/core/api/device-features.md), [DeviceInfo](https://luma.gl/next/docs/packages/core/api/device-info.md), and [DeviceLimits](https://luma.gl/next/docs/packages/core/api/device-limits.md) describe what the device supports.
* [CanvasContext](https://luma.gl/next/docs/packages/core/api/canvas-context.md) and [PresentationContext](https://luma.gl/next/docs/packages/core/api/presentation-context.md) connect a device to a presentation surface.
