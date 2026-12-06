# @luma.gl/core/test-utils

`@luma.gl/core/test-utils` provides reusable test devices and helpers for checking resource cleanup. luma.gl runs tests with Vitest and uses Playwright for browser projects.

* Node tests cover CPU-side application logic and resource lifetime checks with `NullDevice`.

* Browser tests cover drawing, compute, readback, and features that depend on a WebGPU or WebGL2 device.

* **Locally**, run Node tests for fast feedback. Use an interactive browser to inspect GPU errors or rendering differences, and run headless browser tests to reproduce CI.

* **In CI**, run headless browser tests with Playwright. Verify that the backends you expect are available and that their tests ran. Cover both WebGPU and WebGL2 if your app supports both.

## Usage[​](#usage "Direct link to Usage")

### Test runner[​](#test-runner "Direct link to Test runner")

The repository scripts use `@vis.gl/dev-tools` to select a project in `vitest.config.ts`. Vitest discovers the specs and runs the assertions. The browser projects launch Chromium with Playwright.

Run these commands from the luma.gl repository root:

```
yarn test           # Node and headless browser tests

yarn test-node      # Node tests

yarn test-headless  # Browser tests through headless Playwright

yarn test-browser   # Interactive browser tests
```

Pass Vitest options after the script name to narrow a run. For example, this selects one Node test:

```
yarn test-node --testNamePattern "normalizes legacy copy depth"
```

### Write a GPU test[​](#write-a-gpu-test "Direct link to Write a GPU test")

Use the test-device helpers inside a Vitest test. A GPU test can skip when its backend is unavailable.

```
import {expect, it} from 'vitest';

import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';



it('creates a texture on WebGPU', async ({skip}) => {

  const device = await getWebGPUTestDevice();

  if (!device) return skip();



  const texture = device.createTexture({width: 4, height: 4});

  try {

    expect(texture.width).toBe(4);

  } finally {

    texture.destroy();

  }

});
```

See [Testing](https://luma.gl/next/docs/developer-guide/contributing.md#testing) for the runner configuration and [browser automation](https://luma.gl/next/docs/developer/dev-tools/playwright.md) for Playwright utilities.

### Reuse test devices[​](#reuse-test-devices "Direct link to Reuse test devices")

The helpers cache devices for reuse across tests. WebGPU devices are cached by feature level. Destroy the resources created by each test. Use `new NullDevice({})` when the test needs to own and destroy its device.

```
import {getNullTestDevice, getTestDevices, getWebGPUTestDevice} from '@luma.gl/core/test-utils';



const core = await getWebGPUTestDevice('core');

const available = await getTestDevices(['webgl', 'webgpu-compatibility']);

const nullDevice = await getNullTestDevice(); // Safe to use in Node tests.
```

`getWebGPUTestDevice()` defaults to `core-max` and returns `null` when the requested profile is unavailable. `getTestDevices()` omits devices that return `null`.

## Reference[​](#reference "Direct link to Reference")

* `getTestDevices`, `getTestDevice`, `getWebGLTestDevice`, `getPresentationWebGLTestDevice`, `getWebGPUTestDevice`, `getWebGPUTestDevices`, and `getNullTestDevice` provide cached test devices.
* `NullDevice`, `NullAdapter`, and `nullAdapter` provide the null backend.
* `checkType`, `deepCopy`, `getResourceCounts`, and `getLeakedResources` support test assertions.
