export type GeneratedPackageDocumentation = {
  kind: 'generated';
  routePrefix: string;
};

export type CuratedPackageDocumentation = {
  kind: 'curated';
  defaultRoute: string;
  routesBySourcePrefix?: Readonly<Record<string, string>>;
};

export type PublicPackageDocumentation = {
  packageName: `@luma.gl/${string}`;
  entryPoint: `modules/${string}/src/${string}`;
  documentation: GeneratedPackageDocumentation | CuratedPackageDocumentation;
};

/**
 * Documentation ownership for every published package barrel.
 *
 * Contract tests resolve each runtime export to its declaration file and then select the most
 * specific source-prefix route below. A package overview is the deliberate fallback for small
 * helpers that share one reference page.
 */
export const PUBLIC_PACKAGE_API_INVENTORY: readonly PublicPackageDocumentation[] = [
  {
    packageName: '@luma.gl/core',
    entryPoint: 'modules/core/src/api/index.ts',
    documentation: {kind: 'generated', routePrefix: '/docs/packages/core/generated'}
  },
  {
    packageName: '@luma.gl/engine',
    entryPoint: 'modules/engine/src/api/index.ts',
    documentation: {kind: 'generated', routePrefix: '/docs/packages/engine/generated'}
  },
  {
    packageName: '@luma.gl/engine/materials',
    entryPoint: 'modules/engine/src/materials/index.ts',
    documentation: {kind: 'curated', defaultRoute: '/docs/packages/engine/materials'}
  },
  {
    packageName: '@luma.gl/engine/scenegraph',
    entryPoint: 'modules/engine/src/scenegraph/index.ts',
    documentation: {kind: 'generated', routePrefix: '/docs/packages/engine/generated'}
  },
  {
    packageName: '@luma.gl/shaders',
    entryPoint: 'modules/shaders/src/index.ts',
    documentation: {kind: 'generated', routePrefix: '/docs/packages/shaders/generated'}
  },
  {
    packageName: '@luma.gl/core/webgl-constants',
    entryPoint: 'modules/core/src/webgl-constants/index.ts',
    documentation: {kind: 'curated', defaultRoute: '/docs/packages/core/webgl'}
  },
  {
    packageName: '@luma.gl/engine/effects',
    entryPoint: 'modules/engine/src/effects/index.ts',
    documentation: {
      kind: 'curated',
      defaultRoute: '/docs/packages/engine/effects',
      routesBySourcePrefix: {
        'passes/postprocessing': '/docs/packages/engine/effects/passes/image-processing',
        'passes/screen-space': '/docs/packages/engine/effects'
      }
    }
  },
  {
    packageName: '@luma.gl/engine/gltf',
    entryPoint: 'modules/engine/src/gltf/index.ts',
    documentation: {
      kind: 'curated',
      defaultRoute: '/docs/packages/engine/gltf',
      routesBySourcePrefix: {
        animation: '/docs/packages/engine/gltf/gltf-animation',
        'parsers/parse-gltf-animations': '/docs/packages/engine/gltf/gltf-animation',
        pbr: '/docs/packages/engine/gltf/gltf-materials',
        'gltf-instanced': '/docs/packages/engine/gltf/gltf-animated-crowd'
      }
    }
  },
  {
    packageName: '@luma.gl/graph/gpu-simple-graph',
    entryPoint: 'modules/graph/src/gpu-simple-graph/index.ts',
    documentation: {
      kind: 'curated',
      defaultRoute: '/docs/packages/graph/gpu-simple-graph/gpu-evaluation',
      routesBySourcePrefix: {
        'operation/gpu-data-evaluator': '/docs/packages/graph/gpu-simple-graph/gpu-data-evaluator',
        operations: '/docs/packages/graph/gpu-simple-graph/operations',
        'operation/operation': '/docs/packages/graph/gpu-simple-graph/custom-operation',
        'utils/clean-evaluate': '/docs/packages/graph/gpu-simple-graph/clean-evaluate'
      }
    }
  },
  {
    packageName: '@luma.gl/core/test-utils',
    entryPoint: 'modules/core/src/test-utils/index.ts',
    documentation: {
      kind: 'curated',
      defaultRoute: '/docs/packages/core/test-utils'
    }
  },
  {
    packageName: '@luma.gl/core/webgl',
    entryPoint: 'modules/core/src/webgl/index.ts',
    documentation: {kind: 'curated', defaultRoute: '/docs/packages/core/webgl'}
  },
  {
    packageName: '@luma.gl/core/webgpu',
    entryPoint: 'modules/core/src/webgpu/index.ts',
    documentation: {kind: 'curated', defaultRoute: '/docs/packages/core/webgpu'}
  }
];
