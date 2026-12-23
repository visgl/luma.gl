# globeClouds

`globeClouds` ray-marches a spherical cloud shell around a globe. It reuses the
[`clouds`](https://github.com/visgl/luma.gl/blob/master/modules/shaders/src/modules/lighting/clouds/clouds.ts)
density, noise and lighting model, and supports GLSL and WGSL.

```typescript
import {globeClouds} from '@luma.gl/shaders/modules';

const model = new Model(device, {modules: [globeClouds], /* application shaders and geometry */});
model.shaderInputs.setProps({
  clouds: {cover: 0.6, sunDirection: [0, 0, 1]},
  globeClouds: {night: 1}
});
```

Call `globeClouds_getColor(camera, direction)` from the fragment shader with a globe-centered
camera position and a normalized ray direction, with the planet's surface at unit radius. It
returns premultiplied RGBA. The shared `clouds` props keep their metre and second units, and
`clouds.sunDirection` is a globe-centered XYZ direction.

| Property | Default | Meaning |
| --- | --- | --- |
| `planetRadius` | `6370972` | Planet radius in metres; converts `clouds` altitudes, thickness and scale to unit radius |
| `night` | `1` | Night-side darkening strength, 0–1 |

Clouds are lit by the sun angle at each sample: the sunlit side uses `clouds.ambientColor` and
sunlight, and the far side falls to `clouds.nightAmbientColor`. `night` scales that darkening.
At `1` clouds darken by sun angle alone. At `0` they are lit as in full day everywhere. Values in
between blend the two. Drive it with the same fade as any night-side overlay, for example to keep
clouds lit near the ground when the surface below is drawn fully lit. Partial updates retain
previous values.
