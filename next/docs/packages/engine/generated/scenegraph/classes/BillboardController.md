# Class: BillboardController

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:54](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L54)

Camera-facing traversal over resolved scenegraph bindings.

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new BillboardController**(`props`): `BillboardController`

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:63](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L63)

Creates a billboard controller with the supplied inputs.

#### Parameters[​](#parameters "Direct link to Parameters")

##### props[​](#props "Direct link to props")

[`BillboardControllerProps`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/BillboardControllerProps.md)

#### Returns[​](#returns "Direct link to Returns")

`BillboardController`

## Methods[​](#methods "Direct link to Methods")

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:203](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L203)

Releases the resources managed by this object.

#### Returns[​](#returns-1 "Direct link to Returns")

`void`

***

### getDrawEntries()[​](#getdrawentries "Direct link to getDrawEntries()")

> **getDrawEntries**(`options`): [`BillboardDrawEntry`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/BillboardDrawEntry.md)\[]

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:79](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L79)

Derive transforms after animation, without mutating source or runtime node matrices.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### options[​](#options "Direct link to options")

###### cameraId?[​](#cameraid "Direct link to cameraId?")

`string`

Camera ID when supplied.

###### sceneIndex?[​](#sceneindex "Direct link to sceneIndex?")

`number`

Index of the scene.

###### viewMatrix[​](#viewmatrix "Direct link to viewMatrix")

`NumericArray`

Transform from world space into camera space.

#### Returns[​](#returns-2 "Direct link to Returns")

[`BillboardDrawEntry`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/BillboardDrawEntry.md)\[]

***

### resetCamera()[​](#resetcamera "Direct link to resetCamera()")

> **resetCamera**(`cameraId?`): `void`

Defined in: [modules/engine/src/scenegraph/controllers/billboard-controller.ts:198](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/billboard-controller.ts#L198)

Reset reference depths when replacing a camera or detaching/re-attaching a scene.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### cameraId?[​](#cameraid-1 "Direct link to cameraId?")

`string` = `'default'`

#### Returns[​](#returns-3 "Direct link to Returns")

`void`
