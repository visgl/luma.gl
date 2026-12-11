// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {readFileSync, statSync} from 'node:fs';
import path from 'node:path';
import typescript from 'typescript';

/** Check candidates without throwing on an absent extension. */
const isFile = filename => statSync(filename, {throwIfNoEntry: false})?.isFile();

/** Trace local imports once during publishing. Keep paths relative to the example for the editor. */
export function getExampleProject(examplesDirectory, directory) {
  const root = path.join(examplesDirectory, directory);
  const files = new Set();
  const assets = {};
  for (const filename of ['app.ts', 'app.tsx', 'index.html', 'package.json']) {
    const entry = path.join(root, filename);
    if (isFile(entry)) visitSource(entry, {files, root, examplesDirectory});
  }
  // StackBlitz's project files are text. Only embed assets explicitly requested by the example.
  const packagePath = path.join(root, 'package.json');
  if (isFile(packagePath)) {
    const metadata = JSON.parse(readFileSync(packagePath, 'utf8'));
    for (const asset of metadata.exampleAssets ?? []) {
      const filename = path.resolve(root, asset);
      if (path.relative(root, filename).startsWith('..')) throw new Error(`Invalid asset ${asset}`);
      assets[asset] = readFileSync(filename, 'base64');
    }
  }
  return {files: [...files], assets};
}

/** Walk each local dependency once, including cycles and shared modules. */
function visitSource(filename, context) {
  const {files, root, examplesDirectory} = context;
  const relative = path.relative(root, filename).split(path.sep).join('/');
  if (files.has(relative)) return;
  files.add(relative);
  if (!/\.[jt]sx?$/.test(filename)) return;
  const source = readFileSync(filename, 'utf8');
  for (const {fileName} of typescript.preProcessFile(source, true, true).importedFiles) {
    if (!fileName.startsWith('.')) continue;
    const base = path.resolve(path.dirname(filename), fileName.split('?')[0]);
    if (path.relative(examplesDirectory, base).startsWith('..')) continue;
    const dependency = ['', '.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx']
      .map(suffix => base + suffix).find(isFile);
    if (!dependency) throw new Error(`Missing ${fileName} imported by ${filename}`);
    if (/\.(?:[jt]sx?|css|slang|wgsl|glsl|json)$/i.test(dependency)) visitSource(dependency, context);
  }
}
