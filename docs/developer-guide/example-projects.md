# Publishing example source

The website asset sync script traces local TypeScript imports from each example's `app.ts` or `app.tsx`. It generates `source-manifest.json` beside the published source. Name paired shader files `wgsl.ts` and `glsl.ts` to show the active backend in the source viewer. Both files go to the editor.

## Local images[​](#local-images "Direct link to Local images")

Put images in the example's `public/` directory. For example, load `public/vis-logo.png` with `loadImageBitmap('vis-logo.png')`. Omit both the leading slash and `public/` so the same code works under a website subpath.

Vite serves the contents of `public/` at the example root and copies them into `dist/` on build. The website publishes the same files under `example-assets/<category>/<example>/`. Its `LumaExample` host calls `setPathPrefix()` before creating the example. Leave that shared prefix alone in the app. Standalone pages and standalone iframes use the default empty prefix.

Check the production build as well as the development server. Vite can serve files next to `app.ts` during development even when the build omits them.

## StackBlitz[​](#stackblitz "Direct link to StackBlitz")

For binary assets loaded by URL, add an `exampleAssets` array to the example's package.json. Paths are relative to the package, for example `["public/vis-logo.png"]`. Vite serves this file as `vis-logo.png`. The editor restores the bytes before startup. Keep these assets small because they are embedded in the source manifest. Large datasets should use a public URL.

Before enabling StackBlitz, test the project outside the workspace with published dependencies. Check for undeclared dependencies, parent imports, assets, and runtime fetches. The source manifest does not discover dynamically constructed URLs or install dependencies on behalf of the example.

## Tutorial thumbnails[​](#tutorial-thumbnails "Direct link to Tutorial thumbnails")

Build each exported project under a common directory using its source folder name. Run `node scripts/playwright/capture-tutorials.mjs <directory> <output> webgpu` and repeat with a separate output folder and `webgl`. The script expects local Chrome. It fixes the clock at the starting pose and captures an 800 by 600 canvas. The six lessons use deterministic geometry and cameras without random input. Compare both backends before replacing files in `website/static/images/examples/tutorials`.
