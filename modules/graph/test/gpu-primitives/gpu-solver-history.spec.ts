// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {GPUJacobiPCG} from '@luma.gl/graph/gpu-primitives';
import {gpuTimeSeriesEnvelope} from '@luma.gl/graph/gpu-timeseries';
import {BatchConformanceFixture} from '../api/graph/batch-conformance-utils';
import {captureGraphWork} from '../api/graph/graph-performance';

/** Analytic first Jacobi step for [[4,1],[1,3]] with right hand side [6,7]. */
function firstStepNorm() {
  const first = 6 / 4;
  const second = 7 / 3;
  const alpha =
    (first * 6 + second * 7) / (4 * first * first + 2 * first * second + 3 * second * second);
  return (6 - alpha * (4 * first + second)) ** 2 + (7 - alpha * (first + 3 * second)) ** 2;
}

for (const iterations of [1, 5]) {
  test('sparse PCG history feeds a resident envelope with budget ' + iterations, async ({skip}) => {
    const device = await getWebGPUTestDevice();
    if (!device) return skip();
    const fixture = new BatchConformanceFixture(device);
    const {graph} = fixture;
    try {
      const length = iterations + 1;
      const history = fixture.column('history', 'float32', Array(length).fill(-1), [length]);
      if (!('data' in history)) throw new Error('Expected one vector chunk');
      const solution = fixture.column('solution', 'float32', [0, 0], [1, 1]);
      const system = {
        rowOffsets: fixture.column('offsets', 'uint32', [0, 2, 4], [1, 2]),
        columnIndices: fixture.column('indices', 'uint32', [0, 1, 0, 1], [2, 2]),
        values: fixture.column('values', 'float32', [4, 1, 1, 3], [1, 3]),
        rhs: fixture.column('rhs', 'float32', [6, 7], [2]),
        solution,
        columns: 2,
        iterations,
        toleranceSquared: 1e-10
      };
      expect(() =>
        new GPUJacobiPCG({
          ...system,
          residualHistory: fixture.output('short', 'float32', iterations)
        }).getCommandNodes(graph)
      ).toThrow(/samples/);
      expect(() =>
        new GPUJacobiPCG({
          ...system,
          iterations: 1,
          residualHistory: 'data' in system.rhs ? system.rhs.data[0] : system.rhs
        }).getCommandNodes(graph)
      ).toThrow(/separate buffers/);
      const solver = new GPUJacobiPCG({...system, residualHistory: history.data[0]});
      graph.add(solver);
      const breakdown = fixture.capture('failed', solver.getResult().breakdown.view);
      const bounds = fixture.output('bounds', 'uint32', 2);
      fixture.storage.get(bounds.buffer)!.write(Uint32Array.of(0, length), bounds.byteOffset);
      const range = graph.createDataView(bounds.buffer, {
        format: 'uint32x2',
        byteOffset: bounds.byteOffset,
        length: 1
      });
      const output = fixture.output('summary', 'float32x4', 1);
      graph.add(gpuTimeSeriesEnvelope, {
        id: 'residual-envelope',
        values: history,
        range,
        output,
        bins: 1
      });
      const compiled = graph.compile();
      try {
        for (let run = 0; run < 2; run++) {
          const {counts} = await captureGraphWork(device, () => {
            const encoder = device.createCommandEncoder();
            try {
              compiled.encode(encoder, {parameters: undefined});
              device.submit(encoder.finish());
            } finally {
              encoder.destroy();
            }
          });
          // One scalar per history sample plus the explicit breakdown capture.
          expect(counts).toMatchObject({
            copyCommands: length + 1,
            deviceCopyBytes: (length + 1) * Float32Array.BYTES_PER_ELEMENT,
            submissions: 1,
            commandCompilations: 0,
            bufferAllocations: 0
          });
          const prefix = await fixture.storage.get(history.data[0].buffer)!.readAsync(0, 4);
          expect(new Float32Array(prefix.buffer, prefix.byteOffset, 1)[0]).toBe(999);
          const samples = await fixture.read(history);
          const endpoint = samples[length - 1];
          expect(await fixture.read(breakdown)).toEqual([0]);
          expect(await fixture.read(output)).toEqual([
            Math.min(...samples),
            Math.max(...samples),
            samples[0],
            endpoint
          ]);
          if (!run) {
            expect(samples[0]).toBe(85);
            expect(samples[1]).toBeCloseTo(firstStepNorm(), 4);
          }
          if (iterations === 1) {
            expect(endpoint).toBeGreaterThan(1e-10);
          } else {
            expect(endpoint).toBeLessThanOrEqual(1e-10);
            expect(samples.slice(2).every(value => value === endpoint)).toBe(true);
            const [first, second] = await fixture.read(solution);
            expect(first).toBeCloseTo(1, 5);
            expect(second).toBeCloseTo(2, 5);
            if (run) expect(samples.every(value => value === samples[0])).toBe(true);
          }
        }
      } finally {
        compiled.destroy();
      }
    } finally {
      graph.destroy();
      fixture.destroy();
      expect(fixture.buffers.every(buffer => buffer.destroyed)).toBe(true);
    }
  });
}
