# Class: PunctualLightController

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L32)

Projects bound lights using live node transforms and inherited visibility.

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new PunctualLightController**(`bindings`, `useByteColors?`): `PunctualLightController`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L35)

#### Parameters[​](#parameters "Direct link to Parameters")

##### bindings[​](#bindings "Direct link to bindings")

readonly [`PunctualLightBinding`](https://luma.gl/next/docs/api-reference/generated/engine/scenegraph/type-aliases/PunctualLightBinding.md)\[]

##### useByteColors?[​](#usebytecolors "Direct link to useByteColors?")

`boolean` = `true`

#### Returns[​](#returns "Direct link to Returns")

`PunctualLightController`

## Properties[​](#properties "Direct link to Properties")

### lights[​](#lights "Direct link to lights")

> `readonly` **lights**: `Light`\[] = `[]`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:33](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L33)

## Methods[​](#methods "Direct link to Methods")

### getSceneLights()[​](#getscenelights "Direct link to getSceneLights()")

> **getSceneLights**(`scene`): `Light`\[]

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:49](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L49)

Projects visible lights that belong to the selected scene.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### scene[​](#scene "Direct link to scene")

[`GroupNode`](https://luma.gl/next/docs/api-reference/generated/engine/scenegraph/classes/GroupNode.md)

#### Returns[​](#returns-1 "Direct link to Returns")

`Light`\[]

***

### update()[​](#update "Direct link to update()")

> **update**(): `void`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:43](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L43)

Refreshes the stable light array after node or light properties change.

#### Returns[​](#returns-2 "Direct link to Returns")

`void`
