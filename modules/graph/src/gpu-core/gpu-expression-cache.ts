// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer} from '@luma.gl/core/api';
import type {CompiledGPUCommandGraph} from './gpu-command-graph';
import type {GPUGraphLoweringReport} from './gpu-graph-compiler';
import type {GPUExpressionInvocation} from './gpu-expression-plan';
import {GPUExpressionOperation} from './gpu-expression-operation';

/** One reusable specialization. No input or output buffers are retained. @internal */
export type GPUExpressionExecutable = {
  /** Shape, view layout and physical binding requirements. */
  key: string;
  /** Recorded lowering decisions for this specialization. */
  lowering: GPUGraphLoweringReport;
  /** Owns scratch, metadata buffers and scalar staging storage. */
  executable: CompiledGPUCommandGraph;
  /** Current scalar inputs, updated before encoding. */
  parameters: Record<string, number>;
};

/** One invocation's replacements for unbound command graph imports. @internal */
export type GPUExpressionBindings = {
  /** Equality implies identical dispatch geometry and import requirements. */
  key: string;
  /** Physical resources borrowed only until submission. */
  buffers: Record<string, Buffer>;
};

/** Only built-in straight-line expressions have fully replaceable bindings today. */
export function getExpressionBindings(
  invocation: GPUExpressionInvocation
): GPUExpressionBindings | undefined {
  const {program, values} = invocation;
  if (
    !program.operations.length ||
    program.textures.length ||
    !program.operations.every(operation => operation instanceof GPUExpressionOperation)
  )
    return;
  const buffers: Record<string, Buffer> = Object.create(null);
  const seen = new Set<Buffer>();
  /** Shape and offset metadata only. Physical identities are rebound at encode time. */
  const layout: unknown[] = [];
  for (const [name, value] of values) {
    if (typeof value === 'number') {
      layout.push(name);
      continue;
    }
    if (value.bufferLayout) return;
    const scalar = program.scalars.some(declaration => declaration.id === name);
    const id = scalar ? name + '-result' : name;
    layout.push([name, value.format, value.length, value.data.length]);
    for (const [index, chunk] of value.data.entries()) {
      const buffer = chunk.buffer;
      // Shared physical identity needs the ordinary compiler's alias tracking.
      if (!(buffer instanceof Buffer) || seen.has(buffer) || chunk.nullBitmap || chunk.valueOffsets)
        return;
      seen.add(buffer);
      const slot = value.data.length === 1 ? id : id + '-chunk-' + index;
      if (Object.hasOwn(buffers, slot)) return;
      buffers[slot] = buffer;
      layout.push([chunk.length, chunk.byteOffset, chunk.byteStride, chunk.rowByteLength]);
    }
  }
  for (const [name, shape] of invocation.transientVectors) layout.push([name, shape.chunkLengths]);
  return {key: JSON.stringify(layout), buffers};
}
