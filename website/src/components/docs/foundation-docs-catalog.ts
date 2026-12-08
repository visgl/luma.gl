import type {DocumentationTab} from './docs-page-tabs';

export type {DocumentationTab} from './docs-page-tabs';

/**
 * Canonical, intentionally small navigation groups for the foundational luma.gl modules.
 * Keep groups between three and seven entries: pages should show immediate peers, not a
 * second table of contents.
 */
export const FOUNDATION_DOCS_CATALOG = {
  core: {
    'dynamic-resources': {
      label: 'Optional resource conveniences',
      tabs: [
        {id: 'core-reference', label: 'Core overview', href: '/docs/packages/core'},
        {id: 'dynamic-buffer', label: 'DynamicBuffer', href: '/docs/packages/graph/api/dynamic-buffer'},
        {id: 'dynamic-texture', label: 'DynamicTexture', href: '/docs/packages/graph/api/dynamic-texture'}
      ]
    },
    starting: {
      label: 'Core starting points',
      tabs: [
        {id: 'core-reference', label: 'Overview', href: '/docs/packages/core'},
        {id: 'core-guide', label: 'Programming guide', href: '/docs/api-guide/gpu'},
        {id: 'resources', label: 'Resource ownership', href: '/docs/api-guide/gpu/resource-ownership'}
      ]
    },
    'guide-lifecycle': {
      label: 'Core lifecycle guides',
      tabs: [
        {id: 'buffers', label: 'Buffers and memory', href: '/docs/api-guide/gpu/gpu-memory'},
        {id: 'resources', label: 'Ownership', href: '/docs/api-guide/gpu/resource-ownership'},
        {id: 'layouts', label: 'Layouts and bindings', href: '/docs/api-guide/gpu/gpu-memory-layouts'},
        {id: 'data-processing', label: 'Data processing', href: '/docs/api-guide/gpu/gpu-data-processing'}
      ]
    },
    'guide-rendering': {
      label: 'GPU programming guides',
      tabs: [
        {id: 'core-guide', label: 'Overview', href: '/docs/api-guide/gpu'},
        {id: 'command-encoding', label: 'Commands and passes', href: '/docs/api-guide/gpu/gpu-commands'},
        {id: 'bindings', label: 'Bindings', href: '/docs/api-guide/gpu/gpu-bindings'}
      ]
    },
    'guide-attachments': {
      label: 'Antialiasing, depth, and stencil guides',
      tabs: [
        {id: 'antialiasing', label: 'Antialiasing', href: '/docs/api-guide/antialiasing'},
        {id: 'depth-buffers', label: 'Depth buffers', href: '/docs/api-guide/gpu/depth-buffers'},
        {id: 'stencil-buffers', label: 'Stencil buffers', href: '/docs/api-guide/gpu/stencil-buffers'}
      ]
    },
    'guide-shader-data': {
      label: 'Core shader data guides',
      tabs: [
        {id: 'bindings', label: 'Bindings', href: '/docs/api-guide/gpu/gpu-bindings'},
        {id: 'attributes', label: 'Attributes', href: '/docs/api-guide/gpu/gpu-attributes'},
        {id: 'uniforms', label: 'Uniforms', href: '/docs/api-guide/gpu/gpu-uniforms'},
        {id: 'textures', label: 'Textures', href: '/docs/api-guide/gpu/gpu-textures'},
        {id: 'tabular-data', label: 'Tabular data', href: '/docs/api-guide/gpu/tabular-data-in-wgsl'}
      ]
    },
    'shader-types': {
      label: 'GPU data types',
      tabs: [
        {id: 'shader-types', label: 'Shader Types', href: '/docs/packages/core/shadertypes'},
        {id: 'vertex-formats', label: 'Vertex Formats', href: '/docs/packages/core/shadertypes/vertex-formats'},
        {id: 'texture-formats', label: 'Texture Formats', href: '/docs/packages/core/shadertypes/texture-formats'}
      ]
    },
    commands: {
      label: 'Command encoding',
      tabs: [
        {id: 'command-encoding', label: 'Workflow', href: '/docs/api-guide/gpu/gpu-commands'},
        {id: 'command-encoder', label: 'CommandEncoder', href: '/docs/packages/core/api/resources/command-encoder'},
        {id: 'render-pass', label: 'RenderPass', href: '/docs/packages/core/api/resources/render-pass'},
        {id: 'render-bundle-encoder', label: 'Render bundles', href: '/docs/packages/core/api/resources/render-bundle-encoder'},
        {id: 'compute-pass', label: 'ComputePass', href: '/docs/packages/core/api/resources/compute-pass'}
      ]
    },
    pipelines: {
      label: 'Shaders and pipelines',
      tabs: [
        {id: 'shader', label: 'Shader', href: '/docs/packages/core/api/resources/shader'},
        {id: 'render-pipeline', label: 'RenderPipeline', href: '/docs/packages/core/api/resources/render-pipeline'},
        {id: 'compute-pipeline', label: 'ComputePipeline', href: '/docs/packages/core/api/resources/compute-pipeline'},
        {id: 'vertex-array', label: 'VertexArray', href: '/docs/packages/core/api/resources/vertex-array'},
        {id: 'transform-feedback', label: 'TransformFeedback', href: '/docs/packages/core/api/resources/transform-feedback'}
      ]
    },
    resources: {
      label: 'Resources and synchronization',
      tabs: [
        {id: 'resource', label: 'Resource', href: '/docs/packages/core/api/resources/resource'},
        {id: 'device-resource', label: 'DeviceResource', href: '/docs/packages/core/api/resources/device-resource'},
        {id: 'buffer', label: 'Buffer', href: '/docs/packages/core/api/resources/buffer'},
        {id: 'command-buffer', label: 'CommandBuffer', href: '/docs/packages/core/api/resources/command-buffer'},
        {id: 'query-set', label: 'QuerySet', href: '/docs/packages/core/api/resources/query-set'},
        {id: 'fence', label: 'Fence', href: '/docs/packages/core/api/resources/fence'},
        {id: 'pipeline-layout', label: 'PipelineLayout', href: '/docs/packages/core/api/resources/pipeline-layout'}
      ]
    },
    textures: {
      label: 'Textures',
      tabs: [
        {id: 'texture', label: 'Texture', href: '/docs/packages/core/api/resources/texture'},
        {id: 'texture-view', label: 'TextureView', href: '/docs/packages/core/api/resources/texture-view'},
        {id: 'sampler', label: 'Sampler', href: '/docs/packages/core/api/resources/sampler'},
        {id: 'external-texture', label: 'ExternalTexture', href: '/docs/packages/core/api/resources/external-texture'}
      ]
    },
    layouts: {
      label: 'Layouts and bindings',
      tabs: [
        {id: 'shader-layout', label: 'ShaderLayout', href: '/docs/packages/core/api/shader-layout'},
        {id: 'bindings', label: 'Bindings', href: '/docs/packages/core/api/bindings'},
        {id: 'shader-block-layout', label: 'Block layout', href: '/docs/packages/core/api/shader-block-layout'},
        {id: 'buffer-layout', label: 'BufferLayout', href: '/docs/packages/core/api/buffer-layout'},
        {id: 'uniform-store', label: 'UniformStore', href: '/docs/packages/core/api/uniform-store'}
      ]
    }
  },
  engine: {
    starting: {
      label: 'Engine starting points',
      tabs: [
        {id: 'engine-reference', label: 'Overview', href: '/docs/packages/engine'},
        {id: 'engine-overview', label: 'Programming guide', href: '/docs/api-guide/engine'},
        {id: 'engine-cookbook', label: 'Cookbook', href: '/docs/api-guide/engine/cookbook'}
      ]
    },
    guides: {
      label: 'Engine learning paths',
      tabs: [
        {id: 'engine-overview', label: 'Overview', href: '/docs/api-guide/engine'},
        {id: 'engine-cookbook', label: 'Cookbook', href: '/docs/api-guide/engine/cookbook'},
        {id: 'interaction-guide', label: 'Interaction', href: '/docs/api-guide/engine/interactivity'},
        {id: 'scenegraphs', label: 'Scenegraphs', href: '/docs/api-guide/engine/scenegraph'},
        {id: 'animation-guide', label: 'Animation', href: '/docs/api-guide/engine/animation'},
        {id: 'gpu-computations', label: 'Compute', href: '/docs/api-guide/engine/transforms'},
        {id: 'redraw-guide', label: 'Redraw', href: '/docs/api-guide/engine/redraw'}
      ]
    },
    model: {
      label: 'Models and inputs',
      tabs: [
        {id: 'model', label: 'Model', href: '/docs/packages/engine/api/model'},
        {id: 'shader-inputs-guide', label: 'Inputs workflow', href: '/docs/api-guide/engine/shader-inputs'},
        {id: 'shader-inputs', label: 'ShaderInputs', href: '/docs/packages/engine/api/shader-inputs'},
        {id: 'materials', label: 'Materials', href: '/docs/api-guide/engine/materials'}
      ]
    },
    geometry: {
      label: 'Geometry',
      tabs: [
        {id: 'geometry', label: 'Geometry', href: '/docs/packages/engine/api/geometry'},
        {id: 'gpu-geometry', label: 'GPUGeometry', href: '/docs/packages/engine/api/geometry/gpu-geometry'},
        {id: 'built-in-geometries', label: 'Built-ins', href: '/docs/packages/engine/api/geometry/geometries'}
      ]
    },
    scenegraph: {
      label: 'Scenegraphs',
      tabs: [
        {id: 'scenegraphs', label: 'Workflow', href: '/docs/api-guide/engine/scenegraph'},
        {id: 'controllers', label: 'Controllers', href: '/docs/api-guide/engine/scene-controllers'},
        {id: 'physics', label: 'Physics', href: '/docs/api-guide/engine/scenegraph-physics'},
        {id: 'scenegraph-node', label: 'ScenegraphNode', href: '/docs/packages/engine/scenegraph/scenegraph-node'},
        {id: 'group-node', label: 'GroupNode', href: '/docs/packages/engine/scenegraph/group-node'},
        {id: 'model-node', label: 'ModelNode', href: '/docs/packages/engine/scenegraph/model-node'}
      ]
    },
    compute: {
      label: 'Compute',
      tabs: [
        {id: 'gpu-computations', label: 'Workflow', href: '/docs/api-guide/engine/transforms'},
        {id: 'computation', label: 'Computation', href: '/docs/packages/engine/api/compute/computation'},
        {id: 'buffer-transform', label: 'BufferTransform', href: '/docs/packages/engine/api/compute/buffer-transform'},
        {id: 'texture-transform', label: 'TextureTransform', href: '/docs/packages/engine/api/compute/texture-transform'},
        {id: 'swap', label: 'Swap', href: '/docs/packages/engine/api/compute/swap'}
      ]
    },
    animation: {
      label: 'Animation',
      tabs: [
        {id: 'animation-guide', label: 'Workflow', href: '/docs/api-guide/engine/animation'},
        {id: 'animation-mixer', label: 'Mixer', href: '/docs/packages/engine/api/animation/animation-mixer'},
        {id: 'morph-targets', label: 'Morph targets', href: '/docs/packages/engine/api/animation/morph-targets'},
        {id: 'animation-loop', label: 'AnimationLoop', href: '/docs/packages/engine/api/animation-loop'},
        {id: 'animation-loop-template', label: 'Template', href: '/docs/packages/engine/api/animation-loop-template'},
        {id: 'key-frames', label: 'KeyFrames', href: '/docs/packages/engine/api/animation/key-frames'},
        {id: 'timeline', label: 'Timeline', href: '/docs/packages/engine/api/animation/timeline'}
      ]
    },
    'dynamic-resources': {
      label: 'Dynamic resources',
      tabs: [
        {id: 'dynamic-buffer', label: 'DynamicBuffer', href: '/docs/packages/graph/api/dynamic-buffer'},
        {id: 'dynamic-texture', label: 'DynamicTexture', href: '/docs/packages/graph/api/dynamic-texture'},
        {id: 'video-texture', label: 'VideoTexture', href: '/docs/packages/engine/api/video-texture'},
        {id: 'load-image-bitmap', label: 'loadImageBitmap', href: '/docs/packages/engine/api/load-image-bitmap'}
      ]
    },
    fullscreen: {
      label: 'Fullscreen and passes',
      tabs: [
        {id: 'clip-space', label: 'ClipSpace', href: '/docs/packages/engine/api/clip-space'},
        {id: 'background-texture-model', label: 'Background texture', href: '/docs/packages/engine/api/background-texture-model'},
        {id: 'effect-renderer', label: 'Effect renderer', href: '/docs/packages/engine/effects/passes/effect-renderer'}
      ]
    },
    interaction: {
      label: 'Interaction',
      tabs: [
        {id: 'interaction-guide', label: 'Workflow', href: '/docs/api-guide/engine/interactivity'},
        {id: 'orbit-controls', label: 'OrbitControls', href: '/docs/packages/engine/api/orbit-controls'},
        {id: 'picking', label: 'PickingManager', href: '/docs/packages/engine/api/picking-manager'}
      ]
    }
  },
  shaders: {
    starting: {
      label: 'Shaders starting points',
      tabs: [
        {id: 'shaders-reference', label: 'Overview', href: '/docs/packages/shaders'},
        {id: 'shaders-guide', label: 'Programming guide', href: '/docs/api-guide/shaders'},
        {id: 'shaders-cookbook', label: 'Cookbook', href: '/docs/api-guide/shaders/cookbook'}
      ]
    },
    'guide-authoring': {
      label: 'Shader authoring guides',
      tabs: [
        {id: 'shader-assembly', label: 'Assembly', href: '/docs/api-guide/shaders/shader-assembly'},
        {id: 'shader-injection', label: 'Injection', href: '/docs/api-guide/shaders/shader-injection'},
        {id: 'writing-portable-shaders', label: 'Portability', href: '/docs/api-guide/shaders/writing-portable-shaders'},
      ]
    },
    'guide-techniques': {
      label: 'Shader technique guides',
      tabs: [
        {id: 'rendering-techniques', label: 'Techniques', href: '/docs/api-guide/shaders/rendering-techniques'},
        {id: 'transparency', label: 'Transparency', href: '/docs/api-guide/shaders/transparency'},
        {id: 'glass-effects', label: 'Glass', href: '/docs/api-guide/shaders/glass-effects'}
      ]
    },
    authoring: {
      label: 'Module authoring',
      tabs: [
        {id: 'shader-module', label: 'ShaderModule', href: '/docs/packages/shaders/api/shader-module'},
        {id: 'shader-plugin', label: 'ShaderPlugin', href: '/docs/packages/shaders/api/shader-plugin'},
        {id: 'shader-assembler', label: 'Shader Assembler', href: '/docs/packages/shaders/api/shader-assembler'},
        {id: 'shader-conventions', label: 'Shader Conventions', href: '/docs/packages/shaders/api/shader-conventions'}
      ]
    }
  }
} as const;

export type CoreDocsTabGroupId = keyof typeof FOUNDATION_DOCS_CATALOG.core;
export type CoreDocsTabId = (typeof FOUNDATION_DOCS_CATALOG.core)[CoreDocsTabGroupId]['tabs'][number]['id'];
export type EngineDocsTabGroupId = keyof typeof FOUNDATION_DOCS_CATALOG.engine;
export type EngineDocsTabId = (typeof FOUNDATION_DOCS_CATALOG.engine)[EngineDocsTabGroupId]['tabs'][number]['id'];
export type ShadersDocsTabGroupId = keyof typeof FOUNDATION_DOCS_CATALOG.shaders;
export type ShadersDocsTabId = (typeof FOUNDATION_DOCS_CATALOG.shaders)[ShadersDocsTabGroupId]['tabs'][number]['id'];

export const FOUNDATION_ADJACENCIES = [
  {id: 'shaders', label: 'Shaders', href: '/docs/packages/shaders'},
  {id: 'engine', label: 'Engine', href: '/docs/packages/engine'},
  {id: 'core', label: 'Core', href: '/docs/packages/core'},
  {id: 'gpu-core', label: 'GPU Core', href: '/docs/packages/graph/gpu-primitives'}
] as const;
