# GPU graph comparisons on Apple M2

Three runs on 2026-12-12 using headless Chromium 151 and an Apple M2 with ten GPU cores. The stack starts at master 5858703cbb and includes the indirect visibility work through 8c485505c9. Debug mode was off. Power mode was uncontrolled. See [individual run summaries](./gpu-graph-m2.json) for browser and adapter strings, enabled WebGPU features, setup and first-frame cost, host submission, completion wait, variance and available command counters.

## What to prioritize

- **State updates.** One million float32 positions take 0.70 ms at p95 in the graph, 0.60 ms with handwritten WebGPU and 0.50 ms with Three.js TSL. The graph uses 4,000,000 bytes of temporary storage and copies that much each frame. Both references update in place. Test whether a compiler can safely remove the copy for this specific access pattern before attributing the gap to JavaScript.
- **Rendering.** The graph takes 0.70 ms at p95 for three HDR passes versus 0.50 ms with handwritten WebGPU and 0.60 ms with Three.js. All three halve a constant 512 × 512 RGBA16F input per pass. Probe pass setup and submission next. This small image does not predict full-screen performance.
- **Streaming.** Replacing one of eight batch revisions lowers copy traffic from 4,194,304 to 2,359,296 bytes and command compilations from nine to two. The ordered merge still republishes every batch. WebGPU p95 falls from 0.90 to 0.70 ms. WebGL falls from 0.40 to 0.20 ms.

The proposed target of p95 within 10% of the handwritten baseline is unmet on this machine for both the particle and HDR cases. Latencies near the browser timer resolution warrant longer runs before interpreting ratios.

## Results

Milliseconds, median of the three per-run statistics. Frame latency ends after queue completion on WebGPU and gl.finish on WebGL. It excludes presentation. The last column measures a separate ten-frame batch on the WebGPU clock between two marker passes, divided by ten. This includes queue gaps and marker overhead. No GPU time is inferred for WebGL.

| Workload | API | Implementation | p50 | p95 | p99 | Queue span/frame |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| particle-update | webgpu | GPUGraph | 0.50 | 0.70 | 2.20 | 0.296 |
| particle-update | webgpu | WebGPU in-place | 0.40 | 0.60 | 1.60 | 0.096 |
| particle-update | webgpu | Three TSL r187 | 0.40 | 0.50 | 0.80 | 0.141 |
| streaming | webgpu | invalidate all | 0.70 | 0.90 | 1.00 | 0.230 |
| streaming | webgpu | one dirty batch | 0.40 | 0.70 | 0.90 | 0.114 |
| streaming | webgl | invalidate all | 0.30 | 0.40 | 0.60 | — |
| streaming | webgl | one dirty batch | 0.10 | 0.20 | 0.40 | — |
| HDR | webgpu | GPUGraph | 0.50 | 0.70 | 0.90 | 0.129 |
| HDR | webgpu | WebGPU | 0.40 | 0.50 | 0.70 | 0.081 |
| HDR | webgpu | Three TSL r187 | 0.50 | 0.60 | 0.80 | 0.180 |
| scatterplot | webgpu | cached invocation | 0.40 | 0.50 | 0.80 | 0.102 |
| scatterplot | webgpu | persistent | 0.40 | 0.50 | 0.70 | 0.108 |
| scatterplot | webgl | cached invocation | 0.10 | 0.20 | 0.20 | — |
| scatterplot | webgl | persistent | 0.10 | 0.20 | 0.20 | — |
| scatterplot | webgl | WebGL transform feedback | 0.00 | 0.10 | 0.10 | — |
| spatial-selection | webgpu | resident IDs | 0.40 | 0.50 | 0.90 | 0.080 |
| spatial-selection | webgpu | generate IDs | 0.40 | 0.50 | 0.80 | 0.085 |
| indirect-scene | webgpu | resident IDs | 0.50 | 0.70 | 0.90 | 0.170 |
| indirect-scene | webgpu | generate IDs | 0.50 | 0.60 | 0.90 | 0.178 |

## Reproduce

```sh
yarn test-browser-benchmarks --silent=false gpu-competitive-benchmark.spec.ts
```

Run three times. Each GRAPH_RESULT line includes the raw observations for that run. Each implementation gets five warmup frames including its first frame. The test shuffles the order using seed 4312 for 100 rounds. It checks results after the first and last frames. The separate counter and timestamp probes run afterward. Setup excludes device creation and module import. Shader caches and machine load can influence cold times.

The table preserves the original runs. The current suite also verifies that Three.js shares the timed WebGPU device, compares every RGBA channel of both the scatterplot and the indirect scene against expected values, and omits queue spans with a zero start timestamp. The renderer check runs during setup and the image and timestamp checks run outside the latency samples. The original eight tests produced 19 GRAPH_RESULT lines per trial. The [expanded suite](./gpu-graph-compute-cycle.md) runs 11 tests with 29 results per complete trial. WebGPU tests can skip when no adapter is available.

The original scatterplot benchmark compares 4,096 computed point colors with the same transform-feedback and point stages in WebGL. It checked a reference pixel. The particle test checks every coordinate and the HDR test checks every channel. The streaming test changes one word and checks all eight output buffers. Spatial selection checks every accepted ID from a 256 × 256 grid against a CPU reference. The original scene test also checked the pixel count after an indirect draw. Resident and generated IDs compare two luma.gl strategies. These tests do not exercise an entire application or establish performance on discrete GPUs or phones. Three.js r187 covers compute and HDR. Babylon.js and native engines have no measured results here.

The minified ESM barrel for core and graph measured 651,610 bytes, or 173,926 bytes with gzip on this checkout. This includes all exports and is a size reference for the stack. Application tree shaking will vary.

```sh
node_modules/.bin/esbuild modules/graph/bundle.ts --bundle --format=esm --minify --outfile=/tmp/graph11bundle.js --alias:@luma.gl/core=./modules/core/src --alias:@luma.gl/graph=./modules/graph/src --alias:@luma.gl/shaders=./modules/shaders/src --alias:@luma.gl/engine=./modules/engine/src
gzip -cn /tmp/graph11bundle.js | wc -c
```
