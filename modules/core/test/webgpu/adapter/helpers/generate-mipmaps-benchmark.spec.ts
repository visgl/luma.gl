// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test} from 'vitest';
import {Buffer, Texture, type TextureFormat} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';

const CALLS_PER_TRIAL = 20;
const TRIALS = 7;
const WARM_UP_CALLS = 3;

const RENDER_USAGE = Texture.SAMPLE | Texture.RENDER | Texture.COPY_DST;
const COMPUTE_USAGE = RENDER_USAGE | Texture.STORAGE;

/**
 * GPU and CPU time for one `generateMipmapsWebGPU()` call. A trial puts timestamps before the
 * first call and after the last call, so the GPU span also includes idle time between submits.
 * Textures with storage usage use the compute path. Other textures use the render path.
 */
test('measure WebGPU mipmap generation', async context => {
  const canvas = document.createElement('canvas');
  const device = await webgpuAdapter.create({
    createCanvasContext: {canvas},
    featureLevel: 'core-max',
    optionalFeatures: ['timestamp-query']
  });
  const timestamps = device.features.has('timestamp-query')
    ? device.createQuerySet({type: 'timestamp', count: 2})
    : null;
  try {
    if (!timestamps) return context.skip('WebGPU timestamp queries unavailable');

    // Each marker pass reads the last mip level of the texture. The GPU cannot start the end
    // marker before the mip levels are written, and empty passes write no timestamps on some
    // backends.
    const markerOutput = device.createBuffer({byteLength: 16, usage: Buffer.STORAGE});
    const markerPipeline = device.createComputePipeline({
      shader: device.createShader({
        source: `
@group(0) @binding(0) var sourceTexture: texture_2d<f32>;
@group(0) @binding(1) var<storage, read_write> markerOutput: vec4f;
@compute @workgroup_size(1) fn main() {
  markerOutput = textureLoad(sourceTexture, vec2i(0), i32(textureNumLevels(sourceTexture)) - 1);
}`,
        language: 'wgsl',
        stage: 'compute'
      }),
      shaderLayout: {
        bindings: [
          {type: 'texture', name: 'sourceTexture', group: 0, location: 0, sampleType: 'float'},
          {type: 'storage', name: 'markerOutput', group: 0, location: 1}
        ]
      }
    });
    const writeTimestamp = (
      texture: Texture,
      timestampIndex: 'beginTimestampIndex' | 'endTimestampIndex'
    ) => {
      const computePass = device.beginComputePass({
        timestampQuerySet: timestamps,
        [timestampIndex]: timestampIndex === 'beginTimestampIndex' ? 0 : 1
      });
      computePass.setPipeline(markerPipeline);
      computePass.setBindings({sourceTexture: texture.view, markerOutput});
      computePass.dispatch(1);
      computePass.end();
    };

    const cases: Array<{format: TextureFormat; size: number}> = [
      {format: 'rgba8unorm', size: 1024},
      {format: 'rgba8unorm', size: 2048},
      {format: 'rgba8unorm', size: 4096},
      {format: 'rgba16float', size: 2048}
    ];
    const results = [];
    for (const {format, size} of cases) {
      const paths = [
        {name: 'render', usage: RENDER_USAGE, gpuMs: [] as number[], cpuMs: [] as number[]},
        {name: 'compute', usage: COMPUTE_USAGE, gpuMs: [] as number[], cpuMs: [] as number[]}
      ].map(path => ({
        ...path,
        texture: device.createTexture({
          format,
          width: size,
          height: size,
          mipLevels: device.getMipLevelCount(size, size),
          usage: path.usage
        })
      }));
      // Random texels: GPUs with lossless texture compression read cleared textures much faster.
      const data = createRandomBytes(size * size * (format === 'rgba8unorm' ? 4 : 8));
      for (const path of paths) {
        path.texture.writeData(format === 'rgba8unorm' ? data : new Uint16Array(data.buffer), {
          width: size,
          height: size
        });
      }
      try {
        for (const path of paths) {
          for (let call = 0; call < WARM_UP_CALLS; ++call) {
            device.generateMipmapsWebGPU(path.texture);
          }
        }
        for (let trial = 0; trial < TRIALS; ++trial) {
          // Rotate the order to spread warm-up and GPU clock changes across the paths.
          for (let offset = 0; offset < paths.length; ++offset) {
            const path = paths[(trial + offset) % paths.length];
            writeTimestamp(path.texture, 'beginTimestampIndex');
            const startTime = performance.now();
            for (let call = 0; call < CALLS_PER_TRIAL; ++call) {
              device.generateMipmapsWebGPU(path.texture);
            }
            path.cpuMs.push((performance.now() - startTime) / CALLS_PER_TRIAL);
            writeTimestamp(path.texture, 'endTimestampIndex');
            device.submit();
            const [begin, end] = await timestamps.readResults({firstQuery: 0, queryCount: 2});
            expect(
              Number(end - begin),
              `${path.name} ${format} ${size}: ${begin} ${end}`
            ).toBeGreaterThan(0);
            path.gpuMs.push(Number(end - begin) / 1e6 / CALLS_PER_TRIAL);
          }
        }
        results.push({
          format,
          size,
          ...Object.fromEntries(
            paths.map(path => [
              path.name,
              {gpuMedianMs: getMedian(path.gpuMs), cpuMedianMs: getMedian(path.cpuMs)}
            ])
          )
        });
      } finally {
        paths.forEach(path => path.texture.destroy());
      }
    }
    console.log(
      JSON.stringify({
        adapter: device.info,
        callsPerTrial: CALLS_PER_TRIAL,
        trials: TRIALS,
        results
      })
    );
  } finally {
    timestamps?.destroy();
    device.destroy();
  }
}, 120_000);

function getMedian(values: number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)];
}

/** Random bytes. Byte pairs with the high bits masked are finite half floats in [0, 1). */
function createRandomBytes(byteLength: number): Uint8Array {
  const bytes = new Uint8Array(byteLength);
  let seed = 1;
  for (let index = 0; index < byteLength; ++index) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    bytes[index] = seed >>> 24;
  }
  for (let index = 1; index < byteLength; index += 2) {
    bytes[index] &= 0x3b;
  }
  return bytes;
}
