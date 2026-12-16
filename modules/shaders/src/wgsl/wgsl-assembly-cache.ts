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

/** JSON maps non-finite numbers to null. Do not reuse those inputs. */
export function getAssemblyKey(inputs: unknown[]): string {
  let cacheable = true;
  const key = JSON.stringify(inputs, (_name, value) => {
    if (typeof value === 'number' && !Number.isFinite(value)) cacheable = false;
    return value;
  });
  return cacheable ? key : '';
}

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
    return structuredClone(entry.output);
  }

  /** Store a successful miss if it fits in the budget. */
  put(key: string, output: AssemblyOutput): void {
    // The cached source is a raw string. Only estimate the metadata with JSON.
    const bytes =
      2 * (key.length + output.source.length + JSON.stringify({...output, source: ''}).length);
    if (bytes > this.byteLimit || this.entries.has(key)) return;
    this.entries.set(key, {output: structuredClone(output), bytes});
    this.bytes += bytes;
    for (const [oldKey, entry] of this.entries) {
      if (this.bytes <= this.byteLimit) break;
      this.entries.delete(oldKey);
      this.bytes -= entry.bytes;
    }
  }
}
