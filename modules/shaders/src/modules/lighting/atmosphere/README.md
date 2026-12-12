# atmosphere

Portable GLSL/WGSL single-scattering Rayleigh/Mie sky and aerial perspective. The sun direction,
camera, and surface positions use a local east/north/up frame in metres, with z = altitude.
The analytic planet is a sphere with `planetRadius` (default 6,371,000 m); the atmosphere
extends 100 km above it. This is a local tangent-frame renderer, rather than a globe adapter.

`atmosphere_getSkyColor(camera, normalizedDirection)` returns exposure-mapped sky RGB.
`atmosphere_getColor(color, position, camera)` applies atmospheric extinction and in-scattering
to geometry, preserving alpha. `color` is display color from 0 to 1 with straight alpha, and
values outside that range are clamped. The function multiplies the color by the transmittance and
adds the scattered light under the exposure curve, so the result is
`color * transmittance + (1 - color * transmittance) * (1 - exp(-radiance * exposure))` and stays
in display range. A path with no scattered light returns `color * transmittance`. As the path
grows opaque the result approaches the exposure-mapped scattered light of that path. For linear
or HDR color, use `atmosphere_getScattering`.
`exposure` weighs the scattered light against the surface in `atmosphere_getColor`. The default
suits the sky, and sunlit surfaces toward the sun usually stay more readable with a lower value,
between 0.75 and 1.5. Models that do not share a `ShaderInputs` hold their own module uniforms,
so the models that draw surfaces can use a lower `exposure` than the model that draws the sky.
Very distant surfaces then end darker than the sky behind them.
Set `enabled` to zero to leave geometry untouched.
`atmosphere_getScattering` returns linear radiance and RGB transmittance for applications with
their own HDR compositor. `sunIntensity`, `rayleigh`, `haze` and `exposure` control illumination,
molecular scattering, aerosol scattering, and display exposure respectively. `groundColor`
sets an approximate diffuse ground boundary beneath the horizon. A nonzero
`sunDirection` is required. Incremental uniform updates preserve previous values.

For shared exposure, draw the background with `atmosphere_getSkyRadiance(camera, normalizedDirection)`, which includes the ground boundary. For surfaces, use `atmosphere_getScattering(camera, normalizedDirection, distanceMeters)` and compose `surfaceRadiance * sample.transmittance + sample.radiance`. Both helpers ignore `atmosphere.exposure`.

Composite premultiplied clouds over linear scene RGB in a floating-point target. For PBR with scene color management enabled, use exposure 1, tone map mode 0, and output encoding 0 during this pass. Apply the scene exposure multiplier (1 means unity), tone curve and output transfer once when presenting the composed frame.

The fixed integration uses twelve view samples and four sunlight samples. Planet occlusion
removes sunlight from the night side. The implementation omits multiple scattering, ozone,
terrain shadows and cloud attenuation of atmospheric light; it is not a spectral atmosphere
model. Long near-horizon paths and very low sunlight can undersample density. Use separate
celestial layers for disks; this module provides the scattering halo.

`AtmosphereLayer` supplies shared perspective camera rays, far depth, picking exclusion and
premultiplied opacity for deck.gl flat maps on WebGPU and WebGL2. Draw it before SunLayer,
MoonLayer, CloudLayer and opaque scene layers. Orthographic and globe views are skipped.

The view integration concentrates samples toward the lower endpoint and the sunlight integration concentrates samples near each scattering point. The default exposure multiplier is 3 for daylight. Set it explicitly to 1 to use the previous exposure.
