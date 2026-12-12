# GPU Graph bundle size and backend lowerings

**Proposed design.** This plan complements the [GPU Graph execution roadmap](./gpugraph-roadmap.md).
Support examples below describe implementation targets. They make no claims about released WebGL support.

## Goals

Make the operations an application imports determine which kernels it ships. WebGPU remains the primary
target. A dual-backend app imports one definition and supplies its chosen device. Preserve the current
builder, declarative occurrences, contracts, CPU scheduling and explicit resource ownership. Leave the
DSL and automatic device selection out of scope.

## What changes for authors

```ts
export const gpuCopy = {
  type: 'vector-copy',
  lower: {webgpu: lowerGPUCopy, webgl: lowerGPUCopy},
  [gpuGraphOperationConfiguration](props: GPUCopyProps) {
    return new GPUCopyOperation(props);
  }
} as const;

// Application code stays the same on either device.
graph.add(gpuCopy, {input: 'source', output: 'result'});
```

Existing graph.add calls stay the same. Each definition holds one immutable map. Configured definitions
still use their existing configuration hook and getContract. Instances keep data and logical names. No
application registration, per-node callbacks, new presets or asynchronous backend imports.

Keep callable lower(context, bindings, id) as the existing WebGPU form. Preserve contextual typing for
authors and test existing direct calls. If widening GPUGraphOperation.lower breaks callers that invoke
it directly, introduce a separate mapped definition overload and retain the legacy interface. Use
distinct typed contexts per backend. Fixed ports receive bindings and an occurrence ID. Configured
lowerers receive the inferred configured step and occurrence ID. Reject a mismatched context or step in
type tests.

## Why a copy pulls in unrelated kernels

The application imports GPUGraph, which reaches the compiler. Its built-in lowering list references
every implementation, so a bundler must retain those implementations even when the graph only
copies one vector. A runtime test of the operation type comes too late to remove imports.

The intended dependency chain is application → gpuCopy → copy contract and copy lowerings.
The shared compiler sees the selected definition through the program. It never imports a catalog
of all definitions. The tradeoff is deliberate. Both backend implementations of a used operation
can ship, but unrelated operations should disappear. Keep backend-specific dependencies small.

## Implementation order

1. **Establish the baseline.** Bundle tiny production consumers of the published graph entry with
   esbuild and a second production bundler. Capture minified bytes, gzip, included modules and import
   paths for empty graph, copy, expression, fullscreen, reduction, group aggregation, SpMV and a
   dual-device app. Compare identical application code, externals and compression on the base and head.
   Measure the incremental WebGL cost with a WebGPU-only control fixture. The initial copy probe on
   #4307 measured 99,986 gzip bytes. Remeasure against the actual parent before setting budgets.
2. **Preserve definition identity.** Update gpu-operation-definition.ts, graph scope and program
   construction. Carry the definition with the authored occurrence in graph-owned metadata through
   direct configured steps, clone, subgraphs, loops, stage splitting and fusion. Test two definitions
   with equal type strings. Avoid global lookup by type. Support direct class construction through a
   definition reference on the class where needed. Keep existing extension lowerings and collision
   checks. Distinguish a missing definition from a definition without support for this device.
3. **Remove eager imports.** In gpu-graph-compiler.ts move group aggregation, reduction and adaptive
   SpMV out of createCoreLowerings first. Separate definitions that share files when keeping one retains
   another. Move remaining operation-specific dispatch, shader sources and feature tests to leaf
   modules. Check planner instanceof references, barrel imports and factory side effects with the
   metafile. Retain scheduling, command recording, allocation, cache management and common validation in
   the compiler. Keep operation-specific code out of shared contexts.
4. **Add independent WebGL execution.** Start with a real buffer copy on WebGPU and WebGL2. Use existing
   device abstractions and a narrow WebGL command context with explicit binding, submission and cleanup.
   Reuse the existing command graph scheduling and lifetime analysis. Its current add-node guard in
   gpu-command-graph.ts permits only render nodes on WebGL. Admit validated buffer copies, keep
   unsupported copy variants and compute gated, and represent transform feedback as a graph-scheduled
   render operation where supported. Keep WebGPU-only features behind the WebGPU path. Write native GPU
   Graph lowerings from the operation contract. Resolve declared reads and writes against graph-managed
   bindings, emit ordered WebGL commands tagged with the source operation ID, and let the graph manage
   transient allocation, reuse and disposal. Use the evaluator only as a behavioral reference. Do not
   copy or wrap evaluator handlers. For copy, validate source and destination ranges, preserve chunk
   boundaries, and emit CommandEncoder.copyBufferToBuffer per nonempty range. The core WebGL command
   buffer already implements this using copyBufferSubData. Reject texture copies until implemented, even
   though gpuCopy accepts textures. Cover both output and target forms. Test a second operation using
   transform feedback to prove the context also handles shader-backed work. No import of
   GPUDataEvaluator, GPUTableEvaluator, the SimpleGraph backend registry, its backend barrels or table
   packages, including for types. Leave SimpleGraph unchanged. For the shader-backed test, translate a
   restricted numeric expression AST such as x * 2 + 1 to GLSL for float32 vectors. Derive attribute
   bindings and feedback buffers from the graph, with a draw per chunk. Reject unsupported AST nodes and
   formats explicitly. No direct draw calls during lowering.
