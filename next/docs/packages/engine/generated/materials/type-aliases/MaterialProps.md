# Type Alias: MaterialProps\<TModuleProps, TBindings>

> **MaterialProps**<`TModuleProps`, `TBindings`> = `object`

Defined in: [modules/engine/src/materials/material.ts:54](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L54)

Construction props for one typed [Material](https://luma.gl/next/docs/packages/engine/generated/materials/classes/Material.md).

## Type Parameters[​](#type-parameters "Direct link to Type Parameters")

### TModuleProps[​](#tmoduleprops "Direct link to TModuleProps")

`TModuleProps` *extends* `MaterialModuleProps` = `MaterialModuleProps`

### TBindings[​](#tbindings "Direct link to TBindings")

`TBindings` *extends* `MaterialBindings` = `MaterialBindings`

## Properties[​](#properties "Direct link to Properties")

### bindings?[​](#bindings "Direct link to bindings?")

> `optional` **bindings?**: `Partial`<`TBindings`>

Defined in: [modules/engine/src/materials/material.ts:67](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L67)

Initial material-owned resource bindings.

***

### factory?[​](#factory "Direct link to factory?")

> `optional` **factory?**: [`MaterialFactory`](https://luma.gl/next/docs/packages/engine/generated/materials/classes/MaterialFactory.md)<`TModuleProps`, `TBindings`>

Defined in: [modules/engine/src/materials/material.ts:61](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L61)

Factory that owns the material schema.

***

### id?[​](#id "Direct link to id?")

> `optional` **id?**: `string`

Defined in: [modules/engine/src/materials/material.ts:59](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L59)

Optional application-provided identifier.

***

### modules?[​](#modules "Direct link to modules?")

> `optional` **modules?**: `ShaderModule`\[]

Defined in: [modules/engine/src/materials/material.ts:65](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L65)

Shader modules used when a factory is not supplied.

***

### shaderInputs?[​](#shaderinputs "Direct link to shaderInputs?")

> `optional` **shaderInputs?**: [`ShaderInputs`](https://luma.gl/next/docs/packages/engine/generated/api/classes/ShaderInputs.md)<`TModuleProps`>

Defined in: [modules/engine/src/materials/material.ts:63](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/materials/material.ts#L63)

Optional pre-created shader inputs for the material modules.
