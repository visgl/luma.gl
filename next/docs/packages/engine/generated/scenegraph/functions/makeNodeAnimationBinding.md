# Function: makeNodeAnimationBinding()

> **makeNodeAnimationBinding**(`node`, `property`, `options?`): [`AnimationBinding`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/AnimationBinding.md)

Defined in: [modules/engine/src/scenegraph/node-animation-binding.ts:16](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/node-animation-binding.ts#L16)

Bind a property once to a node reference; playback does not resolve asset IDs.

## Parameters[​](#parameters "Direct link to Parameters")

### node[​](#node "Direct link to node")

[`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

### property[​](#property "Direct link to property")

[`NodeAnimationProperty`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/NodeAnimationProperty.md)

### options?[​](#options "Direct link to options?")

#### id?[​](#id "Direct link to id?")

`string`

ID when supplied.

#### onVisibilityChange?[​](#onvisibilitychange "Direct link to onVisibilityChange?")

() => `void`

On visibility change when supplied.

## Returns[​](#returns "Direct link to Returns")

[`AnimationBinding`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/AnimationBinding.md)
