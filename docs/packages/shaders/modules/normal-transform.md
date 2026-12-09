# normalTransform

Import `normalTransform` from `@luma.gl/shaders/modules` and include it in your model's shader modules. The `normalTransform_direction(transform, normal)` vertex function takes the linear 3×3 part of the transform and a normal in the source space. It preserves the inverse-transpose direction under non-uniform scaling, shear, and mirroring.

The function returns an unnormalized direction. Normalize a nonzero result after applying any additional transforms. For a singular matrix the function returns the cofactor result, which can be zero if the transformed surface collapses.

GLSL

```glsl
vec3 worldNormal = normalTransform_direction(mat3(modelMatrix), localNormal);
```

WGSL

```wgsl
let linearTransform = mat3x3f(modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz);
let worldNormal = normalTransform_direction(linearTransform, localNormal);
```
