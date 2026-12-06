# Type Alias: ModelProps

> **ModelProps** = `Omit`<[`GPUVectorModelProps`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/GPUVectorModelProps.md), `"geometry"`> & `object`

Defined in: [modules/engine/src/api/model/model.ts:21](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/api/model/model.ts#L21)

Properties for the high-level rendering model.

## Type Declaration[​](#type-declaration "Direct link to Type Declaration")

### geometry?[​](#geometry "Direct link to geometry?")

> `optional` **geometry?**: [`GPUVectorGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUVectorGeometry.md) | [`GPUGeometry`](https://luma.gl/next/docs/packages/engine/generated/api/classes/GPUGeometry.md) | `Geometry` | `null`

CPU geometry is uploaded into model-owned storage. Unowned GPU geometry is adopted. GPU geometry with an existing owner or an explicit null owner is borrowed.

### material?[​](#material "Direct link to material?")

> `optional` **material?**: [`Material`](https://luma.gl/next/docs/packages/engine/generated/materials/classes/Material.md)

Material-owned group-3 bindings and uniforms.

### sourceGeometry?[​](#sourcegeometry "Direct link to sourceGeometry?")

> `optional` **sourceGeometry?**: `Geometry`

Optional CPU geometry retained for consumers of an adapted GPU geometry.
