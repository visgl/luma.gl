# Interface: ScenegraphTransformSource

Defined in: [modules/engine/src/scenegraph/transform-source.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/transform-source.ts#L32)

Generic GPU transform producer. Returning null selects authored scene transforms.

## Methods[​](#methods "Direct link to Methods")

### getFrame()[​](#getframe "Direct link to getFrame()")

> **getFrame**(): [`ScenegraphTransformFrame`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphTransformFrame.md) | `null`

Defined in: [modules/engine/src/scenegraph/transform-source.ts:34](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/transform-source.ts#L34)

Returns frame.

#### Returns[​](#returns "Direct link to Returns")

[`ScenegraphTransformFrame`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphTransformFrame.md) | `null`
