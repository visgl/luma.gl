# Type Alias: AudioDefinition

> **AudioDefinition** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:52](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L52)

Source-independent audio assets, scheduled sources, and spatial emitters.

## Properties[​](#properties "Direct link to Properties")

### audio[​](#audio "Direct link to audio")

> **audio**: `object`\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:54](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L54)

Embedded bytes are borrowed; only selected clips are copied before decode can detach them.

#### data?[​](#data "Direct link to data?")

> `optional` **data?**: `ArrayBuffer` | `ArrayBufferView`

Data when supplied.

#### mimeType?[​](#mimetype "Direct link to mimeType?")

> `optional` **mimeType?**: `string`

Media type of the encoded payload.

#### uri?[​](#uri "Direct link to uri?")

> `optional` **uri?**: `string`

URI when supplied.

***

### emitters[​](#emitters "Direct link to emitters")

> **emitters**: `object`\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:78](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L78)

Emitters.

#### environment?[​](#environment "Direct link to environment?")

> `optional` **environment?**: `object`

Environment when supplied.

##### environment.directLevel?[​](#environmentdirectlevel "Direct link to environment.directLevel?")

> `optional` **directLevel?**: `number`

Direct level when supplied.

##### environment.environment?[​](#environmentenvironment "Direct link to environment.environment?")

> `optional` **environment?**: `number`

Environment when supplied.

##### environment.reverbLevel?[​](#environmentreverblevel "Direct link to environment.reverbLevel?")

> `optional` **reverbLevel?**: `number`

Reverb level when supplied.

#### gain?[​](#gain "Direct link to gain?")

> `optional` **gain?**: `number`

Gain when supplied.

#### name?[​](#name "Direct link to name?")

> `optional` **name?**: `string`

Optional author-provided name.

#### positional?[​](#positional "Direct link to positional?")

> `optional` **positional?**: `object`

Positional when supplied.

##### positional.airAbsorption?[​](#positionalairabsorption "Direct link to positional.airAbsorption?")

> `optional` **airAbsorption?**: `object`

Air absorption when supplied.

##### positional.airAbsorption.cutoffAtMaxDistance?[​](#positionalairabsorptioncutoffatmaxdistance "Direct link to positional.airAbsorption.cutoffAtMaxDistance?")

> `optional` **cutoffAtMaxDistance?**: `number`

Cutoff at max distance when supplied.

##### positional.airAbsorption.enabled?[​](#positionalairabsorptionenabled "Direct link to positional.airAbsorption.enabled?")

> `optional` **enabled?**: `boolean`

Whether this behavior is enabled.

##### positional.coneInnerAngle?[​](#positionalconeinnerangle "Direct link to positional.coneInnerAngle?")

> `optional` **coneInnerAngle?**: `number`

Cone inner angle when supplied.

##### positional.coneOuterAngle?[​](#positionalconeouterangle "Direct link to positional.coneOuterAngle?")

> `optional` **coneOuterAngle?**: `number`

Cone outer angle when supplied.

##### positional.coneOuterGain?[​](#positionalconeoutergain "Direct link to positional.coneOuterGain?")

> `optional` **coneOuterGain?**: `number`

Cone outer gain when supplied.

##### positional.distanceModel?[​](#positionaldistancemodel "Direct link to positional.distanceModel?")

> `optional` **distanceModel?**: `DistanceModelType`

Distance model when supplied.

##### positional.maxDistance?[​](#positionalmaxdistance "Direct link to positional.maxDistance?")

> `optional` **maxDistance?**: `number`

Max distance when supplied.

##### positional.refDistance?[​](#positionalrefdistance "Direct link to positional.refDistance?")

> `optional` **refDistance?**: `number`

Ref distance when supplied.

##### positional.rolloffFactor?[​](#positionalrollofffactor "Direct link to positional.rolloffFactor?")

> `optional` **rolloffFactor?**: `number`

Rolloff factor when supplied.

##### positional.shapeType?[​](#positionalshapetype "Direct link to positional.shapeType?")

> `optional` **shapeType?**: `"omnidirectional"` | `"cone"`

Shape type when supplied.

#### sources?[​](#sources "Direct link to sources?")

> `optional` **sources?**: `number`\[]

Sources when supplied.

#### type[​](#type "Direct link to type")

> **type**: `"global"` | `"positional"`

Discriminator for the kind of entry.

***

### sources[​](#sources-1 "Direct link to sources")

> **sources**: `object`\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:63](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L63)

Sources.

#### audio?[​](#audio-1 "Direct link to audio?")

> `optional` **audio?**: `number`

Audio when supplied.

#### autoPlay?[​](#autoplay "Direct link to autoPlay?")

> `optional` **autoPlay?**: `boolean`

Whether playback starts automatically.

#### gain?[​](#gain-1 "Direct link to gain?")

> `optional` **gain?**: `number`

Gain when supplied.

#### graph?[​](#graph "Direct link to graph?")

> `optional` **graph?**: [`AudioSourceProperties`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/AudioSourceProperties.md)

Graph when supplied.

#### loop?[​](#loop "Direct link to loop?")

> `optional` **loop?**: `boolean`

Whether playback repeats at the end.

#### playbackRate?[​](#playbackrate "Direct link to playbackRate?")

> `optional` **playbackRate?**: `number`

Playback rate when supplied.
