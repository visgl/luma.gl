# Type Alias: AudioSourceProperties

> **AudioSourceProperties** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:18](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L18)

Data describing audio source properties.

## Properties[​](#properties "Direct link to Properties")

### channelInterpretation?[​](#channelinterpretation "Direct link to channelInterpretation?")

> `optional` **channelInterpretation?**: `ChannelInterpretation`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:30](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L30)

Channel interpretation when supplied.

***

### duration?[​](#duration "Direct link to duration?")

> `optional` **duration?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:22](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L22)

Duration when supplied.

***

### loopEnd?[​](#loopend "Direct link to loopEnd?")

> `optional` **loopEnd?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:28](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L28)

Loop end when supplied.

***

### loopStart?[​](#loopstart "Direct link to loopStart?")

> `optional` **loopStart?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:26](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L26)

Loop start when supplied.

***

### offset?[​](#offset "Direct link to offset?")

> `optional` **offset?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:24](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L24)

Offset when supplied.

***

### oscillator?[​](#oscillator "Direct link to oscillator?")

> `optional` **oscillator?**: `object`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:32](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L32)

Oscillator when supplied.

#### detune?[​](#detune "Direct link to detune?")

> `optional` **detune?**: `number`

Detune when supplied.

#### frequency?[​](#frequency "Direct link to frequency?")

> `optional` **frequency?**: `number`

Frequency when supplied.

#### periodicWave?[​](#periodicwave "Direct link to periodicWave?")

> `optional` **periodicWave?**: `object`

Periodic wave when supplied.

##### periodicWave.imag[​](#periodicwaveimag "Direct link to periodicWave.imag")

> **imag**: `number`\[]

Imag.

##### periodicWave.real[​](#periodicwavereal "Direct link to periodicWave.real")

> **real**: `number`\[]

Real.

#### pulseWidth?[​](#pulsewidth "Direct link to pulseWidth?")

> `optional` **pulseWidth?**: `number`

Pulse width when supplied.

#### type[​](#type "Direct link to type")

> **type**: `OscillatorType`

Discriminator for the kind of entry.

***

### when?[​](#when "Direct link to when?")

> `optional` **when?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:20](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L20)

When when supplied.
