import {defineConfig} from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        landingRig: `${__dirname}/landing-rig.html`,
        fourBar: `${__dirname}/four-bar.html`,
        gantry: `${__dirname}/gantry.html`,
        gripper: `${__dirname}/gripper.html`,
        armContact: `${__dirname}/arm-contact.html`,
        index: `${__dirname}/index.html`,
        wreckingBall: `${__dirname}/wrecking-ball.html`
      }
    }
  },
  resolve: {
    alias: {
      '@luma.gl/graph/gpgpu/cpu': `${__dirname}/../../../modules/graph/src/gpgpu/operations/cpu`,
      '@luma.gl/graph/gpgpu/webgl': `${__dirname}/../../../modules/graph/src/gpgpu/operations/webgl`,
      '@luma.gl/graph/gpgpu/webgpu': `${__dirname}/../../../modules/graph/src/gpgpu/operations/webgpu`,
      '@luma.gl/graph/api/simple-graph': `${__dirname}/../../../modules/graph/src/api/simple-graph`,
      '@luma.gl/graph/gpgpu': `${__dirname}/../../../modules/graph/src/gpgpu`,

      '@luma.gl/engine/materials': `${__dirname}/../../../modules/engine/src/materials`,
      '@luma.gl/engine/lighting': `${__dirname}/../../../modules/engine/src/lighting`,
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
