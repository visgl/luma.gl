// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** A published text file with a path relative to the example root. */
export type ExampleSourceFile = {path: string; source: string};
/** Ordered example sources and binary assets for the editor. */
export type ExampleProject = {
  /** The entry point precedes shaders and support files. */
  files: ExampleSourceFile[];
  /** Base64 data keyed by project-relative filename. */
  assets: Record<string, string>;
};

/** Fetch the manifest or a curated file list, rejecting incomplete projects. */
export async function loadExampleProject(
  baseUrl: string,
  directory: string,
  signal: AbortSignal,
  paths?: readonly string[]
): Promise<ExampleProject> {
  const root = `${baseUrl}${directory}/`;
  let assets: Record<string, string> = {};
  if (!paths) {
    const response = await fetch(`${root}source-manifest.json`, {signal});
    if (!response.ok) throw new Error(`Missing source manifest for ${directory}`);
    const manifest: {files: string[]; assets: Record<string, string>} = await response.json();
    paths = manifest.files;
    assets = manifest.assets;
  }
  const files = await Promise.all(
    paths.map(async path => {
      const response = await fetch(root + path, {signal});
      if (!response.ok) throw new Error(`Unable to load ${path}`);
      return {path, source: await response.text()};
    })
  );
  return {files, assets};
}

/** Show the current backend when a lesson supplies both shader variants. */
export function getVisibleSourceFiles(files: ExampleSourceFile[], webgl: boolean) {
  const otherShader = webgl ? 'wgsl.ts' : 'glsl.ts';
  return files.some(file => file.path === (webgl ? 'glsl.ts' : 'wgsl.ts'))
    ? files.filter(file => file.path !== otherShader)
    : files;
}

/** Keep relative imports intact even when the example shares files with a sibling. */
export function makeEditorProject({files, assets}: ExampleProject) {
  const nested = files.some(file => file.path.startsWith('../'));
  const root = nested ? 'examples/tutorial/' : '';
  const project: Record<string, string> = {};
  for (const file of files) {
    const path = new URL(root + file.path, 'https://example.org/').pathname.slice(1);
    project[file.path === 'package.json' ? 'package.json' : path] = file.source;
  }
  const metadata = JSON.parse(project['package.json']);
  if (nested) metadata.scripts.start = `vite ${root}`;
  // The editor accepts only UTF-8 text. Restore declared binary files before starting Vite.
  if (Object.keys(assets).length) {
    project['restore-assets.mjs'] = `import {mkdirSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
for (const [path, data] of Object.entries(${JSON.stringify(assets)})) {
  const filename = '${root}' + path;
  mkdirSync(dirname(filename), {recursive: true});
  writeFileSync(filename, Buffer.from(data, 'base64'));
}
`;
    for (const script of ['start', 'build']) {
      if (metadata.scripts[script])
        metadata.scripts[script] = 'node restore-assets.mjs && ' + metadata.scripts[script];
    }
  }
  project['package.json'] = JSON.stringify(metadata, null, 2);
  return {files: project, openFile: root + files[0].path};
}
