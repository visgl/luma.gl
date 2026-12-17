# pbrMaterial

[lighting](https://luma.gl/next/docs/packages/shaders/modules/lighting.md)[dirlight](https://luma.gl/next/docs/packages/shaders/modules/dirlight.md)[unlitMaterial](https://luma.gl/next/docs/packages/shaders/modules/unlit-material.md)[lambertMaterial](https://luma.gl/next/docs/packages/shaders/modules/lambert-material.md)[gouraudMaterial](https://luma.gl/next/docs/packages/shaders/modules/gouraud-material.md)[phongMaterial](https://luma.gl/next/docs/packages/shaders/modules/phong-material.md)[pbrMaterial](https://luma.gl/next/docs/packages/shaders/modules/pbr-material.md)

Implements luma.gl's shared physically based microfacet surface shading. Materials can be configured directly or populated by importers such as the glTF converter.

See [Materials](https://luma.gl/next/docs/api-guide/engine/materials.md) for individual capabilities, texture semantics, and inline examples.

Lighting is expected to be defined by the `lighting` module.

## Custom projection[​](#custom-projection "Direct link to Custom projection")

Both GLSL and WGSL expose these entry points for renderers that compute their own surface coordinates. Use the same coordinate space for the surface position, normal, tangent frame, camera, and lights. Clip-space position remains the caller's responsibility.

### `pbr_setSurfaceInputs(position, normal, tangentFrame, uv0, uv1)`[​](#pbr_setsurfaceinputsposition-normal-tangentframe-uv0-uv1 "Direct link to pbr_setsurfaceinputsposition-normal-tangentframe-uv0-uv1")

Supply the already transformed position and normal, a three-column tangent, bitangent, and normal matrix, and both UV sets independently. Supply zero UVs for missing sets. The tangent frame is used when tangents are enabled. Call this from the vertex shader in GLSL or from the fragment shader in WGSL after interpolating the inputs.

### `pbr_filterColorWithView(vertexColor, viewDirection, shadingToEnvironment)`[​](#pbr_filtercolorwithviewvertexcolor-viewdirection-shadingtoenvironment "Direct link to pbr_filtercolorwithviewvertexcolor-viewdirection-shadingtoenvironment")

Use this fragment entry point when the renderer provides a view direction or a custom environment basis. First supply surface position, normal, tangent frame, and UVs with `pbr_setSurfaceInputs`.

* `viewDirection` points **from the surface toward the eye**, in the same space as the surface position and lights. The shader normalizes it. For perspective use `cameraPosition - surfacePosition`. For orthographic use the constant reverse of the camera's forward direction for every fragment.
* `shadingToEnvironment` is a rotation matrix with columns giving the images of the shading-space X, Y, and Z axes in the cubemap's +Y-up basis. Use the identity matrix when the bases already match. The shader applies it to cubemap lookup directions before `pbrScene.environmentRotation`. Direct lights, surface position, and screen-space transmission stay in the renderer's existing coordinate spaces.

For an orthographic view whose shading space is +Z up, the following WGSL fragment code maps `(x, y, z)` to `(x, z, -y)`. Here `towardEye` is supplied by the renderer.

```
let shadingToEnvironment = mat3x3f(

  vec3f(1.0, 0.0, 0.0),

  vec3f(0.0, 0.0, -1.0),

  vec3f(0.0, 1.0, 0.0)

);

return pbr_filterColorWithView(vertexColor, towardEye, shadingToEnvironment);
```

GLSL uses the same column order with `mat3` and `vec3`. A globe renderer can use `localToEnvironment * transpose(localToShading)`, where `localToShading` has orthonormal east, north, and up columns at the instance anchor and `localToEnvironment` is the +Z-to-+Y conversion above. Use a per-instance basis and keep it constant across each primitive when passing it to the fragment shader. The caller defines the local frame and handles locations where east or north is ambiguous.

### `pbr_filterColorWithViewAndShadows`[​](#pbr_filtercolorwithviewandshadows "Direct link to pbr_filtercolorwithviewandshadows")

Takes the same three arguments followed by `directionalVisibility`, `pointVisibility`, and `spotVisibility`. Use it when the renderer supplies light visibility as well as its own view and environment inputs.

### `pbr_filterColorWithCamera(vertexColor, cameraPosition)`[​](#pbr_filtercolorwithcameravertexcolor-cameraposition "Direct link to pbr_filtercolorwithcameravertexcolor-cameraposition")

Evaluate the material in the fragment shader with an explicit perspective camera position and an identity shading-to-environment transform. `pbr_filterColorWithCameraAndShadows(vertexColor, cameraPosition, directionalVisibility, pointVisibility, spotVisibility)` also accepts the light visibility factors.

When supplying all surface and camera inputs directly, import `pbrMaterialExplicitSurface` from `@luma.gl/shaders/modules` in place of `pbrMaterial`. It sets `PBR_USE_EXPLICIT_SURFACE` and omits the `pbrProjection` dependency so `ShaderInputs` does not allocate an unused uniform buffer. Both variants use the same binding name. Use only one per model, including transitive dependencies.

For modules such as `pbrShadow` that already depend on `pbrMaterial`, keep the standard module. Set the shader define `PBR_USE_EXPLICIT_SURFACE` to omit the `pbrProjection` uniform and the helpers that read it. Use this define when the renderer supplies all surface and camera inputs itself. Without the define, the existing helpers continue to use the matrices and camera from `pbrProjection`.

For shadow receivers using explicit surface inputs, `pbrShadow_filterColorWithCamera(vertexColor, cameraPosition, worldPosition, worldNormal)` evaluates shadow maps. The `pbrShadow_filterColorWithCameraAndDirectionalContact` variant also accepts a directional contact visibility factor as its last argument. Use `pbrContactShadow_filterColorWithCamera(vertexColor, cameraPosition, pixelPosition)` when applying the screen-space contact mask on its own.

## Double-sided shading[​](#double-sided-shading "Direct link to Double-sided shading")

### `pbr_setFrontFacing(frontFacing)`[​](#pbr_setfrontfacingfrontfacing "Direct link to pbr_setfrontfacingfrontfacing")

In WGSL, pass the value of `@builtin(front_facing)` to this helper in the fragment entry point before evaluating the material. The helper can be called with any material and affects normal orientation only when `DOUBLE_SIDED` is enabled.

```
@fragment

fn fragmentMain(@builtin(front_facing) frontFacing: bool) -> @location(0) vec4f {

  pbr_setFrontFacing(frontFacing);

  // Supply the material's surface inputs before shading.

  return pbr_filterColor(vec4f(1.0));

}
```

GLSL uses `gl_FrontFacing` directly. Face orientation comes from the rasterizer's winding convention for the active pipeline.

## Bind Group Convention[​](#bind-group-convention "Direct link to Bind Group Convention")

The `pbrMaterial` module's material uniform buffer, textures, and samplers are currently assigned to bind group `3`. The module also depends on lighting, which is assigned to bind group `2`, while projection-style globals typically remain in group `0`.

See the [Bind Groups and Bindings Guide](https://luma.gl/next/docs/api-guide/gpu/gpu-bindings.md) for details on how grouped bindings are declared and supplied.

## References[​](#references "Direct link to References")

* [Real Shading in Unreal Engine 4](http://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf)
* [Physically Based Shading at Disney](http://blog.selfshadow.com/publications/s2012-shading-course/burley/s2012_pbs_disney_brdf_notes_v3.pdf)
* [README.md - Environment Maps](https://github.com/KhronosGroup/glTF-Sample-Viewer/blob/88eda8c5358efe03128b72b6c5f5f6e5b6d023e1/README.md#environment-maps)
* ["An Inexpensive BRDF Model for Physically based Rendering" by Christophe Schlick](https://www.cs.virginia.edu/~jdl/bib/appearance/analytic%20models/schlick94b.pdf)

## Attribution[​](#attribution "Direct link to Attribution")

The GLSL and WGSL material shaders derive from the historical [Khronos glTF-WebGL-PBR reference shader](https://github.com/KhronosGroup/glTF-Sample-Viewer/blob/88eda8c5358efe03128b72b6c5f5f6e5b6d023e1/shaders/pbr-frag.glsl). The version incorporated into luma.gl was distributed under the [MIT License](https://github.com/KhronosGroup/glTF-Sample-Viewer/blob/88eda8c5358efe03128b72b6c5f5f6e5b6d023e1/LICENSE.md) with `Copyright (c) 2016-2017 Mohamad Moneimne and Contributors`. Both shaders preserve that upstream copyright alongside the vis.gl contributors' additions and remain MIT-licensed.

The upstream project has since been renamed [glTF Sample Viewer](https://github.com/KhronosGroup/glTF-Sample-Viewer), and its current releases use the [Apache License 2.0](https://github.com/KhronosGroup/glTF-Sample-Viewer/blob/main/LICENSE.md). That later license does not replace the MIT terms attached to the historical version used here.

### `pbr_filterColorWithSpotShadows(vertexColor, spotVisibility)`[​](#pbr_filtercolorwithspotshadowsvertexcolor-spotvisibility "Direct link to pbr_filtercolorwithspotshadowsvertexcolor-spotvisibility")

Like `pbr_filterColor`, with a `vec4` (`vec4f` in WGSL) containing visibility for spotlights 0–3 in lighting-module order. Zero fully shadows a light; one leaves it unshadowed. Additional spotlights remain unshadowed. Visibility affects only each spotlight's direct PBR contribution, before tone mapping and output encoding. Environment lighting, emission, and other light types are unaffected. The original `pbr_filterColor` entry point remains equivalent to passing all ones.

### `pbr_sampleBaseColorMap()` and `pbr_sampleMetallicRoughnessMap()`[​](#pbr_samplebasecolormap-and-pbr_samplemetallicroughnessmap "Direct link to pbr_samplebasecolormap-and-pbr_samplemetallicroughnessmap")

Both GLSL and WGSL expose these helpers. Each returns its map's texel at the material's UV set and UV transform, or a four-component vector of ones when the `HAS_BASECOLORMAP` or `HAS_METALROUGHNESSMAP` define is absent or the `baseColorMapEnabled` or `metallicRoughnessMapEnabled` flag is off. The base color texel is converted to linear color. Multiply it by `baseColorFactor` and the vertex color. The metallic-roughness texel holds roughness in green and metallic in blue. Multiply those channels by `metallicRoughnessValues`. `pbr_filterColor` and `pbr_discardMaskedFragment` call these helpers. Custom fragment shaders, such as G-buffer passes, should call them as well so that they honor the same flags.
