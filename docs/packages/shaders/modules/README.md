# @luma.gl/shaders/modules

Import predefined shader modules, their props types, and their associated helpers from this entry point. Pass the descriptors in the `modules` array when constructing a model or assembling a shader.

```ts
import {depthInterval, multisampledDepthInterval} from '@luma.gl/shaders/modules';

const modules = [sampleCount > 1 ? multisampledDepthInterval : depthInterval];
```

## Module catalog

- [Math](./sections/math.md)
- [Color and Depth](./sections/color-and-depth.md)
- [Materials](./sections/materials.md)
- [Geometry](../api/sections/geometry.md)
- [Projection](./sections/projection.md)
- [Interaction](../api/sections/interaction.md)
- [Debug](./sections/debug.md)
