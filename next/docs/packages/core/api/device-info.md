# DeviceInfo

Use `device.info` to identify the GPU, driver, and shader language reported for a `Device`.

## Usage[​](#usage "Direct link to Usage")

```
const {gpu, renderer, shadingLanguage} = device.info;

console.log({gpu, renderer, shadingLanguage});
```

## Fields and Values[​](#fields-and-values "Direct link to Fields and Values")

| Field                    | WebGPU<br />core-max | WebGPU<br />core | WebGPU<br />compat | WebGPU<br />compat-max | WebGL2 | Description                  |
| ------------------------ | -------------------- | ---------------- | ------------------ | ---------------------- | ------ | ---------------------------- |
| `type`                   | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Device backend               |
| `featureLevel`           | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | WebGPU feature level         |
| `vendor`                 | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | GPU vendor                   |
| `renderer`               | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Renderer name                |
| `version`                | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Driver version               |
| `gpu`                    | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | GPU family                   |
| `gpuType`                | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Discrete, integrated, or CPU |
| `gpuBackend`             | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Graphics API                 |
| `gpuArchitecture`        | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | GPU architecture             |
| `subgroupMinSize`        | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Minimum subgroup size        |
| `subgroupMaxSize`        | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Maximum subgroup size        |
| `shadingLanguage`        | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Shader language              |
| `shadingLanguageVersion` | `N/A`                | `N/A`            | `N/A`              | `N/A`                  | `N/A`  | Shader language version      |

## Remarks[​](#remarks "Direct link to Remarks")

* The table reads device information from your current browser. The reported fields can vary by browser, GPU, and backend.
* `N/A` indicates that the browser did not report a value or the device profile is unavailable.
* Shader language versions use integers. For example, GLSL 3.00 is `300` and WGSL 1.00 is `100`.
* In Chrome, `chrome://flags/#enable-webgpu-developer-features` can expose additional WebGPU adapter details. [Chrome adapter information](https://developer.chrome.com/blog/new-in-webgpu-120#adapter_information_updates)
