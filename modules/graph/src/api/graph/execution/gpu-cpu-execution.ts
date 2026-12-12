// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert, type Device} from '@luma.gl/core/api';
import {CPUData} from '../../data/cpu-data';
import {CPUVector} from '../../data/cpu-vector';
import {GPUVector} from '../../data/gpu-vector';
import {getGPUVectorFormatInfo} from '../../data/gpu-vector-format';
import {GPUGraph} from '../gpu-graph';
import {valueDescriptors} from '../gpu-graph-value';
import {
  GPUCPUOperation,
  type GPUCPUVector,
  type GPUCPUArray
} from '../operations/gpu-cpu-operation';
import {GPUExpressionProgram, type GPUGraphRunBindings} from '../compiler/gpu-expression-plan';
import {gpuUpload} from '../operations/gpu-transfer-operation';
import type {GPUGraphOperationContracts} from '../compiler/gpu-graph-declarations';
import type {GPUGraphExecutionBindings} from '../compiler/gpu-expression-plan';

import {planGPUStages} from '../compiler/gpu-stage-plan';
import type {GPUGraphExecutionReport} from '../diagnostics/gpu-execution-report';

/** Backend-specific GPU stage; CPU scheduling is shared by both graph executors. */
export type GPUCPUStage = {
  run(bindings: Pick<GPUGraphExecutionBindings, 'inputs'>): Promise<Record<string, GPUVector>>;
  runWithReport?(
    bindings: Pick<GPUGraphExecutionBindings, 'inputs'>,
    options: {gpuTiming?: boolean}
  ): Promise<{outputs: Record<string, GPUVector>; report: GPUGraphExecutionReport}>;
  /** Release any idle command graphs owned by the backend. */
  clearCache?(): void;
  destroy(): void;
};
export type GPUCPUStageCompiler = (
  source: GPUGraph,
  outputs?: readonly string[],
  contracts?: GPUGraphOperationContracts
) => GPUCPUStage;

/** Submission boundaries around CPU callbacks; each GPU stage resolves its shapes independently. */
export class GPUCPUExecution {
  private readonly stages: (
    | GPUCPUOperation
    | {
        graph: GPUCPUStage;
        inputs: readonly string[];
      }
  )[] = [];

