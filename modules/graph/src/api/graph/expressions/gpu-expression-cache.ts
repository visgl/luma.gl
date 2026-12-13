// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {rebindable} from '../compiler/gpu-graph-lowering';
import {GPULoopOperation} from '../operations/gpu-control-flow-operation';
import type {GPUGraphEntry} from '../gpu-operation';
import {Buffer, Texture} from '@luma.gl/core/api';
import type {CompiledGPUCommandGraph} from '../commands/gpu-command-graph';
import type {GPUGraphLoweringReport} from '../compiler/gpu-graph-compiler';
import type {GPUVector} from '../../data/gpu-vector';
import type {GPUExpressionInvocation} from '../compiler/gpu-expression-plan';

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
  /** Replaceable, full-resource texture imports. */
  textures: Record<string, Texture>;
};

/** Only operations whose physical imports are entirely rebound at encoding time. */
function getReuseBlocker(operations: readonly GPUGraphEntry[]): string | undefined {
  for (const operation of operations) {
    if (operation instanceof GPULoopOperation && !operation.predicate) {
      const reason = getReuseBlocker(operation.operations);
      if (reason) return reason;
    } else if (!Object.hasOwn(operation, rebindable)) {
      const name = 'id' in operation ? operation.id : 'command producer';
      return 'Unsupported operation or conditional control flow: ' + name;
    }
  }
  return undefined;
}

/** Describe an eligible layout or report the constraint preventing reuse. */
export function getExpressionBindings(
  invocation: GPUExpressionInvocation,
  replacements?: ReadonlyMap<string, GPUVector | Texture>
): GPUExpressionBindings | string {
  const {program, values} = invocation;
  if (!program.operations.length) return 'Empty program';
  const blocker = getReuseBlocker(program.operations);
  if (blocker) return blocker;
  const textures: Record<string, Texture> = Object.create(null);
  const seenTextures = new Set<Texture>();
  const buffers: Record<string, Buffer> = Object.create(null);
  const seen = new Set<Buffer>();
  /** Shape and offset metadata only. Physical identities are rebound at encode time. */
  const layout: unknown[] = [];
  for (const descriptor of invocation.textures?.transient.values() ?? []) layout.push(descriptor);
  for (const [name, original] of invocation.textures?.values ?? []) {
    const texture = replacements?.get(name) ?? original;
    if (!(texture instanceof Texture)) return 'Texture subresource view';
    if (seenTextures.has(texture)) return 'Aliased texture';
    seenTextures.add(texture);
    textures[name] = texture;
    layout.push([
      name,
      texture.format,
      texture.dimension,
      texture.width,
      texture.height,
      texture.depth,
      texture.samples,
      texture.mipLevels,
      texture.props.usage
    ]);
  }
  for (const [name, original] of values) {
    const value = replacements?.get(name) ?? original;
    if (value instanceof Texture) return 'Expected vector';
    if (typeof value === 'number') {
      layout.push(name);
      continue;
    }
    if (value.bufferLayout) return 'Interleaved layout for ' + name;
    const scalar = program.scalars.some(declaration => declaration.id === name);
    const id = scalar ? name + '-result' : name;
    layout.push([name, value.format, value.length, value.data.length]);
    for (const [index, chunk] of value.data.entries()) {
      const buffer = chunk.buffer;
      // Shared physical identity needs the ordinary compiler's alias tracking.
      if (!(buffer instanceof Buffer) || seen.has(buffer) || chunk.nullBitmap || chunk.valueOffsets)
        return 'Aliased or non-dense buffer for ' + name + ' chunk ' + index;
      if (!scalar && !(buffer.usage & Buffer.STORAGE)) return 'Copy-only buffer for ' + name;
      const usage = program.slotUsages.get(name) ?? 0;
      if ((buffer.usage & usage) !== usage) return 'Missing reusable buffer usage for ' + name;
      seen.add(buffer);
      const slot = value.data.length === 1 ? id : id + '-chunk-' + index;
      if (Object.hasOwn(buffers, slot)) return 'Duplicate binding slot';
      buffers[slot] = buffer;
      layout.push([chunk.length, chunk.byteOffset, chunk.byteStride, chunk.rowByteLength]);
    }
  }
  for (const [name, shape] of invocation.transientVectors) layout.push([name, shape.chunkLengths]);
  return {key: JSON.stringify(layout), buffers, textures};
}
