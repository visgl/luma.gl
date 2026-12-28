// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {expect, it} from 'vitest';

// Bundlers that split code choose their own module order. If a compiled query subclass and its
// base class share an import cycle, the subclass can be evaluated first and throw while loading.
it.each([
  'arrow',
  'gpu-sql'
])('loads code-split bundles of gpu-dataframe and %s', async entryPoint => {
  const outputDirectory = await mkdtemp(join(tmpdir(), 'luma-graph-bundle-'));
  try {
    await build({
      entryPoints: {
        companion: `modules/graph/src/${entryPoint}/index.ts`,
        dataframe: 'modules/graph/src/gpu-dataframe/index.ts'
      },
      bundle: true,
      splitting: true,
      format: 'esm',
      outdir: outputDirectory,
      outExtension: {'.js': '.mjs'},
      logLevel: 'silent'
    });
    const companionUrl = pathToFileURL(join(outputDirectory, 'companion.mjs')).href;
    const dataframeUrl = pathToFileURL(join(outputDirectory, 'dataframe.mjs')).href;
    await import(/* @vite-ignore */ companionUrl);
    const dataframe = await import(/* @vite-ignore */ dataframeUrl);
    expect(dataframe.CompiledGPUDataFrameSort.prototype).toBeInstanceOf(
      dataframe.CompiledGPUDataFrameQuery
    );
  } finally {
    await rm(outputDirectory, {recursive: true, force: true});
  }
});
