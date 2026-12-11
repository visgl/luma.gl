# Lighting

[Modules](https://luma.gl/next/docs/tutorials/shader-modules.md)[Injection](https://luma.gl/next/docs/tutorials/shader-injection.md)[Plugins](https://luma.gl/next/docs/tutorials/shader-plugins.md)[Lighting](https://luma.gl/next/docs/tutorials/lighting.md)

The sphere stays still. Change one light or material property at a time and follow the bright highlights and the rectangular reflections of the studio lights.

<!-- -->

0.0

<!-- -->

s

Scroll to move the page

## Read the highlights[​](#read-the-highlights "Direct link to Read the highlights")

1. Select **Key only** and disable **Reflections**. The warm directional light illuminates the left side. Increase **Roughness** to spread the highlight.
2. Switch to **Key + rim**. Look along the right edge for the second light.
3. Enable **Reflections**. A prefiltered environment supplies the broad softbox reflections. Smooth materials sample sharper levels of the reflection map.
4. Raise **Metallic** to tint the reflected light with the base color. Select **Moving key + rim** to see which highlights follow the direct light.

## Update the material[​](#update-the-material "Direct link to Update the material")

The material stores metalness first and roughness second. Both are numbers between zero and one. Changing these values reuses the model and its shaders.

```
material.setProps({

  pbrMaterial: {metallicRoughnessValues: [settings.metallic, settings.roughness]}

});
```

## Update the lights[​](#update-the-lights "Direct link to Update the lights")

Directional vectors point along the direction the light travels. The [standalone PBR model](https://luma.gl/next/docs/packages/engine/lighting/pbr-model.md) takes world-space lights through `shaderInputs`. The sphere uses the identity model transform. Only the camera and view-projection matrix need updating.

```
sphere.shaderInputs.setProps({

  lighting: {useByteColors: false, lights: getLights(settings.preset, time)}

});
```

The model borrows its material and environment. Destroy the model first, then the material and the [prefiltered environment](https://luma.gl/next/docs/packages/engine/lighting/prefiltered-environment.md).

**Runnable source**[View on GitHub](https://github.com/visgl/luma.gl/tree/master/examples/tutorials/lighting)

```
// Loading canonical example source…
```
