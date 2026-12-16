// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  PipelineFactory,
  textureFormatDecoder,
  type Device,
  type CommandEncoder,
  type Texture
} from '@luma.gl/core/api';
import {GPUGraph, type GPUGraphExecutionReport} from '@luma.gl/graph/api';
import {GPUCommandGraphBuilder} from '../../../src/api/graph/commands/gpu-command-graph';

/** Observe calls without retaining argument arrays, GPU resources or results in mock histories. */
function observe<Owner extends object, Key extends keyof Owner>(
  cleanup: (() => void)[],
  owner: Owner,
  key: Key,
  after: Owner[Key] extends (...args: infer Arguments) => infer Result
    ? (result: Result, args: Arguments, milliseconds: number) => void
    : never
) {
  const original = owner[key];
  if (typeof original !== 'function') throw new Error(String(key));
  const descriptor = Object.getOwnPropertyDescriptor(owner, key);
  Object.defineProperty(owner, key, {
    configurable: true,
    value: new Proxy(original, {
      apply(method, receiver, args) {
        const start = performance.now();
        const result = Reflect.apply(method, receiver, args);
        after(result, args, performance.now() - start);
        return result;
      }
    })
  });
  cleanup.push(() => {
    if (descriptor) Object.defineProperty(owner, key, descriptor);
    else Reflect.deleteProperty(owner, key);
  });
}

/** Useful payload, excluding row pitch. Benchmark textures use color formats. */
function textureBytes(
  texture: Texture,
  width = texture.width,
  height = texture.height,
  depth = texture.depth
) {
  return textureFormatDecoder.computeMemoryLayout({
    format: texture.format,
    width,
    height,
    depth,
    byteAlignment: 1
  }).byteLength;
}

/** Structural sample only. Run serially and separately from latency measurements. */
export async function captureGraphWork<Result>(
  device: Device,
  execute: () => Result | Promise<Result>
) {
  const cleanup: (() => void)[] = [];
  const counts = {
    semanticCompilations: 0,
    commandCompilations: 0,
    semanticCompileMilliseconds: 0,
    commandCompileMilliseconds: 0,
    pipelineRequests: 0,
    pipelineCreations: 0,
    pipelineReuses: 0,
    bufferAllocations: 0,
    textureAllocations: 0,
    computePasses: 0,
    renderPasses: 0,
    dispatches: 0,
    draws: 0,
    copyCommands: 0,
    deviceCopyBytes: 0,
    submissions: 0,
    submitMilliseconds: 0
  };
  function copy(bytes: number) {
    counts.copyCommands++;
    counts.deviceCopyBytes += bytes;
  }
  function instrumentEncoder(encoder: CommandEncoder) {
    observe(cleanup, encoder, 'copyBufferToBuffer', (_, [options]) => copy(options.size));
    observe(cleanup, encoder, 'copyBufferToTexture', (_, [options]) =>
      copy(textureBytes(options.destinationTexture, ...options.size))
    );
    observe(cleanup, encoder, 'copyTextureToBuffer', (_, [options]) =>
      copy(
        textureBytes(
          options.sourceTexture,
          options.width,
          options.height,
          options.depthOrArrayLayers
        )
      )
    );
    observe(cleanup, encoder, 'copyTextureToTexture', (_, [options]) =>
      copy(
        textureBytes(
          options.sourceTexture,
          options.width,
          options.height,
          options.depthOrArrayLayers
        )
      )
    );
    observe(cleanup, encoder, 'beginRenderPass', pass => {
      counts.renderPasses++;
      observe(cleanup, pass, 'draw', drawn => {
        if (drawn) counts.draws++;
      });
      observe(cleanup, pass, 'drawIndirect', () => counts.draws++);
      observe(cleanup, pass, 'drawIndexedIndirect', () => counts.draws++);
    });
    observe(cleanup, encoder, 'beginComputePass', pass => {
      counts.computePasses++;
      observe(cleanup, pass, 'dispatch', () => counts.dispatches++);
      observe(cleanup, pass, 'dispatchIndirect', () => counts.dispatches++);
    });
  }
  try {
    observe(cleanup, GPUGraph.prototype, 'compile', (_, __, elapsed) => {
      counts.semanticCompilations++;
      counts.semanticCompileMilliseconds += elapsed;
    });
    observe(cleanup, GPUCommandGraphBuilder.prototype, 'compile', (_, __, elapsed) => {
      counts.commandCompilations++;
      counts.commandCompileMilliseconds += elapsed;
    });
    const factory = PipelineFactory.getDefaultPipelineFactory(device);
    const created = new Set<object>();
    function recordCreation(pipeline: object) {
      created.add(pipeline);
      counts.pipelineCreations++;
    }
    function recordRequest(pipeline: object) {
      counts.pipelineRequests++;
      if (!created.delete(pipeline)) counts.pipelineReuses++;
    }
    observe(cleanup, device, 'createComputePipeline', recordCreation);
    observe(cleanup, device, 'createRenderPipeline', recordCreation);
    observe(cleanup, factory, 'createComputePipeline', recordRequest);
    observe(cleanup, factory, 'createRenderPipeline', recordRequest);
    observe(cleanup, device, 'createBuffer', () => counts.bufferAllocations++);
    observe(cleanup, device, 'createTexture', () => counts.textureAllocations++);
    observe(cleanup, device, 'createCommandEncoder', instrumentEncoder);
    observe(cleanup, device, 'submit', (_, __, elapsed) => {
      counts.submissions++;
      counts.submitMilliseconds += elapsed;
    });
    const result = await execute();
    return {result, counts};
  } finally {
    for (const restore of cleanup.reverse()) restore();
  }
}

/** Fold mixed CPU/GPU execution without double counting nested stage reports. */
export function summarizeGraphReport(report: GPUGraphExecutionReport) {
  let uploadBytes = 0;
  let readbackBytes = 0;
  for (const transfer of report.transfers) {
    if (transfer.direction === 'upload') uploadBytes += transfer.bytes;
    else readbackBytes += transfer.bytes;
  }
  let preparationMilliseconds = 0;
  let encodingMilliseconds = 0;
  let peakStageTransientBytes = 0;
  let measuredGpuMilliseconds: number | undefined;
  for (const stage of report.stages) {
    if (stage.location !== 'gpu') continue;
    preparationMilliseconds += stage.preparationMilliseconds;
    encodingMilliseconds += stage.encoding.cpuEncodeTimeMilliseconds;
    peakStageTransientBytes = Math.max(
      peakStageTransientBytes,
      stage.memory.peakLiveTransientBytes ?? 0
    );
    if (stage.timings?.gpuTimeMilliseconds !== undefined)
      measuredGpuMilliseconds = (measuredGpuMilliseconds ?? 0) + stage.timings.gpuTimeMilliseconds;
  }
  return {
    uploadBytes,
    readbackBytes,
    preparationMilliseconds,
    encodingMilliseconds,
    peakStageTransientBytes,
    measuredGpuMilliseconds,
    elapsedMilliseconds: report.elapsedMilliseconds
  };
}
