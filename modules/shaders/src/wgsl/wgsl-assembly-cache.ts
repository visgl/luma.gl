// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {WGSLBindingAssignment} from '../api/shader-assembly/shader-assembly-types';
import type {ShaderBindingDebugRow} from './wgsl-binding-debug';
import type {ShaderLayout} from '../types/index';

/** Assembly data that can be reused without retaining a model or its uniform callbacks. */
type AssemblyOutput = {
  /** Fully preprocessed WGSL. */
  source: string;
  /** Module declarations in allocation order. */
  bindingAssignments: WGSLBindingAssignment[];
  /** Debug rows for the assigned slots. */
  bindingTable: ShaderBindingDebugRow[];
  /** Interface scanned from the final source. */
  shaderLayout: ShaderLayout | null;
};

/** Bound the estimated UTF-16 payload per assembler, excluding object overhead. */
export class WGSLAssemblyCache {
  /** Results in least recently used order. */
  private readonly entries = new Map<string, {output: AssemblyOutput; bytes: number}>();
  /** Total estimated bytes for keys and results. */
  private bytes = 0;

  constructor(private readonly byteLimit = 8 * 1024 * 1024) {}

  /** Promote the entry and isolate its mutable metadata from the caller. */
  get(key: string): AssemblyOutput | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return copyPlainData(entry.output);
  }

  /** Store a successful miss if it fits in the budget. */
  put(key: string, output: AssemblyOutput): void {
    // The cached source is a raw string. Only estimate the metadata with JSON.
    const bytes =
      2 * (key.length + output.source.length + JSON.stringify({...output, source: ''}).length);
    if (bytes > this.byteLimit || this.entries.has(key)) return;
    this.entries.set(key, {output: copyPlainData(output), bytes});
    this.bytes += bytes;
    for (const [oldKey, entry] of this.entries) {
      if (this.bytes <= this.byteLimit) break;
      this.entries.delete(oldKey);
      this.bytes -= entry.bytes;
    }
  }
}

/**
 * Copies nested plain objects and arrays. Each model creation reads the cache, and
 * `structuredClone` is much slower for these small rows.
 */
function copyPlainData<DataT>(data: DataT): DataT {
  if (typeof data !== 'object' || data === null) {
    return data;
  }
  if (Array.isArray(data)) {
    return data.map(copyPlainData) as DataT;
  }
  const copy = {...data};
  for (const name in copy) {
    copy[name] = copyPlainData(copy[name]);
  }
  return copy;
}
