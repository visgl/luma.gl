# Function: orderDrawsByBlend()

> **orderDrawsByBlend**<`DrawT`>(`draws`, `isBlended`): `DrawT`\[]

Defined in: [modules/engine/src/scenegraph/scene-draw-order.ts:36](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/scene-draw-order.ts#L36)

Returns draws with blending disabled first, then blended draws. Preserves input order within each group and leaves the input unchanged. Classify each draw using its material state. An undefined result means blending is disabled.

## Type Parameters[​](#type-parameters "Direct link to Type Parameters")

### DrawT[​](#drawt "Direct link to DrawT")

`DrawT`

## Parameters[​](#parameters "Direct link to Parameters")

### draws[​](#draws "Direct link to draws")

readonly `DrawT`\[]

### isBlended[​](#isblended "Direct link to isBlended")

(`draw`) => `boolean` | `undefined`

## Returns[​](#returns "Direct link to Returns")

`DrawT`\[]
