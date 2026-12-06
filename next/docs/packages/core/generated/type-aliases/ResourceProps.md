# Type Alias: ResourceProps

> **ResourceProps** = `object`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:9](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L9)

Initial lifetime policy for a resource.

## Properties[​](#properties "Direct link to Properties")

### owner?[​](#owner "Direct link to owner?")

> `optional` **owner?**: [`Resource`](https://luma.gl/next/docs/packages/core/generated/classes/Resource.md) | `null`

Defined in: [modules/core/src/api/adapter/resources/resource.ts:11](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/resources/resource.ts#L11)

Omit to allow adoption, use null for caller-managed lifetime, or provide an owner.
