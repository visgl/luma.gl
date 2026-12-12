// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {expect, test} from 'vitest';
import {
  StudioProgram,
  scenarios,
  type Scenario
} from '../../examples/v10/gpu-graph-studio/src/program';
import {renderField} from '../../examples/v10/gpu-graph-studio/src/renderer';

test('Studio rejects integer masks before interpreting the result as float32', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();

  expect(
    () =>
      new StudioProgram(device, {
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
    const device = await getWebGPUTestDevice();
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
      if (scenario !== 'mixed') expect(report.commandGraphCompilationCount).toBe(0);
      expect(
        report.stages.some(
          stage =>
            stage.location === 'gpu' &&
            stage.lowering.decisions.some(decision => decision.shaderSource)
        )
      ).toBe(true);
      const result = program.view('result');
      if (!result) throw new Error('Missing output');
      // Exercise the full draw without requiring a shared canvas image on headless Linux.
      const target = device.createFramebuffer({
        width: 1100,
        height: 660,
        colorAttachments: ['rgba8unorm'],
        depthStencilAttachment: 'depth24plus'
      });
      try {
        renderField(device, result, 64, scenario === 'instances', target);
      } finally {
        target.destroy();
      }
      const values = await program.sample('result');
      const capture = program.capture();
      await program.run(2, 1, false);
      const replay = await StudioProgram.replay(device, capture);
      try {
        expect(replay.history).toHaveLength(2);
        expect(await replay.program.sample('result')).toEqual(values);
        expect(replay.program.capture()).toEqual(capture);
      } finally {
        replay.program.destroy();
      }
      expect(values).toHaveLength(16);
      expect(values.every(Number.isFinite)).toBe(true);
      if (scenario === 'texture') expect(values[3]).toBe(255);
      else expect(await program.sample('wave')).toHaveLength(16);
    } finally {
      program.destroy();
    }
  });
}
