// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// node scripts/benchmarks/wgsl-comments.mjs [checkout-to-measure]
// Requires installed workspace dependencies and Playwright Chromium.
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {chromium} from 'playwright';

const bundle = await build({
  stdin: {
    resolveDir: resolve(process.argv[2] || '.'),
    contents: `
      export {WGSLShaderAssembler, maskWGSLComments} from './modules/shaders/src/wgsl/index';
      export {pbrMaterial} from './modules/shaders/src/modules/lighting/pbr-material/pbr-material';
    `
  },
  bundle: true,
  globalName: 'shaders',
  write: false
});

const browser = await chromium.launch({channel: 'chromium'});
try {
  const page = await browser.newPage();
  await page.addScriptTag({content: bundle.outputFiles[0].text});
  const results = await page.evaluate(() => {
    const {WGSLShaderAssembler, maskWGSLComments, pbrMaterial} = globalThis.shaders;
    const assembler = new WGSLShaderAssembler();
    const maps = ['BASECOLOR', 'TRANSMISSION', 'NORMAL', 'EMISSIVE', 'OCCLUSION', 'METALROUGHNESS'];
    const inputs = Array.from({length: 2 ** maps.length}, (_, mask) => ({
      platformInfo: {type: 'webgpu', gpu: 'apple', shaderLanguage: 'wgsl'},
      source: '@vertex fn vertexMain() -> @builtin(position) vec4f {return vec4f(0.0);}',
      modules: [pbrMaterial],
      defines: Object.fromEntries(maps.map((name, index) => [
        `HAS_${name}MAP`, Boolean(mask & (1 << index))
      ]))
    }));
    const full = inputs.at(-1);
    const source = assembler.assembleWGSLShader(full).source;
    const plain = maskWGSLComments(source);

    // Discard the warmup batch and report median time per call without a timing assertion.
    function measure(run) {
      const samples = [];
      let checksum = 0;
      for (let batch = 0; batch < 8; batch++) {
        const start = performance.now();
        for (const input of inputs) {
          const result = run(input);
          checksum += result.charCodeAt(result.length >> 1);
        }
        const elapsed = performance.now() - start;
        if (batch > 0) samples.push(elapsed / inputs.length);
      }
      samples.sort((left, right) => left - right);
      return {milliseconds: samples[3], checksum};
    }

    return {
      'Mask plain source': measure(() => maskWGSLComments(plain)),
      'Mask PBR source': measure(() => maskWGSLComments(source)),
      'Assemble repeated PBR': measure(() => assembler.assembleWGSLShader(full).source),
      'Assemble varied PBR': measure(input => assembler.assembleWGSLShader(input).source)
    };
  });
  console.table(results);
} finally {
  await browser.close();
}
