// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Language-specific copy and size functions for an assembly cache. */
export type AssemblyCacheOptions<T> = {
  /** Return a value that the caller can change without changing the cached value. */
  copy: (value: T) => T;
  /** Estimated UTF-16 code units of the value. */
  getSize: (value: T) => number;
  /** Byte budget for keys and values. */
  byteLimit?: number;
};

/** One cached result and its estimated size. */
type Entry<T> = {
  value: T;
  bytes: number;
  /** Set once by the owner, for example after a check of the cached value. */
  marked: boolean;
};

/** Least recently used cache of assembly results, bounded by the estimated UTF-16 payload. */
export class AssemblyCache<T> {
  /** Results in least recently used order. */
  private readonly entries = new Map<string, Entry<T>>();
  /** Total estimated bytes for keys and values. */
  private bytes = 0;
  private readonly byteLimit: number;
  private readonly copy: (value: T) => T;
  private readonly getSize: (value: T) => number;

  constructor({copy, getSize, byteLimit = 8 * 1024 * 1024}: AssemblyCacheOptions<T>) {
    this.copy = copy;
    this.getSize = getSize;
    this.byteLimit = byteLimit;
  }

  /** Promote a hit and return a copy of its value. */
  get(key: string): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    this.entries.delete(key);
    this.entries.set(key, entry);
    return this.copy(entry.value);
  }

  /** Store a copy of a successful result if it fits in the budget. */
  put(key: string, value: T): void {
    if (this.entries.has(key)) return;
    const bytes = 2 * (key.length + this.getSize(value));
    if (bytes > this.byteLimit) return;
    this.entries.set(key, {value: this.copy(value), bytes, marked: false});
    this.bytes += bytes;
    for (const [oldKey, entry] of this.entries) {
      if (this.bytes <= this.byteLimit) break;
      this.entries.delete(oldKey);
      this.bytes -= entry.bytes;
    }
  }

  /** True after `mark(key)` for an entry that is still cached. */
  isMarked(key: string): boolean {
    return this.entries.get(key)?.marked ?? false;
  }

  /** Set the flag of a cached entry. Does nothing if the entry was evicted. */
  mark(key: string): void {
    const entry = this.entries.get(key);
    if (entry) entry.marked = true;
  }
}
