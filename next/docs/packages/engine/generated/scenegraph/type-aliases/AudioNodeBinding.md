# Type Alias: AudioNodeBinding

> **AudioNodeBinding** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:156](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L156)

Data describing audio node binding.

## Properties[​](#properties "Direct link to Properties")

### emitterIndices?[​](#emitterindices "Direct link to emitterIndices?")

> `optional` **emitterIndices?**: readonly `number`\[]

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:160](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L160)

Indices of the referenced emitter entries.

***

### listener?[​](#listener "Direct link to listener?")

> `optional` **listener?**: `number`

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:162](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L162)

Listener when supplied.

***

### node[​](#node "Direct link to node")

> **node**: [`GroupNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/GroupNode.md)

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:158](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L158)

Node.

***

### zone?[​](#zone "Direct link to zone?")

> `optional` **zone?**: `Omit`<[`AudioEnvironmentZone`](https://luma.gl/next/docs/packages/engine/generated/api/type-aliases/AudioEnvironmentZone.md), `"worldMatrix"`>

Defined in: [modules/engine/src/scenegraph/controllers/audio-controller.ts:164](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/audio-controller.ts#L164)

Zone when supplied.
