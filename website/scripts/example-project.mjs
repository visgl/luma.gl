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
  for (const filename of ['app.ts', 'app.tsx', 'index.html', 'package.json', 'tsconfig.json']) {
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
  const {files, root} = context;
  const relative = path.relative(root, filename).split(path.sep).join('/');
  if (files.has(relative)) return;
  files.add(relative);
  if (relative === 'index.html') {
    visitScripts(readFileSync(filename, 'utf8'), context);
    return;
  }
  if (!/\.[jt]sx?$/.test(filename)) return;
  visitImports(readFileSync(filename, 'utf8'), filename, context);
}

/** Follow imports from either a module file or an inline module script. */
function visitImports(source, filename, context) {
  const {examplesDirectory} = context;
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

/** Resolve local module entry points using Vite's project-relative URL convention. */
function visitScripts(html, context) {
  for (const [, attributes] of html.matchAll(/<link\b([^>]*)>/gi)) {
    if (!/\brel\s*=\s*["']stylesheet["']/i.test(attributes)) continue;
    const stylesheet = attributes.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (stylesheet?.startsWith('.')) visitEntry(stylesheet, context);
  }
  for (const [, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (!/\btype\s*=\s*["']module["']/i.test(attributes)) continue;
    const source = attributes.match(/\bsrc\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!source) visitImports(body, path.join(context.root, 'index.html'), context);
    else if (!/^(?:[a-z]+:|\/\/)/i.test(source)) visitEntry(source, context);
  }
}

/** Resolve an HTML reference confined to the example source tree. */
function visitEntry(source, context) {
  const filename = path.resolve(context.root, source.split(/[?#]/)[0].replace(/^\//, ''));
  if (path.relative(context.examplesDirectory, filename).startsWith('..')) return;
  if (!isFile(filename)) throw new Error(`Missing module entry ${source} in ${context.root}`);
  visitSource(filename, context);
}
