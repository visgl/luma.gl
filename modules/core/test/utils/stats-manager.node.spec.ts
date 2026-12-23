// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Stats} from 'probe.gl/stats';
import {expect, it} from 'vitest';
import {initializeStats} from '../../src/api/utils/stats-manager';

it('initializeStats puts ordered names first and keeps existing counts', () => {
  const stats = new Stats({id: 'test'});
  stats.get('Custom').addCount(3);
  stats.get('Second').addCount(2);
  const order = ['First', 'Second'];

  initializeStats(stats, order);
  expect(Object.keys(stats.stats)).toEqual(['First', 'Second', 'Custom']);

  stats.get('Later');
  initializeStats(stats, order);
  expect(Object.keys(stats.stats)).toEqual(['First', 'Second', 'Custom', 'Later']);
  expect(stats.get('Custom').count).toBe(3);
  expect(stats.get('Second').count).toBe(2);
});
