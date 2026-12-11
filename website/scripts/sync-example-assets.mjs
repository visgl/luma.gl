import {cpSync, writeFileSync, mkdirSync, readdirSync, rmSync, statSync} from 'node:fs';
import {getExampleProject} from './example-project.mjs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const scriptDirectory = path.dirname(scriptPath);
const websiteDirectory = path.resolve(scriptDirectory, '..');
const examplesDirectory = path.resolve(websiteDirectory, '..', 'examples');
const outputDirectory = path.resolve(
  websiteDirectory,
  '.generated',
  'example-assets',
  'example-assets'
);

const ASSET_EXTENSIONS = new Set([
  '.avif',
  '.bin',
  '.bmp',
  '.dds',
  '.gif',
  '.glb',
  '.gltf',
  '.hdr',
  '.jpeg',
  '.jpg',
  '.json',
  '.ktx',
  '.ktx2',
  '.mtl',
  '.obj',
  '.pvr',
  '.png',
  '.svg',
  '.webp'
]);

const SKIPPED_DIRECTORY_NAMES = new Set(['dist', 'node_modules']);
const SKIPPED_EXAMPLE_DIRECTORIES = new Set([
  // ANARI is built separately as a standalone Vite app.
  path.join('showcase', 'scene')
]);
const EXAMPLE_SOURCE_FILE_NAMES = new Set(['app.ts', 'app.tsx', 'index.html', 'package.json']);
const ADDITIONAL_EXAMPLE_SOURCE_PATHS = new Set([
  path.join('experimental', 'shadow-map', 'shadow-scene.ts'),
  path.join('experimental', 'shadow-map', 'shadow-glsl.ts'),
  path.join('experimental', 'shadow-map', 'contact-refinement.ts')
]);

function syncExampleAssets() {
  mkdirSync(outputDirectory, {recursive: true});

  let copiedAssetCount = 0;
  let unchangedAssetCount = 0;
  let removedAssetCount = 0;
  const assetPaths = new Set();

  const projectFiles = new Set();
  for (const group of readdirSync(examplesDirectory, {withFileTypes: true})) {
    if (!group.isDirectory() || SKIPPED_DIRECTORY_NAMES.has(group.name)) continue;
    for (const entry of readdirSync(path.join(examplesDirectory, group.name), {withFileTypes: true})) {
      const directory = path.join(group.name, entry.name);
      if (!entry.isDirectory() || SKIPPED_EXAMPLE_DIRECTORIES.has(directory)) continue;
      if (!['app.ts', 'app.tsx', 'index.html'].some(name => statSync(path.join(examplesDirectory, directory, name), {throwIfNoEntry: false})?.isFile())) continue;
      const project = getExampleProject(examplesDirectory, directory);
      for (const filename of project.files) projectFiles.add(path.join(directory, filename));
      const manifest = path.join(directory, 'source-manifest.json');
      assetPaths.add(manifest);
      mkdirSync(path.join(outputDirectory, directory), {recursive: true});
      writeFileSync(path.join(outputDirectory, manifest), JSON.stringify(project));
    }
  }

  const walkDirectory = currentDirectory => {
    for (const entry of readdirSync(currentDirectory, {withFileTypes: true})) {
      if (SKIPPED_DIRECTORY_NAMES.has(entry.name)) {
        continue;
      }

      const entryPath = path.join(currentDirectory, entry.name);

      if (entry.isDirectory()) {
        if (!SKIPPED_EXAMPLE_DIRECTORIES.has(path.relative(examplesDirectory, entryPath))) {
          walkDirectory(entryPath);
        }
        continue;
      }

      const extension = path.extname(entry.name).toLowerCase();
      const sourcePath = path.relative(examplesDirectory, entryPath);
      if (
        !ASSET_EXTENSIONS.has(extension) &&
        !EXAMPLE_SOURCE_FILE_NAMES.has(entry.name) &&
        !projectFiles.has(sourcePath) &&
        !ADDITIONAL_EXAMPLE_SOURCE_PATHS.has(sourcePath)
      ) {
        continue;
      }

      const relativePath = getWebsiteAssetPath(sourcePath);
      const destinationPath = path.join(outputDirectory, relativePath);
      assetPaths.add(relativePath);

      const sourceStats = statSync(entryPath);
      const destinationStats = statSync(destinationPath, {throwIfNoEntry: false});
      if (
        destinationStats?.isFile() &&
        sourceStats.size === destinationStats.size &&
        sourceStats.mtimeMs <= destinationStats.mtimeMs
      ) {
        unchangedAssetCount++;
        continue;
      }

      mkdirSync(path.dirname(destinationPath), {recursive: true});
      cpSync(entryPath, destinationPath);
      copiedAssetCount++;
    }
  };

  walkDirectory(examplesDirectory);

  const removeStaleAssets = currentDirectory => {
    for (const entry of readdirSync(currentDirectory, {withFileTypes: true})) {
      const entryPath = path.join(currentDirectory, entry.name);
      if (entry.isDirectory()) {
        removeStaleAssets(entryPath);
        if (readdirSync(entryPath).length === 0) {
          rmSync(entryPath, {recursive: true});
        }
      } else if (!assetPaths.has(path.relative(outputDirectory, entryPath))) {
        rmSync(entryPath);
        removedAssetCount++;
      }
    }
  };

  removeStaleAssets(outputDirectory);
  console.log(
    `Synced example assets: ${copiedAssetCount} copied, ${unchangedAssetCount} unchanged, ${removedAssetCount} removed.`
  );
}

function getWebsiteAssetPath(relativePath) {
  const pathSegments = relativePath.split(path.sep);
  return pathSegments[2] === 'public'
    ? path.join(...pathSegments.slice(0, 2), ...pathSegments.slice(3))
    : relativePath;
}

syncExampleAssets();

// The MapLibre module worker imports this sibling at runtime. The website
// bundler emits the worker itself as a URL asset.
const require = createRequire(import.meta.url);
const maplibreAssetDirectory = path.resolve(outputDirectory, '..', 'assets', 'maplibre');
mkdirSync(maplibreAssetDirectory, {recursive: true});
cpSync(
  require.resolve('maplibre-gl/dist/maplibre-gl-shared.mjs'),
  path.join(maplibreAssetDirectory, 'maplibre-gl-shared.mjs')
);
