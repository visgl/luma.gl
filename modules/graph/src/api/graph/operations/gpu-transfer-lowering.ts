// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert, Buffer} from '@luma.gl/core/api';
import type {GPUGraphOperationLoweringContext} from '../compiler/gpu-graph-lowering';
import type {GPUUploadOperation, GPUCopyOperation} from './gpu-transfer-operation';

/** WebGPU transfers participate in command ordering and caller-owned encoding. @internal */
export function lowerGPUUpload<Parameters>(
  operation: GPUUploadOperation,
  context: GPUGraphOperationLoweringContext<Parameters>
): void {
  const output = context.resolveVector(operation.output);
  const chunks = operation.getData();
  for (const [index, destination] of output.data.entries()) {
    if (!destination.length) continue;
    const data = chunks[index];
    context.graph.addCopyPass({
      id: `${operation.id}-${index}`,
      resources: [{buffer: destination, usage: 'copy-destination'}],
      compile: ({device}) => {
        // WebGL copies require matching element-buffer classifications at both ends.
        const isElementBuffer = device.type === 'webgl' && destination.buffer.usage & Buffer.INDEX;
        // The upload snapshot contains packed uint32 elements. Uint8 indices would be widened.
        const staging = device.createBuffer(
          isElementBuffer
            ? {
                data: new Uint32Array(data.buffer, data.byteOffset, data.byteLength / 4),
                usage: Buffer.COPY_SRC | Buffer.INDEX
              }
            : {data, usage: Buffer.COPY_SRC}
        );
        return {
          encode: ({commandEncoder, getBuffer}) => {
            const packed = destination.byteStride === destination.rowByteLength;
            for (let row = 0; row < destination.length; row += packed ? destination.length : 1) {
              commandEncoder.copyBufferToBuffer({
                sourceBuffer: staging,
                sourceOffset: row * destination.rowByteLength,
                destinationBuffer: getBuffer(destination),
                destinationOffset: destination.byteOffset + row * destination.byteStride,
                size: packed ? data.byteLength : destination.rowByteLength
              });
            }
          },
          destroy: () => staging.destroy()
        };
      }
    });
  }
}

/** @internal */
export function lowerGPUCopy<Parameters>(
  operation: GPUCopyOperation,
  context: GPUGraphOperationLoweringContext<Parameters>
): void {
  context.recordDecision({
    operationId: operation.id,
    operationType: operation.type,
    lowering: context.capabilities.backend + '-buffer-copy',
    reason: 'Copy matching row ranges on device'
  });
  const input = context.resolveVector(operation.input);
  const output = context.resolveVector(operation.output);
  // Copy preserves each chunk and row; no repartitioning or format conversion.
  assert(input.format === output.format && input.data.length === output.data.length);
  for (const [index, source] of input.data.entries()) {
    const destination = output.data[index];
    assert(source.length === destination.length);
    if (!source.length) continue;
    context.graph.add({
      command: 'copyRows',
      id: `${operation.id}-${index}`,
      source,
      destination
    });
  }
}

/** Texture copies use the same operation and preserve selected mip/layer ranges. @internal */
export function lowerGPUTextureCopy<Parameters>(
  operation: GPUCopyOperation,
  context: GPUGraphOperationLoweringContext<Parameters>
): void {
  const input = context.resolveTextureView(operation.input);
  const output = context.resolveTextureView(operation.output);
  context.graph.add({
    command: 'copyTexture',
    id: operation.id,
    source: input,
    destination: output
  });
}
