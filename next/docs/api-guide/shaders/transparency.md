# Transparency

[Techniques](https://luma.gl/next/docs/api-guide/shaders/rendering-techniques.md)[Transparency](https://luma.gl/next/docs/api-guide/shaders/transparency.md)[Glass](https://luma.gl/next/docs/api-guide/shaders/glass-effects.md)

Transparency has two independent concerns: how each surface is shaded and how overlapping fragments are ordered. Fresnel reflection or refraction does not fix incorrect fragment ordering, and an order-independent transparency renderer does not automatically create realistic glass.

## Choose a Compositing Strategy[​](#choose-a-compositing-strategy "Direct link to Choose a Compositing Strategy")

Start with separated objects, then see what changes when the geometry intersects.

### Depth Sorting for Separated Geometry[​](#depth-sorting-for-separated-geometry "Direct link to Depth Sorting for Separated Geometry")

When transparent objects are separated so that one stays in front of the other wherever they overlap on screen, **back-to-front alpha blending** works well. Draw the farthest object first so each nearer surface blends over the layers behind it. Keep depth testing against opaque geometry enabled, disable depth writes for transparent objects, and update the order when the camera or objects move.

The blue disc sits between two red discs. On the left, grouping by material draws both red discs first, so blue appears on top. On the right, depth sorting draws the nearer red disc last.

Loading WebGPU preview…

```
// Left: group by material.

draw([farRed, nearRed, blue]);



// Right: sort back to front.

draw([farRed, blue, nearRed]);
```

Opacity0.7272

<!-- -->

%

Raise the opacity to 100% and drag the divider across the center. Drag either side to orbit both views. Hold Command (Ctrl on Windows or Linux) while scrolling to zoom.

### Weighted Blending for Intersecting Geometry[​](#weighted-blending-for-intersecting-geometry "Direct link to Weighted Blending for Intersecting Geometry")

Where two discs cross, the frontmost disc changes from one pixel to the next. No single draw order works for every pixel. **Weighted blended order-independent transparency (WBOIT)** reduces the resulting artifacts at a relatively low memory cost. [`WBOITRenderer`](https://luma.gl/next/docs/packages/anari/api/wboit-renderer.md) accumulates weighted colors and tracks how much of the background remains visible. It uses a fixed amount of storage per pixel regardless of how many layers overlap.

Orbit the discs. On the left, sorted alpha can abruptly change color when two disc centers swap depth order. On the right, weighted blending avoids that jump, but the colors can mix even where one disc should hide another.

Loading WebGPU preview…

```
// Left: sorted alpha

const order = [0, 1, 2].sort(

  (first, second) =>

    depth[second] - depth[first]

);

model.shaderInputs.setProps({

  discs: {order}

});



// Right: weighted blending

const weighted =

  new WBOITRenderer(device);

weighted.render({

  sourceTexture, drawOpaqueDepth,

  prepareTranslucent: prepareWeighted,

  drawTranslucent: drawWeighted

});
```

Opacity0.7272

<!-- -->

%

### A-Buffers for Per-Pixel Sorting[​](#a-buffers-for-per-pixel-sorting "Direct link to A-Buffers for Per-Pixel Sorting")

An **A-buffer** can reproduce the correct back-to-front blend at each pixel. [`ABufferRenderer`](https://luma.gl/next/docs/packages/anari/api/a-buffer-renderer.md) stores individual fragments with their colors and depths, then sorts and composites them per pixel. Storing and sorting these lists costs more memory and processing time than weighted blending.

Raise the opacity and look at the center. Weighted blending on the left mixes the disc colors. The A-buffer on the right shows a sharp boundary where the frontmost disc changes.

Loading WebGPU preview…

```
// Left: weighted blending

const weighted =

  new WBOITRenderer(device);

weighted.render({

  sourceTexture, drawOpaqueDepth,

  prepareTranslucent: prepareWeighted,

  drawTranslucent: drawWeighted

});



// Right: per-pixel depth sorting

const exact = new ABufferRenderer(

  device, {

    averageFragmentsPerPixel: 3,

    maxFragmentsPerPixel: 3

  }

);

exact.render({

  sourceTexture, opaqueDepthTexture,

  prepareTranslucent: prepareABuffer,

  drawTranslucent: drawABuffer

});
```

Opacity0.7272

<!-- -->

%

Each disc contributes at most one fragment per pixel, so this example allocates space for three. In denser scenes, the renderer drops new fragments if capture storage fills up. It also composites at most `maxFragmentsPerPixel` fragments at each pixel. Exceeding either limit can leave layers out of the result.

The model on the right uses `aBufferPlugin`. Its WGSL fragment shader records the shaded color and fragment position for the A-buffer to resolve.

```
return aBuffer_captureStraightColor(color, inputs.Position);
```

## Transparency During Instanced Rendering[​](#transparency-during-instanced-rendering "Direct link to Transparency During Instanced Rendering")

An instanced draw renders many copies of a mesh in one draw call. Sorting draw calls can put the whole batch in front of or behind another batch, but it cannot change the order of instances within a batch. For example, if both red discs share one draw and the blue disc uses another, there is no way to draw blue between the two reds.

For separated instances, sort instance IDs back to front in camera space. Each side below draws three discs in a single instanced draw. On the left, the fixed instance order always draws blue last. On the right, the camera determines which disc draws last.

Loading WebGPU preview…

```
// Left: fixed instance IDs

const unsorted = [2, 0, 1];



// Right: farthest first

const order = [...unsorted].sort(

  (first, second) =>

    depth[second] - depth[first]

);

model.shaderInputs.setProps({

  discs: {order}

});
```

Opacity0.7272

<!-- -->

%

Orbit to the opposite side of the stack. Where all three discs overlap, the nearest disc changes from red to gold. Drag the divider across the overlap to see how the fixed order still puts blue in front.

**Why does sorting work if the GPU runs shaders in parallel?** The GPU can run vertex and fragment shaders for several instances at once. Where fragments cover the same framebuffer sample, fixed-function blending produces the same result as if the GPU processed the primitives in draw order. In this example, blue can finish shading first and still blend last if its instance comes last in the draw.

This ordering applies to [framebuffer blending](https://www.w3.org/TR/webgpu/#rendering). Shader writes to storage buffers can happen in any order, so you cannot use instance IDs to predict which write will happen first.

The vertex shader uses the instance index to look up a disc ID. Changing the order of IDs leaves the geometry and colors in place.

```
let index = discs.order[instance];
```

For large batches, sorting and uploading instance data as the camera moves can be expensive. If the shader can fetch instance data by ID, update just the sorted IDs. If you reorder instance attributes directly, apply the same permutation to transforms, colors, and other attributes so they stay paired.

When instances intersect or different batches need to interleave, consider WBOIT for a bounded memory cost or an A-buffer when accurate layer order matters and the fragment budget can cover the overlap.

## Compare compositing strategies[​](#compare-compositing-strategies "Direct link to Compare compositing strategies")

| Strategy              | Backends                     | Strength                                               | Limitation                                                                                 |
| --------------------- | ---------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------ |
| Sorted alpha blending | WebGPU and WebGL 2           | Minimal memory and broad compatibility.                | Object-level sorting cannot correctly resolve intersecting or deeply overlapping surfaces. |
| Weighted-blended OIT  | WebGPU and supported WebGL 2 | Order-independent accumulation at bounded memory cost. | Fragment colors and depths are combined approximately.                                     |
| A-buffer OIT          | WebGPU                       | Per-pixel fragment capture and depth-sorted resolve.   | Storage use grows with the configured fragment budget.                                     |

## Render Opaque Geometry First[​](#render-opaque-geometry-first "Direct link to Render Opaque Geometry First")

Render opaque geometry into the scene color and depth targets before drawing transparent surfaces. Transparent fragments must continue to respect the opaque depth buffer so hidden glass does not appear through nearer solid geometry.

For weighted blending and A-buffer rendering, pass the existing opaque color and depth targets to the selected renderer, then resolve translucent capture over the opaque scene. The resulting color can continue through the normal shader-pass chain.

When opaque objects emit HDR light, configure the transparency renderer with `colorFormat: 'rgba16float'` whenever the device supports rendering and filtering that format. Otherwise an intermediate resolve can clamp values above `1.0` before bloom or tone mapping sees them. Both `ABufferRenderer` and `WBOITRenderer` accept an optional output color format while retaining their existing display-format defaults.

## Capture Scene Color Before Refraction[​](#capture-scene-color-before-refraction "Direct link to Capture Scene Color Before Refraction")

Screen-space transmission needs a stable texture containing previously rendered scene color. Create or copy that texture before the translucent pass:

1. Render opaque scene geometry.
2. Resolve or copy the opaque color attachment into a separate sampleable texture.
3. Render refractive transparent geometry while sampling that texture.
4. Resolve the transparency renderer, if one is used.
5. Apply bloom to the resolved HDR scene, tone-map the result, and present the composed scene.

WebGPU does not permit a texture to be sampled while it is also bound as the active render target. Use a distinct scene-color texture rather than sampling the current attachment directly.

## Compose Surface Materials and OIT[​](#compose-surface-materials-and-oit "Direct link to Compose Surface Materials and OIT")

Optical materials shade the surface first; the transparency plugin captures the resulting color:

```
import {ShaderInputs} from '@luma.gl/engine/api';

import {glassMaterial, glassMaterialPlugin} from '@luma.gl/engine/materials';

import {aBuffer, aBufferPlugin} from '@luma.gl/anari/api';



const shaderInputs = new ShaderInputs({glassMaterial, aBuffer});



shaderInputs.setProps({

  glassMaterial: {

    viewportSize: [width, height],

    sceneColorTexture,

    indexOfRefraction: 1.5

  },

  aBuffer: captureProperties

});



const plugins = [glassMaterialPlugin, aBufferPlugin];
```

The fragment shader calls `glassMaterial_getColor(...)` and then passes that result to `aBuffer_captureStraightColor(...)`. For weighted blending, replace the A-buffer module and plugin with `wboit` and `wboitPlugin`. Use `glassMaterial_getIlluminatedColor(...)` with `opticalPointLightsPlugin` when nearby emissive objects should illuminate the translucent surface.

See [Glass Effects](https://luma.gl/next/docs/api-guide/shaders/glass-effects.md) for the material model and [Rendering Techniques and Tradeoffs](https://luma.gl/next/docs/api-guide/shaders/rendering-techniques.md) for broader renderer selection.
