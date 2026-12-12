import {defineConfig} from 'vite';

const alias = {
  '@deck.gl-community/gpu-layers': `${__dirname}/../../../modules/deck-gpu-layers/src`,
  '@luma.gl/core': `${__dirname}/../../../modules/core/src`,
  '@luma.gl/engine/models': `${__dirname}/../../../modules/engine/src/models`,
  '@luma.gl/engine/physics': `${__dirname}/../../../modules/engine/src/graph/physics`,
  '@luma.gl/engine/text/fonts': `${__dirname}/../../../modules/engine/src/text/fonts`,
  '@luma.gl/engine/text/3d': `${__dirname}/../../../modules/engine/src/text/text-3d`,
  '@luma.gl/engine/text/experimental': `${__dirname}/../../../modules/engine/src/text/experimental.ts`,
  '@luma.gl/engine/text': `${__dirname}/../../../modules/engine/src/text`,
  '@luma.gl/engine/effects': `${__dirname}/../../../modules/engine/src/effects`,
  '@luma.gl/engine': `${__dirname}/../../../modules/engine/src`,
  '@luma.gl/shaders': `${__dirname}/../../../modules/shaders/src`,
  '@luma.gl/graph/gpgpu/cpu': `${__dirname}/../../../modules/graph/src/gpgpu/operations/cpu`,
  '@luma.gl/graph/gpgpu/webgl': `${__dirname}/../../../modules/graph/src/gpgpu/operations/webgl`,
  '@luma.gl/graph/gpgpu/webgpu': `${__dirname}/../../../modules/graph/src/gpgpu/operations/webgpu`,
  '@luma.gl/graph/api/simple-graph': `${__dirname}/../../../modules/graph/src/api/simple-graph`,
  '@luma.gl/graph/gpgpu': `${__dirname}/../../../modules/graph/src/gpgpu`,
  '@luma.gl/graph/arrow': `${__dirname}/../../../modules/graph/src/arrow`,
  '@luma.gl/graph': `${__dirname}/../../../modules/graph/src`,
  '@luma.gl/core/webgpu': `${__dirname}/../../../modules/core/src/webgpu`
};

export default defineConfig({
  resolve: {
    alias,
    dedupe: [
      '@deck.gl-community/gpu-layers',
      '@luma.gl/core',
      '@luma.gl/engine',
      '@luma.gl/shaders',
      '@luma.gl/graph/api/simple-graph',
      '@luma.gl/core/webgpu'
    ]
  },
  optimizeDeps: {exclude: Object.keys(alias)},
  server: {open: true}
});
