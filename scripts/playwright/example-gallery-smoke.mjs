// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

// Run with a local production website base URL. Requires Chrome with WebGPU and WebGL2.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {selectDeviceBackend} from './select-device-backend.mjs';

const [baseUrl, ...selection] = process.argv.slice(2);
if (!baseUrl) throw new Error('Pass the base URL of the built website');
const viewport = {width: 1240, height: 766};
const cases = {
  'arrow/arrow-filtering': ['webgpu', 'webgl'],
  'arrow/arrow-temporal-starfield': ['webgpu', 'webgl'],
  'experimental/gpu-parquet-constellation': ['webgpu-core-max'],
  'tutorials/shader-injection': ['webgl'],
  'showcase/vector-field-lab': ['webgpu'],
  'showcase/gltf-area-lights': ['webgpu', 'webgl'],
  'tutorials/slang-shaders': ['webgpu', 'webgl'],
  'tutorials/slang-particles': ['webgpu'],
  'showcase/gaussian-splat-viewer': ['webgpu'],
  'showcase/gltf-audio': ['webgpu'],
  'showcase/gltf-audio-environment': ['webgpu'],
  'showcase/gltf-audio-graph': ['webgpu']
};

async function checkExample(page, identifier, backend) {
  const sourceRequests = [];
  const failures = [];
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (/\/example-assets\/.*\/app\.tsx?$/.test(response.url())) {
      sourceRequests.push(new URL(response.url()).pathname);
      if (!response.ok()) failures.push(response.url());
    }
  });
  page.setDefaultTimeout(15000);
  await page.goto(new URL('examples/' + identifier, baseUrl).href, {waitUntil: 'domcontentloaded'});
  const running = page.locator('[data-luma-example-state="running"]').first();
  await running.waitFor();
  assert(await selectDeviceBackend(page, backend), 'Backend unavailable');
  await running.waitFor();
  const expand = page.getByLabel('Expand info box').first();
  if (await expand.isVisible()) await expand.click();
  if (identifier.includes('arrow-filtering')) {
    await page.getByText('Filter', {exact: true}).first().click();
    const slider = page.locator('input[type=range]').first();
    const initial = await slider.inputValue();
    await slider.press('ArrowRight');
    assert.notEqual(await slider.inputValue(), initial);
  } else if (identifier.includes('temporal-starfield')) {
    await page.getByText('Loaded 8 of 8 batches').waitFor();
  } else if (identifier.includes('parquet')) {
    for (const codec of ['uncompressed', 'snappy', 'lz4-raw']) {
      await page.locator('[data-compression]').selectOption(codec);
      await page.locator('[data-run-selected]:enabled').waitFor({timeout: 60000});
      assert.match(await page.locator('[data-parquet-status]').innerText(), /GPU warmed/);
      assert.match(await page.locator('[data-parquet-measurements]').innerText(), /Exact match/);
    }
  } else if (identifier.includes('shader-injection')) {
    assert.equal(await page.locator('[data-luma-device-tab^="webgpu"]').count(), 0);
  } else if (identifier.includes('vector-field')) {
    assert.equal(await page.locator('[data-field-panel-label]').count(), 4);
    await page.locator('[data-field-preset]').selectOption('taylor-green');
    await page.getByText('Flow topology', {exact: true}).waitFor();
  } else if (identifier.includes('area-lights')) {
    assert.equal(await page.locator('#area-light-scene').inputValue(), 'demo');
    await page.locator('#frame-area-lights').click();
  } else if (identifier.includes('slang-')) {
    for (const size of [viewport, {width: 390, height: 844}]) {
      await page.setViewportSize(size);
      const bar = await page.locator('.luma-tutorial-controls').boundingBox();
      assert(
        bar &&
          bar.y >= 0 &&
          bar.y + bar.height <= size.height &&
          bar.x >= 0 &&
          bar.x + bar.width <= size.width,
        JSON.stringify(bar)
      );
    }
  } else {
    const implementation = identifier.includes('audio')
      ? 'gltf/audio/app.ts'
      : 'showcase/gaussian-splats/app.ts';
    await page
      .locator('button:visible')
      .filter({hasText: /^Source$/})
      .last()
      .click();
    await page
      .locator('[data-example-source-viewer], .luma-example-infobox pre')
      .filter({hasText: 'import '})
      .first()
      .waitFor();
    assert(
      sourceRequests.some(path => path.endsWith(implementation)),
      sourceRequests.join(', ')
    );
  }
  await page.setViewportSize({width: 980, height: 680});
  await page.evaluate(
    () =>
      new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))
      )
  );
  assert.equal(await running.count(), 1);
  assert.deepEqual(failures, []);
}

const browser = await chromium.launch({channel: 'chrome'});
try {
  for (const identifier of selection.length ? selection : Object.keys(cases)) {
    for (const backend of cases[identifier]) {
      const page = await browser.newPage({viewport});
      try {
        await checkExample(page, identifier, backend);
        console.log('PASS', identifier, backend);
      } catch (error) {
        console.error('FAIL', identifier, backend, error.message);
        process.exitCode = 1;
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}
