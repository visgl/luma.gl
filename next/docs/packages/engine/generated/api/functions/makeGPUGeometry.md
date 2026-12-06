# Function: makeGPUGeometry()

> **makeGPUGeometry**(`device`, `geometry`, `lifetime?`): [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md)

Defined in: [modules/engine/src/api/geometry/gpu-geometry.ts:122](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-geometry.ts#L122)

Converts CPU geometry into GPU geometry.

CPU `Geometry` input is interleaved before upload so the resulting `GPUGeometry` has one vertex buffer plus an optional index buffer. The lifetime policy applies to newly uploaded geometry. Passing a `GPUGeometry` returns the original instance with its existing owner.

## Parameters[​](#parameters "Direct link to Parameters")

### device[​](#device "Direct link to device")

`Device`

### geometry[​](#geometry "Direct link to geometry")

`Geometry` | [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md)

### lifetime?[​](#lifetime "Direct link to lifetime?")

`ResourceProps`

## Returns[​](#returns "Direct link to Returns")

[`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md)
