# @luma.gl/slang/api

Use `transpileSlang` to compile one shader entry point to WGSL or GLSL ES 3.00. Use `transpileSlangWGSL` to compile a program with multiple WGSL entry points. The compiled results include metadata for binding shader resources and uniforms.

```
import {transpileSlang, transpileSlangWGSL} from '@luma.gl/slang/api';
```

Start with [Compile your first shader](https://luma.gl/next/docs/packages/slang.md#compile-your-first-shader) and see [Reflection](https://luma.gl/next/docs/packages/slang/api/reflection.md) for the returned metadata.
