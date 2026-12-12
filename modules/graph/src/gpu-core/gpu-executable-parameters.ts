// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, type Device, type CommandEncoder} from '@luma.gl/core/api';
import {validateGraphScalar} from './gpu-expression-plan';
import type {GPUGraphScalarFormat, GPUGraphScalar} from './gpu-graph-value';

/** One packed scalar source. Queue writes may reuse it only after all recorded copies submit. */
class ParameterSnapshot {
  /** Storage captured by scalar copy nodes. */
  readonly buffer: Buffer;
  /** Outstanding callers that have not submitted or abandoned their encoder. */
  reservations = 0;
  /** Revision already uploaded. */
  revision: number;
  /** Stable callback to avoid allocating closures per frame. */
  readonly release = () => {
    this.reservations--;
  };
  /** Initialize the source in one upload. */
  constructor(device: Device, data: Uint32Array, revision: number) {
    this.buffer = device.createBuffer({data, usage: Buffer.COPY_SRC | Buffer.COPY_DST});
    this.revision = revision;
  }
}

/** Scalar offsets are independent of logical graph IDs and transient arena offsets. @internal */
export class GPUExecutableParameters {
  /** Packed scalar bits in declaration order. */
  private readonly words: Uint32Array;
  /** Float view sharing storage with integer inputs. */
  private readonly floats: Float32Array;
  /** Names are validated before any update is committed. */
  private readonly slots = new Map<string, {index: number; format: GPUGraphScalarFormat}>();
  /** Grow only for overlapping unsubmitted revisions. */
  private readonly pool: ParameterSnapshot[] = [];
  /** Currently selected copy source. */
  private current?: ParameterSnapshot;
  /** Incremented on changes to the represented 32-bit values. */
  private revision = 0;
  /** Writes after initialization, including new overlapping snapshots. */
  writes = 0;
  /** Allocate persistent storage for host scalars only. */
  constructor(
    /** Device used when overlapping revisions require another slot. */
    private readonly device: Device,
    declarations: readonly GPUGraphScalar[],
    values: Record<string, number>
  ) {
    this.words = new Uint32Array(Object.keys(values).length);
    this.floats = new Float32Array(this.words.buffer);
    for (const {id, format} of declarations)
      if (Object.hasOwn(values, id)) this.slots.set(id, {index: this.slots.size, format});
    this.update(values);
    if (this.words.length) {
      this.current = new ParameterSnapshot(device, this.words, this.revision);
      this.pool.push(this.current);
    }
  }
  /** Current pool size, including the initial allocation. */
  get bufferCount() {
    return this.pool.length;
  }
  /** Count bytes in one coalesced write. */
  get byteLength() {
    return this.words.byteLength;
  }
  /** Byte address for one compiled copy. */
  offset(name: string) {
    return this.slots.get(name)!.index * 4;
  }
  /** Resolved per encoding, allowing two simultaneous encoders to observe different values. */
  get source() {
    return this.current!.buffer;
  }
  /** Check the whole patch first, including integer ranges. */
  update(values: Readonly<Record<string, number | undefined>>) {
    for (const name in values) {
      if (!Object.hasOwn(values, name)) continue;
      const slot = this.slots.get(name);
      if (!slot) throw new Error('Unknown scalar input ' + name);
      validateGraphScalar(name, slot.format, values[name]);
    }
    for (const name in values) {
      if (!Object.hasOwn(values, name)) continue;
      const {index, format} = this.slots.get(name)!;
      const previous = this.words[index];
      (format === 'float32' ? this.floats : this.words)[index] = values[name]!;
      if (previous !== this.words[index]) this.revision++;
    }
  }
  /** Queue-order makes the immediate submission path safe without a reservation. */
  flush(encoder?: CommandEncoder) {
    if (!this.current) return;
    if (encoder && !encoder.onSubmittedOrDiscarded)
      throw new Error('Parameter snapshots require a WebGPU encoder');
    if (this.current.revision !== this.revision) {
      const available = this.current.reservations
        ? this.pool.find(snapshot => !snapshot.reservations)
        : this.current;
      if (available) {
        available.buffer.write(this.words);
        available.revision = this.revision;
        this.current = available;
      } else {
        this.current = new ParameterSnapshot(this.device, this.words, this.revision);
        this.pool.push(this.current);
      }
      this.writes++;
    }
    if (encoder) {
      encoder.onSubmittedOrDiscarded!(this.current.release);
      this.current.reservations++;
    }
  }
  /** Release all buffers after submission or abandonment. */
  destroy() {
    for (const snapshot of this.pool) snapshot.buffer.destroy();
    this.pool.length = 0;
  }
}
