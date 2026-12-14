import {EngineDocsTabs} from '@site/src/components/docs/engine-docs-tabs';

# Shader Inputs

<EngineDocsTabs group="model" active="shader-inputs-guide" />

`ShaderInputs` is the engine-side bridge between shader-module props and the
uniform buffers or bindings consumed by a [`Model`](/docs/packages/engine/api/model)
or [`Computation`](/docs/packages/engine/api/compute/computation).

It resolves shader-module dependencies, calls each module's `getUniforms()`
function, keeps per-module uniform values grouped by module name, and separates
uniform values from resource bindings.

## Where Shader Types Fit

`ShaderInputs` relies on shader-module `uniformTypes` declarations to understand
which returned values are uniforms and how nested composite values should be
merged.

For the descriptor syntax and the TypeScript inference rules behind
`uniformTypes`, see [Core Shader Types](/docs/packages/core/shadertypes).

## Composite Uniforms

`ShaderInputs` preserves the nested JavaScript shape of composite uniforms at the
module boundary. For example, a module can expose a struct or array-of-structs
API while still packing those values into a flat uniform buffer internally.

This is what allows modules like [`lighting`](/docs/packages/shaders/modules/lighting)
to accept `lights: Light[]` even though the underlying uniform buffer uses a
fixed-size trailing array of light structs.

## Related Pages

- [Core Shader Types](/docs/packages/core/shadertypes)
- [Shader Assembly](/docs/api-guide/shaders/shader-assembly)
- [ShaderInputs Reference](/docs/packages/engine/api/shader-inputs)
- [UniformStore](/docs/packages/core/api/uniform-store)
- [ShaderBlockLayout](/docs/packages/core/api/shader-block-layout)
