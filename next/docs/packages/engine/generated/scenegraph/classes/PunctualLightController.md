# Class: PunctualLightController

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:44](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L44)

Projects bound lights using live node transforms and inherited visibility.

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new PunctualLightController**(`bindings`, `useByteColors?`): `PunctualLightController`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:49](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L49)

Creates a punctual light controller with the supplied inputs.

#### Parameters[​](#parameters "Direct link to Parameters")

##### bindings[​](#bindings "Direct link to bindings")

readonly [`PunctualLightBinding`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/PunctualLightBinding.md)\[]

Bindings.

##### useByteColors?[​](#usebytecolors "Direct link to useByteColors?")

`boolean` = `true`

Whether to use byte colors.

#### Returns[​](#returns "Direct link to Returns")

`PunctualLightController`

## Properties[​](#properties "Direct link to Properties")

### lights[​](#lights "Direct link to lights")

> `readonly` **lights**: `Light`\[] = `[]`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:46](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L46)

Lights.

## Methods[​](#methods "Direct link to Methods")

### getSceneLights()[​](#getscenelights "Direct link to getSceneLights()")

> **getSceneLights**(`scene`): `Light`\[]

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:65](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L65)

Projects visible lights that belong to the selected scene.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### scene[​](#scene "Direct link to scene")

[`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

#### Returns[​](#returns-1 "Direct link to Returns")

`Light`\[]

***

### update()[​](#update "Direct link to update()")

> **update**(): `void`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:59](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L59)

Refreshes the stable light array after node or light properties change.

#### Returns[​](#returns-2 "Direct link to Returns")

`void`
