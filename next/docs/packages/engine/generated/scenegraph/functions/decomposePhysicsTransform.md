# Function: decomposePhysicsTransform()

> **decomposePhysicsTransform**(`matrix`): `object`

Defined in: [modules/engine/src/scenegraph/physics-transforms.ts:38](https://github.com/visgl/luma.gl/blob/master/modules/engine/src/scenegraph/physics-transforms.ts#L38)

Resolve affine TRS; reflection stays in signed scale and shear is rejected.

## Parameters[​](#parameters "Direct link to Parameters")

### matrix[​](#matrix "Direct link to matrix")

`Matrix4`

## Returns[​](#returns "Direct link to Returns")

### position[​](#position "Direct link to position")

> **position**: [`PhysicsVector`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/PhysicsVector.md)

Position in the supplied matrix's coordinate space.

### rotation[​](#rotation "Direct link to rotation")

> **rotation**: [`PhysicsRotation`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/PhysicsRotation.md)

Rotation in the supplied matrix's coordinate space.

### scale[​](#scale "Direct link to scale")

> **scale**: [`PhysicsVector`](https://luma.gl/next/docs/packages/engine/generated/scenegraph/type-aliases/PhysicsVector.md)

Scale in the supplied matrix's coordinate space.
