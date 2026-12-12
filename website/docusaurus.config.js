const {getDocusaurusConfig} = require('@vis.gl/docusaurus-website');
const {OptionDefaults: typedocOptionDefaults} = require('typedoc');
const path = require('path');

const examplesDirectory = path.resolve(__dirname, '../examples');
const modulesDirectory = path.resolve(__dirname, '../modules');
const websiteExamplesPath = path.resolve(__dirname, 'src/examples.tsx');
const websiteReactLumaDirectory = path.resolve(__dirname, 'src/react-luma');
const websiteBaseUrl = process.env.WEBSITE_BASE_URL || '/';
const websiteBasePathSegments = websiteBaseUrl.split('/').filter(Boolean);
const websiteRoutePrefix =
  websiteBasePathSegments.length === 0 ? '' : `/${websiteBasePathSegments.join('/')}`;

function prefixWebsiteRoute(route) {
  return `${websiteRoutePrefix}${route}`;
}

const config = getDocusaurusConfig({
  projectName: 'luma.gl',
  tagline: 'WebGPU and WebGL2 for visualization and compute',
  siteUrl: 'https://luma.gl',
  baseUrl: websiteBaseUrl,
  repoUrl: 'https://github.com/visgl/luma.gl',

  docsTableOfContents: require('../docs/table-of-contents.json'),

  examplesDir: './content/examples',
  exampleTableOfContents: require('./content/examples/table-of-contents.json'),

  search: 'local',
  customCss: ['./src/custom.css'],
  navbarItems: [
    {
      to: '/showcase',
      label: 'Showcase'
    },
    {
      to: '/docs/tutorials',
      label: 'Tutorials'
    },
    {
      to: 'https://medium.com/vis-gl',
      label: 'Blog'
    }
  ],
  plugins: [
    [
      '@docusaurus/plugin-client-redirects',
      {
        redirects: [
          // Keep reference URLs used by deck.gl and loaders.gl.
          {from: '/docs/api-reference/core/device', to: '/docs/packages/core/api/device'},
          {from: '/docs/api-reference/core/canvas-context', to: '/docs/packages/core/api/canvas-context'},
          {from: '/docs/api-reference/core/parameters', to: '/docs/packages/core/api/parameters'},
          {from: '/docs/api-reference/core/resources/buffer', to: '/docs/packages/core/api/resources/buffer'},
          {from: '/docs/api-reference/core/resources/sampler', to: '/docs/packages/core/api/resources/sampler'},
          {from: '/docs/api-reference/core/resources/texture', to: '/docs/packages/core/api/resources/texture'},
          {from: '/docs/api-reference/webgl', to: '/docs/packages/core/webgl'},
          {from: '/docs/api-reference/engine/model', to: '/docs/packages/engine/api/model'},
          {from: '/docs/api-reference/engine/shader-inputs', to: '/docs/packages/engine/api/shader-inputs'},
          {from: '/docs/api-reference/shadertools/shader-module', to: '/docs/packages/shaders/api/shader-module'},
          {from: '/docs/api-reference/gltf/post-process-gltf', to: '/docs/packages/engine/gltf/post-process-gltf'},
          {
            "from": "/docs/faq",
            "to": "/docs/getting-started"
          },
          {
            "from": "/docs/credits",
            "to": "/docs/references-and-credits"
          },
          {
            "from": "/docs/tutorials/whats-next",
            "to": "/docs/tutorials"
          },
          {
            "from": "/docs/legacy/porting-guide",
            "to": "/docs/upgrade-guide"
          },
          {
            "from": "/docs/api-guide/shaders/shader-passes",
            "to": "/docs/api-guide/engine/shader-passes"
          },
          {
            "from": "/docs/api-guide/shaders/scene-effect-attachments",
            "to": "/docs/api-guide/engine/scene-effect-attachments"
          },
          {
            "from": "/docs/api-guide/shaders/declarative-effects",
            "to": "/docs/api-guide/engine/declarative-effects"
          },
          {
            "from": "/examples/experimental/lucim-volume-lab",
            "to": "/examples/experimental/gpu-volume-lab"
          },
          {
            "from": "/docs/legacy/legacy-upgrade-guide",
            "to": "/docs/upgrade-guide"
          },
          {
            "from": "/docs/legacy/legacy-whats-new",
            "to": "/docs/whats-new"
          },
          {
            "from": [
              "/docs/api-guide/shaders/writing-customizable-shaders"
            ],
            "to": "/docs/api-guide/shaders/shader-injection"
          },
          {
            "from": [
              "/docs/tutorials/shader-hooks"
            ],
            "to": "/docs/tutorials/shader-injection"
          },
          {
            "from": [
              "/examples/tutorials/shader-hooks"
            ],
            "to": "/examples/tutorials/shader-injection"
          },
          {
            "from": [
              "/docs/developer-guide/editing"
            ],
            "to": "/docs/developer-guide/installing"
          },
          {
            "from": [
              "/docs/developer-guide/documentation"
            ],
            "to": "/docs/developer-guide/contributing"
          },
          {
            "from": [
              "/examples/showcase/crossfilter-supremacy"
            ],
            "to": "/examples/showcase/million-row-crossfilter"
          },
          {
            "from": [
              "/examples/arrow/arrow-path-model"
            ],
            "to": "/examples/arrow/arrow-lines"
          },
          {
            "from": [
              "/examples/arrow/arrow-instancing"
            ],
            "to": "/examples/showcase/instancing"
          },
          {
            "from": [
              "/examples/experimental/video-texture"
            ],
            "to": "/examples/api/video-texture"
          }
        ],
        createRedirects(existingPath) {
          // docs/examples/tutorials/*/packages <= /docs/tutorials
          if (existingPath.includes('/docs/examples/tutorials/')) {
            return [existingPath.replace('/docs/examples/tutorials/', '/docs/tutorials/')];
          }

          // docs/modules/*/packages <= modules/*/docs/packages
          if (existingPath.includes('/docs/modules/')) {
            return [
              existingPath
                .replace('/docs/modules/', '/modules/')
                // Replaces packages if present
                .replace('/packages/', '/docs/packages/')
            ];
          }
          return undefined; // Return a falsy value: no redirect created
        }
      }
    ]
  ]
});

