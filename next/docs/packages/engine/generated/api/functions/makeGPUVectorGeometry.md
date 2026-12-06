# Function: makeGPUVectorGeometry()

> **makeGPUVectorGeometry**(`device`, `geometry`, `lifetime?`): [`GPUVectorGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorGeometry.md)

Defined in: [modules/engine/src/api/geometry/gpu-vector-geometry-adapter.ts:17](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/geometry/gpu-vector-geometry-adapter.ts#L17)

Interleaves and uploads CPU geometry for use with GPUVectorModel. The returned geometry owns its uploaded buffers. Supply an owner to share it, or null to retain caller-managed lifetime. Without an owner, the result is available for adoption.

## Parameters[​](#parameters "Direct link to Parameters")

### device[​](#device "Direct link to device")

`Device`

### geometry[​](#geometry "Direct link to geometry")

`Geometry`

### lifetime?[​](#lifetime "Direct link to lifetime?")

`ResourceProps`

## Returns[​](#returns "Direct link to Returns")

[`GPUVectorGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorGeometry.md)
