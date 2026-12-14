// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {existsSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {expect, test} from 'vitest';
import {parse} from 'yaml';
import {getBrowserTestGroup, PHYSICS_ENDURANCE_TEST_PATTERNS} from '../utils/browser-test-groups';
import {STACK_QUALIFICATION_SCENARIOS} from '../../modules/graph/test/gpu-physics/rigid-body-stack-scenarios';

test('nightly physics selects all full endurance entries', () => {
  expect(getBrowserTestGroup('physics-endurance')).toBe('physics-endurance');
  expect(PHYSICS_ENDURANCE_TEST_PATTERNS).toHaveLength(8);
  for (const filename of PHYSICS_ENDURANCE_TEST_PATTERNS) {
    expect(existsSync(fileURLToPath(new URL(`../../${filename}`, import.meta.url)))).toBe(true);
  }
  expect(Object.values(STACK_QUALIFICATION_SCENARIOS).map(scenario => scenario.name)).toEqual([
    'eight-box stack',
    '10:1 heavy-on-light stack',
    'offset-center-of-mass stack'
  ]);
});

test('nightly physics is scheduled, manually runnable, and fails on test failures', () => {
  const workflow = parse(
    readFileSync(new URL('../../.github/workflows/physics-endurance.yml', import.meta.url), 'utf8')
  );
  expect(workflow.on.schedule).toEqual([{cron: '17 7 * * *'}]);
  expect(workflow.on).toHaveProperty('workflow_dispatch');
  expect(workflow.on).not.toHaveProperty('pull_request');
  expect(workflow.jobs.endurance['runs-on']).toBe('macos-15');
  expect(workflow.jobs.endurance).not.toHaveProperty('strategy');
  const native = workflow.jobs.endurance.steps.find(
    (entry: {name?: string}) => entry.name === 'Run native physics'
  );
  expect(native.env.LUMA_TEST_BROWSER_GROUP).toBe('physics');
  expect(native.run).toContain('yarn test-headless --no-coverage');
  const step = workflow.jobs.endurance.steps.find(
    (entry: {name?: string}) => entry.name === 'Run full endurance matrix'
  );
  const verification = workflow.jobs.endurance.steps.find(
    (entry: {name?: string}) => entry.name === 'Verify the entire matrix executed'
  );
  expect(verification.run).toContain('tests="26"');
  expect(verification.run).toContain('<skipped');
  expect(step.shell).toBe('bash');
  expect(step.run).toContain('yarn test-physics-endurance');
  const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  expect(manifest.scripts['test-physics-endurance']).toContain(
    'LUMA_TEST_BROWSER_GROUP=physics-endurance'
  );
  expect(manifest.scripts['test-physics-endurance']).toContain('--no-coverage');
});
