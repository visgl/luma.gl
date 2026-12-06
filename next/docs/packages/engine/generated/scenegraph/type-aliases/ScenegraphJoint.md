# Type Alias: ScenegraphJoint

> **ScenegraphJoint** = `object`

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:21](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L21)

Data describing scenegraph joint.

## Properties[​](#properties "Direct link to Properties")

### collideConnected?[​](#collideconnected "Direct link to collideConnected?")

> `optional` **collideConnected?**: `boolean`

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:33](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L33)

Whether collide connected applies.

***

### drives?[​](#drives "Direct link to drives?")

> `optional` **drives?**: readonly [`ScenegraphJointDrive`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphJointDrive.md)\[]

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:31](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L31)

Drives when supplied.

***

### enabled?[​](#enabled "Direct link to enabled?")

> `optional` **enabled?**: `boolean`

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:35](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L35)

Whether this behavior is enabled.

***

### first[​](#first "Direct link to first")

> **first**: [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:25](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L25)

First.

***

### id?[​](#id "Direct link to id?")

> `optional` **id?**: `string`

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:23](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L23)

Instance-local actuator identifier shared by this attachment’s drive axes.

***

### limits?[​](#limits "Direct link to limits?")

> `optional` **limits?**: readonly [`ScenegraphJointLimit`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/ScenegraphJointLimit.md)\[]

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:29](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L29)

Limits when supplied.

***

### second[​](#second "Direct link to second")

> **second**: [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/classes/ScenegraphNode.md)

Defined in: [modules/engine/src/scenegraph/controllers/joint-controller.ts:27](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/controllers/joint-controller.ts#L27)

Second.
