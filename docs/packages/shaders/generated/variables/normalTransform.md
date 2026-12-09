# Variable: normalTransform

> `const` **normalTransform**: `object`

Defined in: [modules/math/normal-transform/normal-transform.ts:11](https://github.com/visgl/luma.gl/blob/master/modules/shaders/src/modules/math/normal-transform/normal-transform.ts#L11)

Provides `normalTransform_direction`, a GLSL and WGSL vertex helper for transforming normals. The result has the inverse-transpose direction for nonsingular transforms, including mirrors. It is unnormalized and uses cofactors so singular transforms do not require division by zero.

## Type Declaration[​](#type-declaration "Direct link to Type Declaration")

### name[​](#name "Direct link to name")

> `readonly` **name**: `"normalTransform"` = `'normalTransform'`

### source[​](#source "Direct link to source")

> `readonly` **source**: "\nfn normalTransform\_direction(transform: mat3x3f, normal: vec3f) -> vec3f {\n let cofactors = mat3x3f(\n cross(transform\[1], transform\[2]),\n cross(transform\[2], transform\[0]),\n cross(transform\[0], transform\[1])\n );\n let direction = cofactors \* normal;\n return select(direction, -direction, dot(transform\[0], cofactors\[0]) < 0.0);\n}\n"

### vs[​](#vs "Direct link to vs")

> `readonly` **vs**: "\nvec3 normalTransform\_direction(mat3 transform, vec3 normal) {\n mat3 cofactors = mat3(\n cross(transform\[1], transform\[2]),\n cross(transform\[2], transform\[0]),\n cross(transform\[0], transform\[1])\n );\n vec3 direction = cofactors \* normal;\n return dot(transform\[0], cofactors\[0]) < 0.0 ? -direction : direction;\n}\n"