const {
  onBrokenMarkdownLinks,
  presets: basePresets = [],
  plugins: basePlugins = [],
  staticDirectories = [],
  ...baseConfig
} = config;

module.exports = {
  ...baseConfig,
  baseUrl: websiteBaseUrl,
  themeConfig: {
    ...baseConfig.themeConfig,
    colorMode: {defaultMode: 'dark', disableSwitch: false, respectPrefersColorScheme: false},
    navbar: {
      ...baseConfig.themeConfig.navbar,
      items: baseConfig.themeConfig.navbar.items.flatMap(item =>
        item.href === 'https://github.com/visgl/luma.gl'
          ? [
              {
                type: 'html',
                position: 'right',
                className: 'navbar-badge',
                value: '<a class="navbar-project-badge" href="https://www.npmjs.com/package/@luma.gl/core" target="_blank" rel="noopener noreferrer" aria-label="@luma.gl/core on npm"><img src="https://img.shields.io/npm/dm/@luma.gl/core?label=downloads&amp;color=176b3a" alt="Monthly npm downloads for @luma.gl/core" height="20" /><svg class="navbar-project-icon" viewBox="0 0 18 7" width="24" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M0 0v6h5v1h4V6h9V0H0zm5 5H4V1h1v4zm4 0H7V1h3v4H9zm8 0h-1V1h1v4zM8 2v2h1V2H8z" /></svg><span>npm</span></a>'
              },
              {
                type: 'html',
                position: 'right',
                className: 'navbar-badge',
                value: '<a class="navbar-project-badge" href="https://github.com/visgl/luma.gl" target="_blank" rel="noopener noreferrer" aria-label="luma.gl on GitHub"><img src="https://img.shields.io/github/stars/visgl/luma.gl.svg?style=flat-square&amp;label=%E2%98%85&amp;logo=github&amp;logoColor=white&amp;color=24292f&amp;labelColor=24292f" alt="GitHub stars" height="20" /><svg class="navbar-project-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 .297C5.37.297 0 5.67 0 12.297c0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.043-1.61-4.043-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.09-.745.083-.729.083-.729 1.205.084 1.838 1.237 1.838 1.237 1.07 1.835 2.807 1.305 3.492.998.108-.776.418-1.305.762-1.605-2.665-.3-5.467-1.334-5.467-5.931 0-1.31.467-2.381 1.236-3.221-.124-.303-.536-1.524.118-3.176 0 0 1.008-.322 3.301 1.23a11.52 11.52 0 0 1 3.003-.404c1.018.005 2.042.138 3.003.404 2.291-1.552 3.297-1.23 3.297-1.23.656 1.652.244 2.873.12 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.628-5.479 5.925.43.372.823 1.102.823 2.222 0 1.606-.015 2.898-.015 3.293 0 .322.216.694.825.576C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" /></svg><span>GitHub</span></a>'
              }
            ]
          : item.type === 'html' && item.value?.includes('openvisualization.org')
            ? [{...item, value: item.value.replace('https://openvisualization.org', 'https://openvisualization.com')}]
            : [item]
      )
    },
    footer: baseConfig.themeConfig?.footer
      ? {
          ...baseConfig.themeConfig.footer,
          links: baseConfig.themeConfig.footer.links.map(section => ({
            ...section,
            items: section.items.map(item =>
              item.label === 'deck.gl' ? {...item, href: 'https://deck.gl'} : item
            )
          })),
          copyright:
            '<div class="footer__legal-notice">Copyright <a href="https://openjsf.org">OpenJS Foundation</a> and luma.gl contributors. All rights reserved. The <a href="https://openjsf.org">OpenJS Foundation</a> has registered trademarks and uses trademarks. For a list of trademarks of the <a href="https://openjsf.org">OpenJS Foundation</a>, please see our <a href="https://trademark-policy.openjsf.org/">Trademark Policy</a> and <a href="https://trademark-list.openjsf.org/">Trademark List</a>. Trademarks and logos not indicated on the <a href="https://trademark-list.openjsf.org">list of OpenJS Foundation trademarks</a> are trademarks™ or registered® trademarks of their respective holders. Use of them does not imply any affiliation with or endorsement by them.</div><div class="footer__legal-links"><a href="' + websiteBaseUrl + 'docs/references-and-credits">Attribution</a> | <a href="https://openjsf.org/">The OpenJS Foundation</a> | <a href="https://ai-coding-assistants-policy.openjsf.org/">AI Coding Assistants Policy</a> | <a href="https://bylaws.openjsf.org/">Bylaws</a> | <a href="https://code-of-conduct.openjsf.org">Code of Conduct</a> | <a href="https://www.linuxfoundation.org/cookies/">Cookie Policy</a> | <a href="https://privacy-policy.openjsf.org/">Privacy Policy</a> | <a href="https://terms-of-use.openjsf.org/">Terms of Use</a> | <a href="https://trademark-list.openjsf.org/">Trademark List</a> | <a href="https://trademark-policy.openjsf.org/">Trademark Policy</a></div>'
        }
      : undefined
  },
  staticDirectories: [...staticDirectories, '.generated/example-assets'],
  presets: basePresets.map(preset => {
    if (Array.isArray(preset) && preset[0] === 'classic') {
      return [preset[0], {...preset[1], blog: false}];
    }
    return preset;
  }),
  plugins: [
    ...basePlugins.map(plugin => {
      if (
        Array.isArray(plugin) &&
        plugin[0] === '@docusaurus/plugin-content-docs' &&
        plugin[1]?.id === 'examples'
      ) {
        return [
          plugin[0],
          {
            ...plugin[1],
            docItemComponent: path.resolve(__dirname, 'src/components/example-doc-item.tsx')
          }
        ];
      }
      if (Array.isArray(plugin) && plugin[0] === '@cmfcmf/docusaurus-search-local') {
        return [
          plugin[0],
          {
            ...plugin[1],
            indexDocs: true,
            indexBlog: false,
            indexPages: true
          }
        ];
      }
      return plugin;
    }),
    function exampleNavigationLifecycle() {
      return {
        name: 'example-navigation-lifecycle',
        getClientModules() {
          return [path.resolve(__dirname, 'src/client-modules/example-navigation.ts')];
        }
      };
    },
    [
      '@signalwire/docusaurus-plugin-llms-txt',
      {
        siteTitle: 'luma.gl',
        siteDescription: 'WebGPU and WebGL2 framework documentation for visualization and compute.',
        // Plugin 1.x builds its route tree from base-prefixed Docusaurus paths.
        // Preserve the configured three levels after the post-build base-path normalization.
        depth: Math.min(5, 3 + websiteBasePathSegments.length),
        enableDescriptions: true,
        includeOrder: [
          '/docs/getting-started',
          '/docs/capabilities',
          '/docs/tutorials/**',
          '/docs/api-guide/**',
          '/docs/packages/**',
          '/docs/developer-guide/**'
        ].map(prefixWebsiteRoute),
        onRouteError: 'throw',
        content: {
          enableMarkdownFiles: true,
          enableLlmsFullTxt: false,
          relativePaths: false,
          includeBlog: false,
          includePages: false,
          includeDocs: true,
          includeVersionedDocs: false,
          includeGeneratedIndex: true,
          // Plugin 1.x matches these globs against base-prefixed Docusaurus routes.
          excludeRoutes: ['/docs/legacy/**', '/examples/**'].map(prefixWebsiteRoute)
        }
      }
    ],
    [
      'docusaurus-plugin-typedoc',
      {
        id: 'core-api-reference',
        name: '@luma.gl/core generated API',
        entryPoints: ['../modules/core/src/api/index.ts'],
        tsconfig: '../modules/core/tsconfig.json',
        out: '../docs/packages/core/generated',
        docsPath: '../docs',
        readme: 'none',
        excludeInternal: true,
        excludePrivate: true,
        excludeProtected: true,
        blockTags: [...typedocOptionDefaults.blockTags, '@note', '@todo'],
        gitRevision: 'master',
        sidebar: {
          autoConfiguration: false
        }
      }
    ],
    [
      'docusaurus-plugin-typedoc',
      {
        id: 'engine-api-reference',
        name: '@luma.gl/engine generated API',
        entryPoints: [
          '../modules/engine/src/api/index.ts',
          '../modules/engine/src/materials/index.ts',
          '../modules/engine/src/scenegraph/index.ts'
        ],
        tsconfig: '../modules/engine/tsconfig.json',
        out: '../docs/packages/engine/generated',
        docsPath: '../docs',
        readme: 'none',
        excludeInternal: true,
        excludePrivate: true,
        excludeProtected: true,
        blockTags: [...typedocOptionDefaults.blockTags, '@note', '@todo'],
        gitRevision: 'master',
        sidebar: {autoConfiguration: false}
      }
    ],
    [
      'docusaurus-plugin-typedoc',
      {
        id: 'shaders-api-reference',
        name: '@luma.gl/shaders generated API',
        entryPoints: ['../modules/shaders/src/index.ts'],
        tsconfig: '../modules/shaders/tsconfig.json',
        out: '../docs/packages/shaders/generated',
        docsPath: '../docs',
        readme: 'none',
        excludeInternal: true,
        excludePrivate: true,
        excludeProtected: true,
        blockTags: [...typedocOptionDefaults.blockTags, '@note', '@todo'],
        gitRevision: 'master',
        sidebar: {autoConfiguration: false}
      }
    ],
    function slangShaderSources() {
      return {
        name: 'slang-shader-sources',
        configureWebpack() {
          return {module: {rules: [{test: /\.slang$/, type: 'asset/source'}]}};
        }
      };
    },
    function maplibreWorkerAssets() {
      return {
        name: 'maplibre-worker-assets',
        configureWebpack(_configuration, isServer) {
          return {
            module: {
              rules: [{
                test: /maplibre-gl-worker\.mjs$/,
                resourceQuery: /worker&url/,
                type: 'asset/resource',
                generator: {filename: `assets/maplibre/[name][ext]`, emit: !isServer}
              }]
            }
          };
        }
      };
    },
    function deckCommunitySourceAliases() {
      return {
        name: 'deck-community-source-aliases',
        configureWebpack(_configuration, isServer) {
          // Subpath aliases must precede the package aliases generated by ocular.
          _configuration.resolve.alias = {
            '@luma.gl/graph/_internal/dynamic-resources': path.resolve(__dirname, '../modules/graph/src/api/dynamic-resources'),
            '@luma.gl/graph/gpu-simple-graph/cpu': path.resolve(__dirname, '../modules/graph/src/api/simple-graph/operations/cpu'),
            '@luma.gl/graph/gpu-simple-graph/webgl': path.resolve(__dirname, '../modules/graph/src/api/simple-graph/operations/webgl'),
            '@luma.gl/graph/gpu-simple-graph/webgpu': path.resolve(__dirname, '../modules/graph/src/api/simple-graph/operations/webgpu'),
            '@luma.gl/graph/gpu-simple-graph': path.resolve(__dirname, '../modules/graph/src/api/simple-graph'),
            '@luma.gl/graph/arrow/adapters': path.resolve(__dirname, '../modules/graph/src/arrow/adapters.ts'),
            '@luma.gl/graph/arrow': path.resolve(__dirname, '../modules/graph/src/arrow'),
            '@luma.gl/engine/arrow': path.resolve(__dirname, '../modules/engine/src/arrow'),
            '@luma.gl/core/test-utils': path.resolve(__dirname, '../modules/core/src/test-utils'),
            '@luma.gl/engine/effects': path.resolve(__dirname, '../modules/engine/src/effects'),
            '@luma.gl/engine/text/fonts': path.resolve(__dirname, '../modules/engine/src/text/fonts'),
            '@luma.gl/engine/text/3d': path.resolve(__dirname, '../modules/engine/src/text/text-3d'),
            '@luma.gl/engine/text/experimental': path.resolve(__dirname, '../modules/engine/src/text/experimental.ts'),
            '@luma.gl/engine/text': path.resolve(__dirname, '../modules/engine/src/text'),
            '@luma.gl/engine/gltf/physics': path.resolve(__dirname, '../modules/engine/src/gltf/physics'),
            '@luma.gl/engine/gltf': path.resolve(__dirname, '../modules/engine/src/gltf'),
            '@luma.gl/engine/splats': path.resolve(__dirname, '../modules/engine/src/splats'),
            '@luma.gl/engine/models': path.resolve(__dirname, '../modules/engine/src/models'),
            '@luma.gl/engine/physics': path.resolve(__dirname, '../modules/engine/src/graph/physics'),
            ..._configuration.resolve.alias
          };
          return {
            mergeStrategy: {'resolve.modules': 'replace'},
            resolve: {
              // Resolve dependency-local versions before the shared website's root fallbacks.
              modules: [
                'node_modules',
                path.resolve(__dirname, 'node_modules'),
                path.resolve(__dirname, '../node_modules')
              ],
              alias: {
                'apache-arrow/type$': path.resolve(
                  __dirname,
                  '../examples/experimental/gpu-parquet-constellation/apache-arrow-type-compat.js'
                ),
                '@deck.gl-community/arrow-layers$': path.resolve(
                  __dirname,
                  '../modules/deck-arrow-layers/src/index.ts'
                ),
                '@deck.gl-community/gpu-layers$': path.resolve(
                  __dirname,
                  '../modules/deck-gpu-layers/src/index.ts'
                ),
                '@deck.gl-community/gpu-layers/query$': path.resolve(
                  __dirname,
                  '../modules/deck-gpu-layers/src/query/index.ts'
                )
              }
            },
            ...(isServer
              ? {}
              : {
                  optimization: {
                    splitChunks: {
                      cacheGroups: {
                        // The default shared chunk requires use by half of all documentation routes.
                        websiteExamples: {
                          name: 'website-examples',
                          chunks: 'async',
                          minChunks: 2,
                          priority: 45,
                          reuseExistingChunk: true,
                          test(module) {
                            const resource = module.resource;
                            return Boolean(
                              resource &&
                                (resource === websiteExamplesPath ||
                                  resource.startsWith(`${examplesDirectory}${path.sep}`) ||
                                  resource.startsWith(`${modulesDirectory}${path.sep}`) ||
                                  resource.startsWith(`${websiteReactLumaDirectory}${path.sep}`))
                            );
                          }
                        }
                      }
                    }
                  }
                }),
            watchOptions: {
              aggregateTimeout: 200,
              poll: 1000
            }
          };
        }
      };
    }
  ],
  future: {
    // `v4: true` without `useCssCascadeLayers`. The browserslist target includes browsers
    // without `@layer`, so the layers are polyfilled per file and Infima outranks site CSS.
    v4: {
      removeLegacyPostBuildHeadAttribute: true,
      useCssCascadeLayers: false,
      siteStorageNamespacing: true,
      fasterByDefault: true,
      mdx1CompatDisabledByDefault: true
    },
    faster: true
  },
  markdown: {
    ...(config.markdown || {}),
    hooks: {
      ...(config.markdown?.hooks || {}),
      onBrokenMarkdownLinks: onBrokenMarkdownLinks || 'warn'
    }
  }
};
