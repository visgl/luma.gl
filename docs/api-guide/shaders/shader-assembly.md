import {ShaderLevelDocsTabs} from '@site/src/components/docs/shader-level-docs-tabs';

# Shader Assembly

<ShaderLevelDocsTabs active="shader-assembly" />

**Shader assembly** combines your shader source with reusable modules and plugins before compilation. Use it when two models need the same color calculation but supply different colors.

## Shader Composition

A [shader module](/docs/packages/shaders/api/shader-module) groups code and its inputs. In the [color module tutorial](/docs/tutorials/shader-modules), two models use the same module. Each gets its own `ShaderInputs` so you can change one model without affecting the other.

```ts
import {ShaderInputs} from '@luma.gl/engine/api';

// Use the color module defined in the tutorial.
const first = new ShaderInputs({color});
const second = new ShaderInputs({color});
first.setProps({color: {hsv: [0.58, 0.9, 1], phase: 0}});
second.setProps({color: {hsv: [0.04, 0.95, 1], phase: Math.PI}});
```

Pass each set of inputs to the corresponding model as `shaderInputs`. Your shader still defines its entry points, attributes and values passed between stages.

## Choosing The Primitive

A shader plugin adds optional behavior to a model or computation. Choose a module for shared functions and a plugin for a feature such as optional clipping.

| Need | Prefer |
| --- | --- |
| Import static reusable functions, uniform blocks, bindings, or dependencies into shaders. | `ShaderModule` |
| Expose a callable target owned by a base shader. | Injection target |
| Insert declarations or a short statement at a built-in target. | Injection |
| Attach dynamic optional reusable behavior to `Model` or `Computation`. | `ShaderPlugin` |
| Run a shader module as a fullscreen texture-processing stage. | `EffectDefinition` with `EffectRenderer` |

Modules and plugins are related but not interchangeable. A module is like a
static library import: it contributes reusable shader code and its shader-facing
data whenever the shader is assembled. A plugin is a dynamic, optional
extension: it can add modules, defines, shader-facing vertex inputs, and
injections when a `Model` or `Computation` opts into that behavior. Callable injection targets are
the contract a base shader exposes when attached code must participate in its
flow.

A plugin can provide GLSL and WGSL implementations of its targets and injections,
plus vertex input and inter-stage varying definitions. This is particularly
useful for portable extensions: unlike GLSL, WGSL cannot add these inputs and
outputs with global declarations alone. Shader assembly updates the WGSL entry
point interfaces and assigns locations as needed. The application or extension
still manages buffers, accessor updates, and its own lifecycle; the plugin
handles shader composition. For example, deck.gl extensions can use this shared
composition path for WebGL 2 and WebGPU while retaining their existing lifecycle
and attribute management.

## Injection Targets

An injection target marks where a plugin can add shader code. For example, a vertex shader can call `OFFSET_POSITION` so a plugin can shift a triangle before drawing it. Use a callable target for a named function or a built-in target for a specific location in the source.

| Target | Meaning |
| --- | --- |
| `vs:HOOK_NAME` | Vertex callable target registered with the assembler. |
| `fs:HOOK_NAME` | Fragment callable target registered with the assembler. |
| `vs:#decl`, `fs:#decl` | Declarations near the top of the matching shader stage. |
| `vs:#main-start`, `fs:#main-start` | Statements at the start of the matching main function. |
| `vs:#main-end`, `fs:#main-end` | Statements at the end of the matching main function. |

For the authoring choices behind these extension points, continue with
[Shader Injection](/docs/api-guide/shaders/shader-injection).
For exact descriptor fields and examples, use the
[`ShaderModule`](/docs/packages/shaders/api/shader-module),
[`ShaderPlugin`](/docs/packages/shaders/api/shader-plugin), and
[`ShaderAssembler`](/docs/packages/shaders/api/shader-assembler) reference
pages.

## Assembly Flow

The assembler resolves module dependencies before compiling a shader. Follow these steps to trace how a module reaches the finished program.

| Step | What happens |
| --- | --- |
| 1. Author base source | Write unified WGSL for WebGPU, GLSL stage strings for WebGL 2, or both. |
| 2. Attach modules and plugins | Pass `modules` and `plugins` to `Model` or `Computation`, or call `ShaderAssembler` directly. |
| 3. Resolve composition | Plugin injection sources are selected for the active shader language, modules are deduplicated by name, and module dependencies are ordered before their consumers. |
| 4. Apply defines | Platform, module, plugin, and application defines select active source before final assembly. |
| 5. Assemble source | Module source is prepended, callable targets are emitted, and ordered injections are applied. |
| 6. Relocate WGSL bindings | Assembled WGSL rewrites `@binding(auto)` declarations to concrete binding numbers. |
| 7. Compile and bind | The engine reflects the assembled source, creates shaders and pipelines, and uses `ShaderInputs` plus explicit bindings at draw or dispatch time. |

## Assembly Pieces

Assembly combines application code with the declarations it needs. Use this list to identify where a missing binding or function belongs.

| Piece | Owns | Use it for | Reference |
| --- | --- | --- | --- |
| Application shader source | The shader entry points and primary flow. | The WGSL `source` string or GLSL `vs`/`fs` strings supplied by the application. | [`Model`](/docs/packages/engine/api/model) |
| `ShaderInputs` | Module props, uniforms, and bindings after assembly. | Updating typed module props and explicit resource bindings after source assembly. | [`ShaderInputs`](/docs/packages/engine/api/shader-inputs) |
| `ShaderModule` | Reusable WGSL/GLSL source, uniform descriptors, bindings, and dependencies. | Importing a static shader library such as picking, lighting, projection, or a helper library. | [`ShaderModule`](/docs/packages/shaders/api/shader-module) |
| `ShaderPlugin` | A reusable primary module, defines, shader-facing vertex inputs, varyings, injection targets, and injections resolved for one shader language. | Attaching a dynamic, optional shader extension to a `Model` or `Computation`. | [`ShaderPlugin`](/docs/packages/shaders/api/shader-plugin) |
| Shader dependency | Module ordering. | Bringing required modules in before a module that calls them. | [`ShaderModule.dependencies`](/docs/packages/shaders/api/shader-module#fields) |
| Define | Conditional source selection. | Backend or feature switches evaluated before assembly. | [`WGSL Support`](/docs/api-guide/shaders/wgsl-bindings) |
| Callable injection target | A named callback emitted by the assembler and called by base shader source. | A deliberate extension point such as `OFFSET_POSITION` or `FILTER_COLOR`. | [`ShaderAssembler`](/docs/packages/shaders/api/shader-assembler#injection-targets-and-injections) |
| Injection | Ordered source inserted at a callable or built-in target. | Adding declarations or small flow changes without copying the base shader. | [`ShaderAssembler`](/docs/packages/shaders/api/shader-assembler#injection-targets-and-injections) |
