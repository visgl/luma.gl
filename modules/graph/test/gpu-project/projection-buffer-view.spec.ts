// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Buffer, type Device} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Kernel} from '@luma.gl/graph/api';
import {
  compileProjectionProgram,
  evaluateProjectionProgram,
  type ProjectionProgram,
  type ProjectionShader
} from '@luma.gl/graph/gpu-project';

/** Project a grid of geographic positions into Web Mercator meters. */
const PROGRAM: ProjectionProgram = {
  precision: 'local-f32',
  arithmetic: 'float32',
  operations: [
    {type: 'unit', factor: Math.PI / 180},
    {type: 'web-mercator', arithmetic: 'float32', radius: 6378137}
  ]
};

/** Keep a nonzero word offset to exercise byte addressing in the view path. */
const PARAMETER_OFFSET = 1;
/** One point per invocation, including an invalid latitude. */
const POINT_COUNT = 512 * 512;

/** Use the production projection shader and change only how it loads the packed scalar parameters. */
function createProjectionKernel(
  device: Device,
  shader: ProjectionShader,
  useViews: boolean
): Kernel {
  let source = shader.source.replace('@binding(auto)', '@binding(0)');
  if (useViews) {
    const words = `${shader.bindingName}: array<u32>`;
    const load = `bitcast<f32>(${shader.bindingName}[${PARAMETER_OFFSET}u + offset])`;
    // Fail visibly if the compiler changes the parameter layout under this experiment.
    expect(source).toContain(words);
    expect(source).toContain(load);
    source =
      'requires buffer_view;\n' +
      source
        .replace(words, `${shader.bindingName}: buffer`)
        .replace(
          load,
          `*bufferView<f32>(&${shader.bindingName}, 4u * (${PARAMETER_OFFSET}u + offset))`
        );
  }
  return new Kernel(device, {
    source:
      source +
      `
@group(0) @binding(1) var<storage, read> positions: array<vec2f>;
@group(0) @binding(2) var<storage, read_write> projected: array<vec4f>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) invocation: vec3u) {
  let result = ${shader.entryPoint}(positions[invocation.x], 1u);
  projected[invocation.x] = vec4f(result.position, f32(result.valid), 0.0);
}`,
    shaderLayout: {
      bindings: [
        {name: shader.bindingName, type: 'read-only-storage', group: 0, location: 0},
        {name: 'positions', type: 'read-only-storage', group: 0, location: 1},
        {name: 'projected', type: 'storage', group: 0, location: 2}
      ]
    }
  });
}

/** Generate a repeatable longitude/latitude grid and a few independent control points. */
function createPositions(): Float32Array {
  const positions = new Float32Array(POINT_COUNT * 2);
  for (let index = 0; index < POINT_COUNT; index++) {
    positions[index * 2] = ((index % 512) / 511 - 0.5) * 358;
    positions[index * 2 + 1] = (Math.floor(index / 512) / 511 - 0.5) * 160;
  }
  positions.set([0, 0, -122.4194, 37.7749, 151.2093, -33.8688, 0, 89]);
  return positions;
}

/** Compare the validity and meter coordinates with the CPU program, allowing float32 rounding. */
function checkControls(input: Float32Array, output: Float32Array): void {
  for (const index of [0, 1, 2, 3, POINT_COUNT - 1]) {
    const expected = evaluateProjectionProgram(PROGRAM, [input[index * 2], input[index * 2 + 1]]);
    expect(output[index * 4 + 2]).toBe(Number(expected.valid));
    // Only northing depends on native tan/asinh. Allow one equatorial zoom 10 pixel in ground distance
    // with 256-pixel tiles for those approximations. GPU-to-GPU parity stays byte-exact.
    const latitude = (input[index * 2 + 1] * Math.PI) / 180;
    const metersPerPixel = (2 * Math.PI * 6378137) / (256 * 2 ** 10);
    expect(Math.abs(output[index * 4] - expected.position[0]), `x at ${index}`).toBeLessThan(16);
    expect(Math.abs(output[index * 4 + 1] - expected.position[1]), `y at ${index}`).toBeLessThan(
      expected.position[1] === 0 ? 16 : metersPerPixel / Math.cos(latitude)
    );
  }
}

it('projects geographic coordinates from packed Web Mercator parameters', async ({
  skip,
  annotate
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) skip('WebGPU unavailable');
  const projection = compileProjectionProgram(PROGRAM);
  const shader = projection.getShader({parameterOffset: PARAMETER_OFFSET});
  const packed = projection.packParameters();
  const words = new Uint32Array(PARAMETER_OFFSET + packed.length);
  words[0] = packed.length;
  words.set(packed, PARAMETER_OFFSET);
  const input = createPositions();
  using parameters = device.createBuffer({data: words, usage: Buffer.STORAGE});
  using positions = device.createBuffer({data: input, usage: Buffer.STORAGE});
  using baseline = device.createBuffer({
    byteLength: POINT_COUNT * 16,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  using candidate = device.createBuffer({
    byteLength: baseline.byteLength,
    usage: Buffer.STORAGE | Buffer.COPY_SRC
  });
  using portable = createProjectionKernel(device, shader, false);
  using typed = device.wgslLanguageFeatures.has('buffer_view')
    ? createProjectionKernel(device, shader, true)
    : undefined;
  const paths = [{name: 'word', kernel: portable, projected: baseline, times: [] as number[]}];
  if (typed) paths.push({name: 'view', kernel: typed, projected: candidate, times: []});
  const profile = typed && device.features.has('timestamp-query');
  for (let iteration = 0; iteration < (profile ? 12 : 1); iteration++) {
    for (const path of iteration % 2 ? [...paths].reverse() : paths) {
      using query = profile ? device.createQuerySet({type: 'timestamp', count: 2}) : undefined;
      const pass = device.beginComputePass(
        query ? {timestampQuerySet: query, beginTimestampIndex: 0, endTimestampIndex: 1} : {}
      );
      path.kernel.dispatch(pass, {
        bindings: {[shader.bindingName]: parameters, positions, projected: path.projected},
        x: POINT_COUNT / 64
      });
      pass.end();
      device.submit();
      if (query) {
        const elapsed = await query.readTimestampDuration(0, 1);
        if (iteration >= 3) path.times.push(elapsed);
      }
    }
  }
  const reference = await baseline.readAsync();
  checkControls(input, new Float32Array(reference.buffer, reference.byteOffset, POINT_COUNT * 4));
  if (typed) {
    const actual = await candidate.readAsync();
    expect(actual.findIndex((value, index) => value !== reference[index])).toBe(-1);
  }
  if (profile) {
    for (const path of paths) {
      path.times.sort((first, second) => first - second);
      const result = `${path.name}: ${path.times[4]} ms for ${POINT_COUNT} points`;
      console.log(result);
      await annotate(result, 'benchmark');
    }
  }
}, 60000);
