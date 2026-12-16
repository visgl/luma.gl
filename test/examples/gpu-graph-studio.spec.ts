// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {expect, test, vi} from 'vitest';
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

test('Studio snapshots the compiled recipe and releases cancelled replays', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const formulas = scenarios.waves.slice(1);
  const program = new StudioProgram(device, {
    scenario: 'waves',
    side: 64,
    chunks: 1,
    cpu: false,
    pin: false,
    formulas
  });
  try {
    expect(() => program.capture()).toThrow(/completed runs/);
    await program.run(1, 0, false);
    await program.run(1, 0.2, false);
    const snapshot = program.capture();
    formulas[0] = 'axis';
    expect(program.capture()).toBe(snapshot);
    const controller = new AbortController();
    const original = StudioProgram.prototype.run;
    const destroy = vi.spyOn(StudioProgram.prototype, 'destroy');
    const run = vi.spyOn(StudioProgram.prototype, 'run').mockImplementationOnce(async function (
      this: StudioProgram,
      ...args
    ) {
      const report = await original.apply(this, args);
      controller.abort();
      return report;
    });
    try {
      await expect(StudioProgram.replay(device, snapshot, controller.signal)).rejects.toMatchObject(
        {name: 'AbortError'}
      );
      expect(run).toHaveBeenCalledTimes(1);
      expect(destroy).toHaveBeenCalledTimes(1);
      expect(program.capture()).toBe(snapshot);
    } finally {
      run.mockRestore();
      destroy.mockRestore();
    }
  } finally {
    program.destroy();
  }
});
