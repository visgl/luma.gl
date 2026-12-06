# Type Alias: AudioControllerOptions

> **AudioControllerOptions** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:126](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L126)

Options for audio controller.

## Properties[​](#properties "Direct link to Properties")

### activeCameraNode?[​](#activecameranode "Direct link to activeCameraNode?")

> `optional` **activeCameraNode?**: [`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:148](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L148)

Authored camera node used for environment listener selection.

***

### activeListener?[​](#activelistener "Direct link to activeListener?")

> `optional` **activeListener?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:140](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L140)

Active listener when supplied.

***

### audioContext[​](#audiocontext "Direct link to audioContext")

> **audioContext**: `BaseAudioContext`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:144](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L144)

Borrowed context; the application resumes and closes it. No context is created implicitly.

***

### baseUrl[​](#baseurl "Direct link to baseUrl")

> **baseUrl**: `string`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:146](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L146)

Absolute base URL, used to resolve external audio.

***

### defaultEnvironment?[​](#defaultenvironment "Direct link to defaultEnvironment?")

> `optional` **defaultEnvironment?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:142](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L142)

Default environment when supplied.

***

### definition[​](#definition "Direct link to definition")

> **definition**: [`AudioDefinition`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/AudioDefinition.md)

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:130](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L130)

Definition.

***

### emitterIndices?[​](#emitterindices "Direct link to emitterIndices?")

> `optional` **emitterIndices?**: readonly `number`\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:136](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L136)

Indices of the referenced emitter entries.

***

### environment?[​](#environment "Direct link to environment?")

> `optional` **environment?**: [`AudioEnvironmentDefinition`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/AudioEnvironmentDefinition.md)

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:138](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L138)

Environment when supplied.

***

### fetch?[​](#fetch "Direct link to fetch?")

> `optional` **fetch?**: *typeof* `fetch`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:152](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L152)

Fetch when supplied.

***

### graphs?[​](#graphs "Direct link to graphs?")

> `optional` **graphs?**: readonly [`AudioGraphDefinition`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/AudioGraphDefinition.md)\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:132](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L132)

Graphs when supplied.

***

### listenerPose?[​](#listenerpose "Direct link to listenerPose?")

> `optional` **listenerPose?**: `"authored"` | `"viewer"`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:150](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L150)

Use the application viewer pose while retaining authored listener audio properties.

***

### nodes?[​](#nodes "Direct link to nodes?")

> `optional` **nodes?**: readonly [`AudioNodeBinding`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/AudioNodeBinding.md)\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:134](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L134)

Nodes when supplied.

***

### scene[​](#scene "Direct link to scene")

> **scene**: [`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:128](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L128)

Scene.
