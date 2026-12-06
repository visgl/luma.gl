# Devices

A GPU device manages resources, submits work, and exposes the capabilities of its backend.
Use [`luma.createDevice()`](../luma.md) to create a device with a WebGPU or WebGL [adapter](../adapter.md).

- [Device class](../device.md) documents resource creation, command submission, canvas setup, and device loss.
- [DeviceFeatures](../device-features.mdx), [DeviceInfo](../device-info.mdx), and [DeviceLimits](../device-limits.mdx) describe what the device supports.
- [CanvasContext](../canvas-context.md) and [PresentationContext](../presentation-context.md) connect a device to a presentation surface.
