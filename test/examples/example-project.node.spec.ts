// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import path from 'node:path';
import {globSync, readFileSync} from 'node:fs';
import {expect, test, vi} from 'vitest';
import {getExampleProject} from '../../website/scripts/example-project.mjs';
import {
  getVisibleSourceFiles,
  loadExampleProject,
  makeEditorProject
} from '../../examples/example-project';

test('keeps local images in the public directory of their example', () => {
  const images = globSync('*/*/**/*.{avif,bmp,gif,jpeg,jpg,png,svg,webp}', {
    cwd: path.resolve('examples'),
    exclude: ['**/node_modules/**', '**/dist/**', '**/build/**']
  });
  expect(images).toContain(path.join('tutorials', 'hello-cube', 'public', 'vis-logo.png'));
  expect(images.filter(filename => filename.split(path.sep)[2] !== 'public')).toEqual([]);
});

test('publishes both shader sources, displays the current backend and exports the texture', () => {
  const root = path.resolve('examples');
  const directory = 'tutorials/hello-cube';
  const {files, assets} = getExampleProject(root, directory);
  const sources = files.map((filename: string) => ({
    path: filename,
    source: readFileSync(path.join(root, directory, filename), 'utf8')
  }));
  expect(getVisibleSourceFiles(sources, false).map(file => file.path)).toEqual([
    'app.ts',
    'wgsl.ts',
    'index.html',
    'package.json'
  ]);
  expect(getVisibleSourceFiles(sources, true).map(file => file.path)).toEqual([
    'app.ts',
    'glsl.ts',
    'index.html',
    'package.json'
  ]);
  const project = makeEditorProject({files: sources, assets});
  expect(project.files['glsl.ts']).toContain('#version 300 es');
  expect(project.files['wgsl.ts']).toContain('@vertex');
  expect(project.files['restore-assets.mjs']).toContain(
    readFileSync(path.join(root, directory, 'public/vis-logo.png'), 'base64')
  );
  expect(JSON.parse(project.files['package.json']).scripts.start).toContain(
    'node restore-assets.mjs'
  );
});

test('keeps shared imports and nested files with matching names distinct', () => {
  const {files, openFile} = makeEditorProject({
    assets: {},
    files: [
      {path: 'app.ts', source: "import '../../helper';"},
      {path: '../../helper.ts', source: 'shared'},
      {path: 'local/helper.ts', source: 'local'},
      {path: 'package.json', source: '{"scripts":{"start":"vite","build":"vite build"}}'}
    ]
  });
  expect(openFile).toBe('examples/tutorial/app.ts');
  const {scripts} = JSON.parse(files['package.json']);
  expect(scripts.start).toBe('cd examples/tutorial/ && vite');
  expect(scripts.build).toBe('cd examples/tutorial/ && vite build');
  expect(files['helper.ts']).toBe('shared');
  expect(files['examples/tutorial/local/helper.ts']).toBe('local');
});

test('a missing source file cannot silently produce a partial export', async () => {
  const mock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, {status: 404}));
  try {
    await expect(
      loadExampleProject('/example-assets/', 'example', new AbortController().signal, ['shader.ts'])
    ).rejects.toThrow('shader.ts');
  } finally {
    mock.mockRestore();
  }
});

test('resolves the React HTML entry relative to its Vite project root', () => {
  const {files} = getExampleProject(path.resolve('examples'), 'integrations/hello-react');
  expect(files).toContain('main.tsx');
  expect(files.filter((file: string) => file === 'app.tsx')).toHaveLength(1);
});

test('exports the inline module dependencies and styles of the environment example', () => {
  const {files} = getExampleProject(path.resolve('examples'), 'api/prefiltered-environment');
  expect(files).toContain('../../example-support.ts');
  expect(files).toContain('../../example-infobox.css');
  expect(files).toContain('../../pbr-projection.ts');
});