  constructor(
    readonly device: Device,
    readonly program: GPUExpressionProgram,
    private readonly compileStage: GPUCPUStageCompiler
  ) {
    if (
      program.operations.some(
        operation =>
          'type' in operation && (operation.type === 'loop' || operation.type === 'conditional')
      )
    )
      throw new Error('Control flow requires GPU-resident execution');
    // Initial support is for pure numeric, operation-owned results.
    assert(!program.textures.length && !program.vectors.some(value => value.role === 'state'));
    const declarations = [...program.scalars, ...program.vectors];
    const addInput = (graph: GPUGraph, name: string) => {
      const declaration = declarations.find(value => value.id === name)!;
      assert(declaration);
      const vector = program.vectors.find(value => value.id === name);
      if (vector)
        graph.addInput(
          name,
          valueDescriptors.vector(vector.format, {
            length: vector.length,
            chunkLengths: vector.chunkLengths
          })
        );
      else
        graph.addInput(
          name,
          valueDescriptors.scalar(program.scalars.find(value => value.id === name)!.format)
        );
    };
    try {
      for (const stage of planGPUStages(program)) {
        if (stage instanceof GPUCPUOperation) {
          this.stages.push(stage);
          continue;
        }
        const {operations, inputs, outputs} = stage;
        const graph = new GPUGraph();
        for (const name of inputs) addInput(graph, name);
        for (const name of stage.writes) {
          if (inputs.includes(name)) continue;
          const vector = program.vectors.find(value => value.id === name);
          if (vector)
            graph.addDeclaration(
              name,
              valueDescriptors.vector(vector.format, {
                length: vector.length,
                chunkLengths: vector.chunkLengths
              }),
              'value'
            );
        }
        graph.add(operations);
        this.stages.push({
          graph: compileStage(graph, outputs, program.operationContracts),
          inputs
        });
      }
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  async run(
    bindings: GPUGraphRunBindings,
    locations: Readonly<Record<string, 'cpu' | 'gpu'>> = {},
    report?: GPUGraphExecutionReport,
    gpuTiming?: boolean
  ): Promise<Record<string, GPUVector | CPUVector>> {
    for (const [name, location] of Object.entries(locations))
      assert(this.program.outputs.includes(name) && (location === 'cpu' || location === 'gpu'));
    const cpu = new Map<string, CPUVector>();
    for (const declaration of [...this.program.vectors, ...this.program.scalars].filter(
      value => value.role === 'input'
    )) {
      const value = bindings[declaration.id];
      assert(value !== undefined);
      if (!(value instanceof CPUVector)) {
        const graph = new GPUGraph();
        const vector = this.program.vectors.find(vector => vector.id === declaration.id);
        if (vector)
          graph.addInput(
            declaration.id,
            valueDescriptors.vector(vector.format, {
              length: vector.length,
              chunkLengths: vector.chunkLengths
            })
          );
        else
          graph.addInput(
            declaration.id,
            valueDescriptors.scalar(
              this.program.scalars.find(scalar => scalar.id === declaration.id)!.format
            )
          );
        new GPUExpressionProgram(graph, {outputs: []})
          .prepare(this.device, {[declaration.id]: value})
          .finish();
      }
      if (value instanceof CPUVector) {
        // List and validity metadata cannot be represented by portable callback rows yet.
        assert(value.data.every(chunk => !chunk.nullBitmap && !chunk.valueOffsets));
        assert(value.format === declaration.format);
        const vector = this.program.vectors.find(vector => vector.id === declaration.id);
        assert(vector && (vector.length === undefined || vector.length === value.length));
        assert(
          !vector.chunkLengths ||
            (vector.chunkLengths.length === value.data.length &&
              vector.chunkLengths.every((length, index) => length === value.data[index].length))
        );
        cpu.set(declaration.id, value);
      }
    }
    const values: Record<string, GPUGraphRunBindings[string]> = {...bindings};
    const owned = new Set<GPUVector>();
    const ensureCPU = async (name: string, reason: string): Promise<GPUCPUVector> => {
      let value = cpu.get(name);
      if (!value) {
        const gpu = values[name];
        assert(gpu instanceof GPUVector);
        const read = await readCPUVector(gpu);
        if (report) {
          const width = getGPUVectorFormatInfo(read.format).byteLength;
          report.transfers.push({
            name,
            reason,
            direction: 'readback',
            bytes: gpu.data.reduce(
              (total, chunk) =>
                total + (chunk.length ? (chunk.length - 1) * chunk.byteStride + width : 0),
              0
            )
          });
        }
        value = makeCPUVector(
          read.format,
          read.chunks.map(chunk => chunk.values)
        );
        cpu.set(name, value);
      }
      return getCPUView(value);
    };
    const ensureGPU = async (name: string): Promise<GPUVector> => {
      const existing = values[name];
      if (existing instanceof GPUVector) return existing;
      const view = await ensureCPU(name, 'Upload source');
      const graph = new GPUGraph();
      graph.add(gpuUpload, {
        output: name,
        format: view.format,
        data: view.chunks.map(chunk => chunk.values)
      });
      const compiled = this.compileStage(graph);
      try {
        const result = (await runStage(report, gpuTiming, compiled, {}))[name];
        owned.add(result);
        values[name] = result;
        return result;
      } finally {
        compiled.destroy();
      }
    };
    try {
      for (const stage of this.stages) {
        let results: Record<string, GPUVector>;
        if (stage instanceof GPUCPUOperation) {
          const inputs: Record<string, GPUCPUVector | number> = Object.create(null);
          for (const [localName, name] of Object.entries(stage.inputs)) {
            const value = values[name];
            const cpuValue =
              typeof value === 'number' ? value : await ensureCPU(name, 'CPU callback');
            inputs[localName] =
              typeof cpuValue !== 'number' &&
              this.program.scalars.some(scalar => scalar.id === name)
                ? cpuValue.pack()[0]
                : cpuValue;
          }
          const start = report ? performance.now() : 0;
          const outputs = await stage.execute({inputs});
          report?.stages.push({
            location: 'cpu',
            operation: stage.id,
            elapsedMilliseconds: performance.now() - start
          });
          assert(Object.keys(outputs).length === Object.keys(stage.outputs).length);
          for (const name of Object.keys(stage.outputs)) {
            // The resolved declaration includes explicit compiler constraints.
            const descriptor = this.program.vectors.find(vector => vector.id === name)!;
            const result = outputs[name];
            assert(result);
            const arrays = 'chunks' in result ? result.chunks.map(chunk => chunk.values) : [result];
            const upload = gpuUpload.configure({
              output: name,
              format: descriptor.format,
              data: arrays
            });
            const length = upload.chunkLengths.reduce((total, count) => total + count, 0);
            // Returned rows must satisfy any declared fixed shape.
            assert(descriptor.length === undefined || descriptor.length === length);
            assert(
              !descriptor.chunkLengths ||
                (descriptor.chunkLengths.length === arrays.length &&
                  descriptor.chunkLengths.every(
                    (count, index) => count === upload.chunkLengths[index]
                  ))
            );
            cpu.set(name, makeCPUVector(descriptor.format, arrays));
            delete values[name];
          }
          continue;
        } else {
          const inputs: Record<string, GPUGraphRunBindings[string]> = Object.create(null);
          for (const name of stage.inputs) {
            const value = values[name];
            // Stage scalar inputs are host numbers, including results produced by an earlier GPU stage.
            inputs[name] = this.program.scalars.some(scalar => scalar.id === name)
              ? typeof value === 'number'
                ? value
                : (await ensureCPU(name, 'Stage scalar')).pack()[0]
              : await ensureGPU(name);
          }
          results = await runStage(report, gpuTiming, stage.graph, {inputs});
        }
        for (const [name, value] of Object.entries(results)) {
          cpu.delete(name);
          values[name] = value;
          owned.add(value);
        }
      }
      const outputs: Record<string, GPUVector | CPUVector> = Object.create(null);
      for (const name of this.program.outputs) {
        if (locations[name] === 'cpu') {
          await ensureCPU(name, 'CPU output');
          outputs[name] = cpu.get(name)!;
        } else outputs[name] = await ensureGPU(name);
      }
      for (const value of Object.values(outputs))
        if (value instanceof GPUVector) owned.delete(value);
      return outputs;
    } finally {
      for (const value of owned) value.destroy();
    }
  }

  /** Release idle GPU specializations across the mixed schedule. */
  clearCache(): void {
    for (const stage of this.stages)
      if (!(stage instanceof GPUCPUOperation)) stage.graph.clearCache?.();
  }

  destroy(): void {
    for (const stage of this.stages) if (!(stage instanceof GPUCPUOperation)) stage.graph.destroy();
  }
}

async function readCPUVector(vector: GPUVector): Promise<GPUCPUVector> {
  assert(vector.format);
  const info = getGPUVectorFormatInfo(vector.format);
  const ValueType =
    info.signedDataType === 'float32'
      ? Float32Array
      : info.signedDataType === 'uint32'
        ? Uint32Array
        : Int32Array;
  const chunks: {values: GPUCPUArray; length: number}[] = [];
  for (const chunk of vector.data) {
    const values = new ValueType((chunk.length * info.byteLength) / 4);
    if (chunk.length) {
      const bytes = await chunk.buffer.readAsync(
        chunk.byteOffset,
        (chunk.length - 1) * chunk.byteStride + info.byteLength
      );
      const packed = new Uint8Array(values.buffer);
      for (let row = 0; row < chunk.length; row++)
        packed.set(
          bytes.subarray(row * chunk.byteStride, row * chunk.byteStride + info.byteLength),
          row * info.byteLength
        );
    }
    chunks.push({values, length: chunk.length});
  }
  return {
    format: vector.format as GPUCPUVector['format'],
    length: vector.length,
    chunks,
    pack() {
      const packed = new ValueType(chunks.reduce((total, chunk) => total + chunk.values.length, 0));
      let offset = 0;
      for (const chunk of chunks) {
        packed.set(chunk.values, offset);
        offset += chunk.values.length;
      }
      return packed;
    }
  };
}

function makeCPUVector(format: GPUCPUVector['format'], arrays: readonly GPUCPUArray[]): CPUVector {
  const width = getGPUVectorFormatInfo(format).byteLength;
  return new CPUVector({
    format,
    data: arrays.map(buffer => new CPUData({buffer, format, length: buffer.byteLength / width}))
  });
}
function getCPUView(vector: CPUVector): GPUCPUVector {
  const format = vector.format as GPUCPUVector['format'];
  assert(/^(float32|sint32|uint32)(x[234])?$/.test(format));
  const info = getGPUVectorFormatInfo(format);
  const ValueType =
    info.signedDataType === 'float32'
      ? Float32Array
      : info.signedDataType === 'uint32'
        ? Uint32Array
        : Int32Array;
  const chunks = vector.data.map(chunk => {
    const values = new ValueType(chunk.length * info.components);
    const bytes = new Uint8Array(values.buffer);
    for (let row = 0; row < chunk.length; row++)
      bytes.set(
        new Uint8Array(chunk.buffer, chunk.byteOffset + row * chunk.byteStride, info.byteLength),
        row * info.byteLength
      );
    return {values, length: chunk.length};
  });
  return {
    format,
    length: vector.length,
    chunks,
    pack() {
      const values = new ValueType(vector.length * info.components);
      let offset = 0;
      for (const chunk of chunks) {
        values.set(chunk.values, offset);
        offset += chunk.values.length;
      }
      return values;
    }
  };
}

/** Merge a backend stage report into the enclosing scheduler report. */
async function runStage(
  report: GPUGraphExecutionReport | undefined,
  gpuTiming: boolean | undefined,
  stage: GPUCPUStage,
  supplied: Pick<GPUGraphExecutionBindings, 'inputs'>
) {
  if (!report || !stage.runWithReport) return stage.run(supplied);
  const result = await stage.runWithReport(supplied, {gpuTiming});
  report.commandGraphCompilationCount += result.report.commandGraphCompilationCount;
  report.submissionCount += result.report.submissionCount;
  report.stages.push(...result.report.stages);
  report.transfers.push(...result.report.transfers);
  return result.outputs;
}
