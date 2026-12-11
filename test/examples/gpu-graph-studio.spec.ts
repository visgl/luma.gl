// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {luma, type Device} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {beforeAll, afterAll, expect, test} from 'vitest';
import {
  StudioProgram,
  scenarios,
  type Scenario
} from '../../examples/v10/gpu-graph-studio/src/program';
import {renderField} from '../../examples/v10/gpu-graph-studio/src/renderer';

// A dedicated canvas and device keep presentation independent of other browser suites.
let device: Device | undefined;
beforeAll(async () => {
  if (!navigator.gpu || !(await navigator.gpu.requestAdapter())) return;
  device = await luma.createDevice({
    adapters: [webgpuAdapter],
    type: 'webgpu',
    optionalFeatures: ['timestamp-query'],
    createCanvasContext: {
      canvas: document.createElement('canvas'),
      width: 1100,
      height: 660,
      autoResize: false,
      useDevicePixels: false
    }
  });
});
afterAll(() => device?.destroy());

test('Studio rejects integer masks before interpreting the result as float32', ({skip}) => {
  if (!device) return skip();
  const current = device;
  expect(
    () =>
      new StudioProgram(current, {
        scenario: 'waves',
        side: 64,
        chunks: 1,
        cpu: false,
        pin: false,
        formulas: [...scenarios.waves.slice(1, 3), 'field > 0']
      })
  ).toThrow(/float32/);
});

for (const scenario of Object.keys(scenarios) as Scenario[]) {
  test('GPU Graph Studio renders and inspects ' + scenario, async ({skip}) => {
    if (!device) return skip();
    const program = new StudioProgram(device, {
      scenario,
      side: 64,
      chunks: scenario === 'texture' ? 1 : 2,
      cpu: scenario === 'mixed',
      pin: true,
      formulas: scenarios[scenario].slice(1)
    });
    try {
      await program.run(1, 0, false);
      const report = await program.run(1, 0.2, false);
      expect(report.cpuReadbackCount).toBe(scenario === 'mixed' ? 2 : 0);
      if (scenario === 'waves') expect(report.commandGraphCompilationCount).toBe(0);
      expect(
        report.stages.some(
          stage =>
            stage.location === 'gpu' &&
            stage.lowering.decisions.some(decision => decision.shaderSource)
        )
      ).toBe(true);
      const result = program.view('result');
      if (!result) throw new Error('Missing output');
      renderField(device, result, 64, scenario === 'instances');
      const values = await program.sample('result');
      expect(values).toHaveLength(16);
      expect(values.every(Number.isFinite)).toBe(true);
      if (scenario === 'texture') expect(values[3]).toBe(255);
      else expect(await program.sample('wave')).toHaveLength(16);
    } finally {
      program.destroy();
    }
  });
}
