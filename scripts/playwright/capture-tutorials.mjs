// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// Run from the repository root with the directory containing each exported example's dist/.
import {chromium} from 'playwright';
import path from 'node:path';
import {preview} from 'vite';

const [directory, outputDirectory, backend = 'webgpu'] = process.argv.slice(2);
if (!directory || !outputDirectory) throw new Error('Expected project and screenshot directories');
const browser = await chromium.launch({channel: 'chrome'});
try {
  for (const name of ['hello-triangle', 'hello-triangle-geometry', 'hello-cube', 'hello-two-cubes', 'hello-instancing', 'hello-instanced-cubes']) {
    const server = await preview({
      configFile: false,
      root: path.resolve(directory, name),
      preview: {host: '127.0.0.1', port: 4173}
    });
    const page = await browser.newPage({viewport: {width: 800, height: 600}});
    try {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error' && !message.text().includes('404')) errors.push(message.text());
      });
      // Freeze animation time before device initialization. These lessons use fixed cameras and data.
      await page.clock.setFixedTime(new Date('2026-01-01T00:00:00Z'));
      if (backend === 'webgl') {
        await page.addInitScript(() => Object.defineProperty(navigator, 'gpu', {value: undefined}));
      }
      await page.goto(server.resolvedUrls.local[0]);
      const canvas = page.locator('canvas').first();
      await canvas.waitFor({timeout: 5000});
      await page.waitForLoadState('networkidle');
      const actual = await canvas.evaluate(element => element.getContext('webgl2') ? 'webgl' : 'webgpu');
      if (actual !== backend || errors.length) throw new Error(`${name} (${actual}): ${errors.join('\n')}`);
      const filename = name.replace(/^hello-(.*cubes)$/, '$1');
      await canvas.screenshot({path: path.join(outputDirectory, filename + '.jpg'), quality: 92});
      console.log(`${name} (${backend})`);
    } finally {
      await page.close();
      await server.close();
    }
  }
} finally {
  await browser.close();
}
