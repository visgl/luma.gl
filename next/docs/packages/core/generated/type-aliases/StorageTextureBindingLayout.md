# Type Alias: StorageTextureBindingLayout

> **StorageTextureBindingLayout** = `object`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:137

## Properties[​](#properties "Direct link to Properties")

### access?[​](#access "Direct link to access?")

> `optional` **access?**: `"write-only"` | `"read-only"` | `"read-write"`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:147

***

### format[​](#format "Direct link to format")

> **format**: [`TextureFormat`](https://luma.gl/next/docs/packages/core/generated/type-aliases/TextureFormat.md)

Defined in: modules/shaders/dist/types/shader-layout.d.ts:148

***

### group[​](#group "Direct link to group")

> **group**: `number`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:142

Bind group index. Always 0 in WebGL

***

### location[​](#location "Direct link to location")

> **location**: `number`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:144

Binding index within the bind group

***

### name[​](#name "Direct link to name")

> **name**: `string`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:140

Name of the binding. Used by luma to map bindings by name

***

### type[​](#type "Direct link to type")

> **type**: `"storage"`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:138

***

### viewDimension?[​](#viewdimension "Direct link to viewDimension?")

> `optional` **viewDimension?**: `"1d"` | `"2d"` | `"2d-array"` | `"cube"` | `"cube-array"` | `"3d"`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:149

***

### visibility?[​](#visibility "Direct link to visibility?")

> `optional` **visibility?**: `number`

Defined in: modules/shaders/dist/types/shader-layout.d.ts:146

Which shader stages can access this binding
