# Class: AreaLightController

Defined in: [modules/engine/src/scenegraph/controllers/area-light-controller.ts:44](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/area-light-controller.ts#L44)

Resolves visible area-light instances from the current scenegraph transforms.

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new AreaLightController**(`__namedParameters`): `AreaLightController`

Defined in: [modules/engine/src/scenegraph/controllers/area-light-controller.ts:53](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/area-light-controller.ts#L53)

Creates an area light controller with the supplied inputs.

#### Parameters[​](#parameters "Direct link to Parameters")

##### \_\_namedParameters[​](#__namedparameters "Direct link to __namedParameters")

[`AreaLightControllerProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/AreaLightControllerProps.md)

#### Returns[​](#returns "Direct link to Returns")

`AreaLightController`

## Methods[​](#methods "Direct link to Methods")

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/engine/src/scenegraph/controllers/area-light-controller.ts:127](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/area-light-controller.ts#L127)

Releases the resources managed by this object.

#### Returns[​](#returns-1 "Direct link to Returns")

`void`

***

### getLights()[​](#getlights "Direct link to getLights()")

> **getLights**(`sceneIndex?`): `AreaLight`\[]

Defined in: [modules/engine/src/scenegraph/controllers/area-light-controller.ts:73](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/area-light-controller.ts#L73)

Recompute after animation. Scale controls size uniformly and does not change emitting rotation.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### sceneIndex?[​](#sceneindex "Direct link to sceneIndex?")

`number` = `0`

#### Returns[​](#returns-2 "Direct link to Returns")

`AreaLight`\[]
