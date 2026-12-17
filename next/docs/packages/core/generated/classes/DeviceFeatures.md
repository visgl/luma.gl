# Class: DeviceFeatures

Defined in: [modules/core/src/api/adapter/device.ts:272](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/device.ts#L272)

Set-like class for features (lets apps check for WebGL / WebGPU extensions)

## Constructors[​](#constructors "Direct link to Constructors")

### Constructor[​](#constructor "Direct link to Constructor")

> **new DeviceFeatures**(`features?`, `disabledFeatures?`): `DeviceFeatures`

Defined in: [modules/core/src/api/adapter/device.ts:276](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/device.ts#L276)

Snapshot the enabled capabilities so iteration and has() return the same set.

#### Parameters[​](#parameters "Direct link to Parameters")

##### features?[​](#features "Direct link to features?")

readonly [`DeviceFeature`](https://luma.gl/next/docs/packages/core/generated/type-aliases/DeviceFeature.md)\[] = `[]`

##### disabledFeatures?[​](#disabledfeatures "Direct link to disabledFeatures?")

readonly [`DeviceFeature`](https://luma.gl/next/docs/packages/core/generated/type-aliases/DeviceFeature.md)\[] = `[]`

#### Returns[​](#returns "Direct link to Returns")

`DeviceFeatures`

## Methods[​](#methods "Direct link to Methods")

### \[iterator]\()[​](#iterator "Direct link to \[iterator]()")

> **\[iterator]**(): `IterableIterator`<[`DeviceFeature`](https://luma.gl/next/docs/packages/core/generated/type-aliases/DeviceFeature.md)>

Defined in: [modules/core/src/api/adapter/device.ts:286](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/device.ts#L286)

#### Returns[​](#returns-1 "Direct link to Returns")

`IterableIterator`<[`DeviceFeature`](https://luma.gl/next/docs/packages/core/generated/type-aliases/DeviceFeature.md)>

***

### has()[​](#has "Direct link to has()")

> **has**(`feature`): `boolean`

Defined in: [modules/core/src/api/adapter/device.ts:290](https://github.com/visgl/luma.gl/blob/master/modules/core/src/api/adapter/device.ts#L290)

#### Parameters[​](#parameters-1 "Direct link to Parameters")

##### feature[​](#feature "Direct link to feature")

[`DeviceFeature`](https://luma.gl/next/docs/packages/core/generated/type-aliases/DeviceFeature.md)

#### Returns[​](#returns-2 "Direct link to Returns")

`boolean`
