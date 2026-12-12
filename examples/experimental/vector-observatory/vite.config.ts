import {defineConfig} from 'vite';

export default defineConfig({
  build: {rollupOptions: {input: {main: `${__dirname}/index.html`, gfs: `${__dirname}/gfs.html`}}},
  resolve: {
    alias: {
      '@luma.gl/graph/gpgpu/cpu': `${__dirname}/../../../modules/graph/src/gpgpu/operations/cpu`,
      '@luma.gl/graph/gpgpu/webgl': `${__dirname}/../../../modules/graph/src/gpgpu/operations/webgl`,
      '@luma.gl/graph/gpgpu/webgpu': `${__dirname}/../../../modules/graph/src/gpgpu/operations/webgpu`,
      '@luma.gl/graph/api/simple-graph': `${__dirname}/../../../modules/graph/src/api/simple-graph`,
      '@luma.gl/graph/gpgpu': `${__dirname}/../../../modules/graph/src/gpgpu`,

      '@luma.gl/engine/models': `${__dirname}/../../../modules/engine/src/models`,
      '@luma.gl/engine/physics': `${__dirname}/../../../modules/engine/src/graph/physics`,
      ...Object.fromEntries(
        ['core', 'engine', 'shaders', 'webgpu', 'constants', 'graph', 'anari'].map(name => [
          `@luma.gl/${name}`,
          `${__dirname}/../../../modules/${name}/src`
        ])
      )
    }
  },
  server: {open: true}
});
