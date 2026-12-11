# Opacity and cutouts

Material alpha supports partially transparent surfaces and binary cutouts such as foliage, fences, and decals.

Opacity and cutouts

InfoSource

Mobile

GitHub

```
// Loading source…
```

0.0

<!-- -->

s

Scroll to move the page

Compare the edges of the cutout shapes with the blended transparent surfaces.

## Configuration[​](#configuration "Direct link to Configuration")

```
import {Model} from '@luma.gl/engine/api';

import {createPBRMaterial, type PBRMaterial} from '@luma.gl/engine/materials';



const material: PBRMaterial = createPBRMaterial(device, {

  uniforms: {

    baseColorFactor: [0.2, 0.6, 1, 0.35]

  }

});



// modelProps contains your shaders, geometry, and buffer layout.

const model = new Model(device, {

  ...modelProps,

  material,

  parameters: {

    ...modelProps.parameters,

    blend: true,

    blendColorOperation: 'add',

    blendColorSrcFactor: 'src-alpha',

    blendColorDstFactor: 'one-minus-src-alpha',

    blendAlphaOperation: 'add',

    blendAlphaSrcFactor: 'one',

    blendAlphaDstFactor: 'one-minus-src-alpha',

    depthWriteEnabled: false

  }

});
```

For cutouts, use an opaque render pass with depth writes and set both the shader define and material threshold. Here `baseColorTexture` is a loaded texture with a varying alpha channel:

```
const cutoutMaterial: PBRMaterial = createPBRMaterial(device, {

  uniforms: {alphaCutoffEnabled: true, alphaCutoff: 0.4},

  bindings: {pbr_baseColorSampler: baseColorTexture}

});

const cutoutModel = new Model(device, {

  ...modelProps,

  material: cutoutMaterial,

  defines: {...modelProps.defines, HAS_BASECOLORMAP: true, ALPHA_CUTOFF: true}

});
```

Render blended geometry after opaque geometry and sort it from back to front; blend parameters alone do not solve overlapping transparent surfaces.

## Parameters[​](#parameters "Direct link to Parameters")

| Parameter            | Default        | Description                                                                                                                                                                            |
| -------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `baseColorFactor`    | `[1, 1, 1, 1]` | Alpha multiplies texture and vertex alpha.                                                                                                                                             |
| `alphaCutoffEnabled` | `false`        | With `ALPHA_CUTOFF`, fragments that pass the cutoff ignore base-color alpha, as glTF `MASK` requires. With mixed glTF variants this flag also enables the discard for the active mask. |
| `alphaBlendEnabled`  | `false`        | Preserves base-color alpha for the active `BLEND` material in a mixed-mode variant shader.                                                                                             |
| `alphaCutoff`        | `0.5`          | Discard fragments below this alpha threshold when ALPHA\_CUTOFF is defined.                                                                                                            |

### Model render state[​](#model-render-state "Direct link to Model render state")

`Model.parameters` controls blending and depth writes. `Model.defines.ALPHA_CUTOFF` compiles alpha rejection into the shader. Fragments that pass keep the material's alpha unless the material sets `alphaCutoffEnabled`. `Model.defines.ALPHA_OPAQUE` makes the shader ignore the material's alpha. For primitives with mixed glTF alpha modes, `ALPHA_VARIANTS` selects the active material's coverage rules at draw time. Alpha blending is distinct from [light transmission](https://luma.gl/next/docs/packages/engine/materials/transmission.md), which models light passing through a dielectric.

See [Using PBR materials](https://luma.gl/next/docs/api-guide/engine/materials.md#using-pbr-materials) for material setup.

## Remarks[​](#remarks "Direct link to Remarks")

* Texture alpha comes from the [base-color binding](https://luma.gl/next/docs/packages/engine/materials/base-color.md#texture-bindings).
* Core glTF `alphaMode` selects `OPAQUE` (default), `MASK`, or `BLEND`. Opaque materials ignore base-color alpha. Masked materials discard fragments below `alphaCutoff` and ignore base-color alpha for the rest. Blended materials use base-color alpha.
* For opaque and masked materials the output alpha is the alpha of the vertex color passed to the PBR function, which is 1 unless the caller supplies its own. glTF itself ignores vertex color alpha in these modes.
