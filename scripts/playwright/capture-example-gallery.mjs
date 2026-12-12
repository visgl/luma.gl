// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// Serve website/build with serve-static-website.mjs, then pass the base URL, output folder and page IDs.
// Inspect the resulting posters before copying them into website/static/images/examples.
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const [baseUrl, outputDirectory, ...identifiers] = process.argv.slice(2);
if (!identifiers.length) throw new Error('Expected base URL, output directory and example IDs');

const browser = await chromium.launch({channel: 'chrome'});
try {
  for (const identifier of identifiers) {
    if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(identifier)) throw new Error(identifier);
    const page = await browser.newPage({viewport: {width: 1600, height: 900}});
    try {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(new URL('examples/' + identifier, baseUrl).href, {
        waitUntil: 'domcontentloaded'
      });
      const standalone = identifier.startsWith('three/');
      const example = page
        .locator(standalone ? 'iframe[src*="standalone-examples"]' : '[data-luma-example-page]')
        .first();
      await example.waitFor({timeout: 15000});
      // Size the actual drawing surface before capture, including iframe and HTML examples.
      await page.addStyleTag({
        content: `
        iframe[src*="standalone-examples"], [data-luma-example-page] {width:1280px!important;height:720px!important;min-height:720px!important}
        .luma-example-infobox,[data-luma-device-selector],[data-luma-example-stats],[data-luma-example-mobile-badge]{visibility:hidden!important}
      `
      });
      if (standalone) {
        await example.contentFrame().locator('canvas').first().waitFor();
      } else {
        await page.waitForFunction(() => {
          const state = document.querySelector('[data-luma-example-page]')?.dataset
            .lumaExampleState;
          return state && state !== 'loading';
        });
        const state = await example.getAttribute('data-luma-example-state');
        if (state !== 'running') throw new Error('Example state ' + state);
      }
      if (identifier === 'v10/gpgpu' || identifier === 'v10/gpu-graph-calculator') {
        await page.locator('.data-row').first().waitFor();
        if (identifier === 'v10/gpgpu') await page.locator('#expression-run').click();
        await page.locator('.output-column').first().waitFor();
      }
      // Let simulations develop and give nested standalone scenes time to submit their first frame.
      await page.waitForTimeout(3500);
      if (errors.length) throw new Error(errors.join('\n'));
      const filename = path.join(outputDirectory, identifier + '.jpg');
      await mkdir(path.dirname(filename), {recursive: true});
      await example.screenshot({path: filename, quality: 91, timeout: 10000});
      console.log(filename);
    } catch (error) {
      console.error(identifier, error.message);
      process.exitCode = 1;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
