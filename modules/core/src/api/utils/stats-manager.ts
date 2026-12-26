// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Stat, Stats} from 'probe.gl/stats';

const GPU_TIME_AND_MEMORY_STATS = 'GPU Time and Memory';
const GPU_TIME_AND_MEMORY_STAT_ORDER = [
  'Adapter',
  'GPU',
  'GPU Type',
  'GPU Backend',
  'Frame Rate',
  'CPU Time',
  'GPU Time',
  'GPU Memory',
  'Buffer Memory',
  'Texture Memory',
  'External Buffer Memory',
  'External Texture Memory',
  'Swap Chain Texture'
] as const;
/** Name orders that each stats object already has. */
const INITIALIZED_STAT_ORDERS = new WeakMap<Stats, Set<readonly string[]>>();

/**
 * Helper class managing a collection of probe.gl stats objects
 */
export class StatsManager {
  stats = new Map();

  getStats(name: string): Stats {
    return this.get(name);
  }

  get(name: string): Stats {
    if (!this.stats.has(name)) {
      this.stats.set(name, new Stats({id: name}));
    }

    const stats = this.stats.get(name);
    if (name === GPU_TIME_AND_MEMORY_STATS) {
      initializeStats(stats, GPU_TIME_AND_MEMORY_STAT_ORDER);
    }

    return stats;
  }
}

/** Global stats for all luma.gl devices */
export const lumaStats: StatsManager = new StatsManager();

/**
 * Creates the stats of `orderedStatNames` and moves them to the front of `stats`, in that order.
 * This is needed only once: stats are never removed, and new names go to the end.
 */
export function initializeStats(stats: Stats, orderedStatNames: readonly string[]): void {
  let initializedOrders = INITIALIZED_STAT_ORDERS.get(stats);
  if (initializedOrders?.has(orderedStatNames)) {
    return;
  }
  if (!initializedOrders) {
    initializedOrders = new Set();
    INITIALIZED_STAT_ORDERS.set(stats, initializedOrders);
  }
  initializedOrders.add(orderedStatNames);

  const statsMap = stats.stats;
  const reorderedStats: Record<string, Stat> = {};
  for (const statName of orderedStatNames) {
    reorderedStats[statName] = stats.get(statName);
  }
  for (const [statName, stat] of Object.entries(statsMap)) {
    reorderedStats[statName] = stat;
    delete statsMap[statName];
  }
  Object.assign(statsMap, reorderedStats);
}
