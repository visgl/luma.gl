# Class: AudioController

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:208](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L208)

Scene-bound Web Audio playback, independent of the asset format and GPU backend.

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new AudioController**(`options`): `AudioController`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:260](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L260)

Creates an audio controller with the supplied inputs.

#### Parameters[​](#parameters "Direct link to Parameters")

##### options[​](#options "Direct link to options")

[`AudioControllerOptions`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/AudioControllerOptions.md)

#### Returns[​](#returns "Direct link to Returns")

`AudioController`

## Properties[​](#properties "Direct link to Properties")

### definition[​](#definition "Direct link to definition")

> `readonly` **definition**: [`AudioDefinition`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/AudioDefinition.md)

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:212](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L212)

Definition.

***

### gain[​](#gain "Direct link to gain")

> `readonly` **gain**: `GainNode`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:210](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L210)

Gain.

## Methods[​](#methods "Direct link to Methods")

### destroy()[​](#destroy "Direct link to destroy()")

> **destroy**(): `void`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:548](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L548)

Disconnect owned nodes and cancel pending loads; never closes the borrowed context.

#### Returns[​](#returns-1 "Direct link to Returns")

`void`

***

### initialize()[​](#initialize "Direct link to initialize()")

> **initialize**(): `Promise`<`void`>

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:309](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L309)

Fetch and decode once. Safe to call repeatedly; does not start playback.

#### Returns[​](#returns-2 "Direct link to Returns")

`Promise`<`void`>

***

### play()[​](#play "Direct link to play()")

> **play**(`options?`): `Promise`<`void`>

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:319](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L319)

Restart sources. Resume the application's AudioContext from a user gesture first.

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### options?[​](#options-1 "Direct link to options?")

###### autoplayOnly?[​](#autoplayonly "Direct link to autoplayOnly?")

`boolean`

Whether autoplay only applies.

###### restart?[​](#restart "Direct link to restart?")

`boolean`

Whether restart applies.

###### sourceIndices?[​](#sourceindices "Direct link to sourceIndices?")

readonly `number`\[]

Indices of the referenced source entries.

#### Returns[​](#returns-3 "Direct link to Returns")

`Promise`<`void`>

***

### setGraphGain()[​](#setgraphgain "Direct link to setGraphGain()")

> **setGraphGain**(`graphIndex`, `nodeIndex`, `gain`): `void`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:354](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L354)

Change a graph gain using its authored interpolation and duration.

#### Parameters[​](#parameters-2 "Direct link to Parameters")

##### graphIndex[​](#graphindex "Direct link to graphIndex")

`number`

##### nodeIndex[​](#nodeindex "Direct link to nodeIndex")

`number`

##### gain[​](#gain-1 "Direct link to gain")

`number`

#### Returns[​](#returns-4 "Direct link to Returns")

`void`

***

### stop()[​](#stop "Direct link to stop()")

> **stop**(): `void`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:428](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L428)

Performs the stop operation.

#### Returns[​](#returns-5 "Direct link to Returns")

`void`

***

### update()[​](#update "Direct link to update()")

> **update**(`listenerMatrix`): `void`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:445](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L445)

Call after animation updates, with the camera's inverse view matrix. Distances are in meters.

#### Parameters[​](#parameters-3 "Direct link to Parameters")

##### listenerMatrix[​](#listenermatrix "Direct link to listenerMatrix")

`Matrix4`

#### Returns[​](#returns-6 "Direct link to Returns")

`void`