5. **Select and explain.** Select once per compilation from the supplied device. Validate all reachable
   steps, including nested control flow, before allocating resources. Report unsupported IDs, backend
   and missing capabilities together. A missing WebGL implementation is an explicit error. Never
   silently change device, change precision, insert CPU evaluation or perform extra transfers. Allow an
   app to choose another device and compile again. Record backend and implementation in diagnostics.
   Keep compiled plans and reusable resources device-specific. Explicitly reject unsupported execution
   modes on WebGL before encoding.
6. **Publish evidence.** Add authoring and portability documentation, a supported-operation matrix, a
   dual-device example and before/after bundle results in the PR. Include any direct-caller type
   migration if unavoidable. Keep diagnostics opt-in.

## Backend support in documentation

Generate two views from one documentation-only inventory. Key each record by public module,
operation export and execution API. Link to the operation page or section. A page can describe
several exports, and GPUSimpleGraph coverage does not establish GPUGraph support.

- **Operation pages.** Give each operation a visible WebGPU and WebGL 2 support section near
  the signature. State required features, supported formats, configuration limits, execution
  modes and behavior on unsupported devices. Extend the existing `GPUOperationContract`
  component where present. Provide the same section on standalone pages and individual
  sections of grouped pages such as [Upload and copy](../../docs/packages/graph/api/gpu-transfer-operations.md).
- **Module overviews.** Include a compact table in each graph module that exports operations.
  Link each row to its reference section. Start with [the API overview](../../docs/packages/graph/api/README.md).
  Use text labels that remain readable without color. Link to the module tables from the graph package index.
- **Status rules.** Supported covers the documented operation contract. Limited requires an
  explicit restriction. Unsupported means compilation rejects the operation. Mark host callbacks
  as CPU-only and distinguish an unverified entry from a tested absence of support.

Example target for `@luma.gl/graph/api` using GPUGraph

| Operation | WebGPU | WebGL 2 |
| --- | --- | --- |
| [`gpuCopy`](../../docs/packages/graph/api/gpu-transfer-operations.md) | Supported | Limited to vector buffers |
| [`gpuExpression`](../../docs/packages/graph/api/gpu-expression-operation.md) | Supported | Limited to a tested float32 arithmetic subset |

Check the inventory against public exports, backend definitions and conformance tests in CI.
Flag missing entries, stale links, unsupported claims and limited entries without constraints.
Map legacy callable lowerings to WebGPU. A backend key alone cannot prove full coverage.
Keep the inventory and the code that enumerates definitions outside all application entry points.

## Merge criteria

- Copy-only consumers contain none of group aggregation, reduction, adaptive SpMV, evaluator registry or
  unrelated WebGL kernels. A single-kernel app retains only its dependencies. CI checks the module list
  and a measured gzip ceiling. Require an actual reduction from the base copy fixture and disclose the
  marginal cost of shipping both implementations of a used operation. Runtime dispatch can retain both
  functions for that operation.
- Browser tests compare copied bytes and chunk boundaries on both devices, including zero length,
  borrowed destinations, repeated execution and cleanup after failure. Test unsupported operations and
  nested scopes before any submission. Verify existing WebGPU fusion, command reuse, state, custom
  lowerings and mixed CPU/GPU boundaries.
- Run existing type tests, lint fix, build, node and full browser suites, website build and production
  bundle fixtures. Review the emitted package as well as source imports.
- Build the website and verify each module table links to matching per-operation coverage.
  Confirm the documentation inventory is absent from application bundles.

## Scope boundary

One PR in reviewable commits. Land the import split and dual-backend copy and a narrow expression path
together. Defer broad WebGL coverage, evaluator consolidation, a WebGPU-only public entry point and any
new DSL. Revisit a dedicated entry point only if the measured cost of dual implementations warrants it.

## Retirement goal for GPUSimpleGraph

Converge on one declarative graph API. Inventory public operations, CPU behavior, WebGL 2 paths,
implicit uploads and readbacks, result ownership and callers before deprecating GPUSimpleGraph.
Track each migration in the module support tables. Port remaining functionality to native graph
lowerings, migrate examples and internal consumers, and run representative programs against both
APIs for parity. Publish migration examples and a deprecation window before removing the old
entry point in a breaking release. Keep the evaluator independent during the transition.
