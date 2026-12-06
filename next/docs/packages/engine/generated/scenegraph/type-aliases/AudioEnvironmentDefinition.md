# Type Alias: AudioEnvironmentDefinition

> **AudioEnvironmentDefinition** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:167](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L167)

Data describing audio environment definition.

## Properties[​](#properties "Direct link to Properties")

### environments?[​](#environments "Direct link to environments?")

> `optional` **environments?**: `object`\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:176](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L176)

Environments when supplied.

#### reverb?[​](#reverb "Direct link to reverb?")

> `optional` **reverb?**: [`AudioParametricReverb`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/AudioParametricReverb.md) & `object`

Reverb when supplied.

##### Type Declaration[​](#type-declaration "Direct link to Type Declaration")

###### audio?[​](#audio "Direct link to audio?")

> `optional` **audio?**: `number`

Audio when supplied.

###### mix?[​](#mix "Direct link to mix?")

> `optional` **mix?**: `number`

Mix when supplied.

###### normalize?[​](#normalize "Direct link to normalize?")

> `optional` **normalize?**: `boolean`

Whether normalize applies.

###### type?[​](#type "Direct link to type?")

> `optional` **type?**: `string`

Discriminator for the kind of entry.

***

### listeners?[​](#listeners "Direct link to listeners?")

> `optional` **listeners?**: `object`\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:169](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L169)

Listeners when supplied.

#### gain?[​](#gain "Direct link to gain?")

> `optional` **gain?**: `number`

Gain when supplied.

#### spatializationModel?[​](#spatializationmodel "Direct link to spatializationModel?")

> `optional` **spatializationModel?**: `string`

Spatialization model when supplied.
