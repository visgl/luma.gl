# @luma.gl/shaders/modules

Import predefined shader modules, their props types, and their associated helpers from this entry point. Pass the descriptors in the `modules` array when constructing a model or assembling a shader.

```
import {depthInterval, multisampledDepthInterval} from '@luma.gl/shaders/modules';



const modules = [sampleCount > 1 ? multisampledDepthInterval : depthInterval];
```

## Module catalog[​](#module-catalog "Direct link to Module catalog")

* [Math](https://luma.gl/next/docs/packages/shaders/modules/sections/math.md)
* [Color and Depth](https://luma.gl/next/docs/packages/shaders/modules/sections/color-and-depth.md)
* [Materials](https://luma.gl/next/docs/packages/shaders/modules/sections/materials.md)
* [Geometry](https://luma.gl/next/docs/packages/shaders/api/sections/geometry.md)
* [Projection](https://luma.gl/next/docs/packages/shaders/modules/sections/projection.md)
* [Interaction](https://luma.gl/next/docs/packages/shaders/api/sections/interaction.md)
