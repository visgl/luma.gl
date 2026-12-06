# Type Alias: PunctualLightDefinition

> **PunctualLightDefinition** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:17](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L17)

Light parameters in local space with normalized RGB color.

## Properties[​](#properties "Direct link to Properties")

### color?[​](#color "Direct link to color?")

> `optional` **color?**: \[`number`, `number`, `number`]

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:21](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L21)

Color when supplied.

***

### intensity?[​](#intensity "Direct link to intensity?")

> `optional` **intensity?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:23](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L23)

Intensity when supplied.

***

### range?[​](#range "Direct link to range?")

> `optional` **range?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:25](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L25)

Range when supplied.

***

### spot?[​](#spot "Direct link to spot?")

> `optional` **spot?**: `object`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:27](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L27)

Spot when supplied.

#### innerConeAngle?[​](#innerconeangle "Direct link to innerConeAngle?")

> `optional` **innerConeAngle?**: `number`

Inner cone angle when supplied.

#### outerConeAngle?[​](#outerconeangle "Direct link to outerConeAngle?")

> `optional` **outerConeAngle?**: `number`

Outer cone angle when supplied.

***

### type[​](#type "Direct link to type")

> **type**: `"directional"` | `"point"` | `"spot"`

Defined in: [modules/engine/src/scenegraph/controllers/punctual-light-controller.ts:19](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/punctual-light-controller.ts#L19)

Discriminator for the kind of entry.
