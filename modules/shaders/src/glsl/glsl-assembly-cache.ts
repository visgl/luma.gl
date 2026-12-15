// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Only source strings can outlive the request. */
type SourcePair = {
  /** Assembled vertex source. */
  vs: string;
  /** Assembled fragment source. */
  fs: string;
};

/** Bound the estimated UTF-16 payload per assembler, excluding object overhead. */
export class GLSLAssemblyCache {
  /** Source pairs in least recently used order. */
  private readonly entries = new Map<string, SourcePair>();
  /** Total estimated bytes for keys and sources. */
  private bytes = 0;

  constructor(private readonly byteLimit = 8 * 1024 * 1024) {}

  /** Promote a hit and return a new pair. */
  get(key: string): SourcePair | undefined {
    const pair = this.entries.get(key);
    if (!pair) return undefined;
    this.entries.delete(key);
    this.entries.set(key, pair);
    return {...pair};
  }

  /** Drop the uniform getter and retain only successful results that fit. */
  put(key: string, {vs, fs}: SourcePair): void {
    const bytes = 2 * (key.length + vs.length + fs.length);
    if (bytes > this.byteLimit || this.entries.has(key)) return;
    this.entries.set(key, {vs, fs});
    this.bytes += bytes;
    for (const [oldKey, pair] of this.entries) {
      if (this.bytes <= this.byteLimit) break;
      this.entries.delete(oldKey);
      this.bytes -= 2 * (oldKey.length + pair.vs.length + pair.fs.length);
    }
  }
}
