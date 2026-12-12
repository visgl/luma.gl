// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '@luma.gl/core/api';
import {GPUDataEvaluator} from '@luma.gl/graph/gpgpu';
import {
  GPUGraph,
  GPUVector,
  gpuExpression,
  gpuUpload,
  getGPUVectorFormatInfo
} from '@luma.gl/graph/api';
import {
  gpuGather,
  gpuSegmentMap,
  gpuSequence,
  gpuExtent,
  gpuInterleave
} from '@luma.gl/graph/gpu-primitives';
import {createExpressionEvaluator, type ExpressionInputs} from './expression';

type Column = {name: string};
type Operand = Column | number | number[];

/** Translate the calculator's existing parser into graph declarations. */
export async function evaluateGraphExpression(
  device: Device,
  expression: string,
  inputs: ExpressionInputs
): Promise<{output: GPUDataEvaluator; nodeCount: number; destroy: () => void}> {
  const graph = new GPUGraph();
  let serial = 0;
  const next = () => 'column' + serial++;
  const columns: ExpressionInputs<Column> = {};
  // The Arrow viewer owns host columns. Convert double coordinates and byte ranks once
  // at this explicit upload boundary, before constructing the GPU-only program.
  const uploaded = new Map<GPUDataEvaluator, Column>();
  function upload(input: GPUDataEvaluator): Column {
    const existing = uploaded.get(input);
    if (existing) return existing;
    const value = input.value;
    if (!value) throw new Error('Expected an Arrow host column');
    const output = next();
    if (input.type === 'uint32' && input.size === 6) {
      const coordinates = new Float64Array(value.buffer, value.byteOffset, value.byteLength / 8);
      graph.add(gpuUpload, {output, format: 'float32x3', data: new Float32Array(coordinates)});
    } else if (value instanceof Uint32Array && input.size === 1) {
      graph.add(gpuUpload, {output, format: 'uint32', data: value});
    } else {
      const format = floatFormat(input.size);
      graph.add(gpuUpload, {output, format, data: new Float32Array(value)});
    }
    const column = {name: output};
    uploaded.set(input, column);
    return column;
  }
  function columnFor(input: GPUDataEvaluator): Column {
    // Let the parser discover the required columns before taking any upload snapshots.
    return {
      get name() {
        return upload(input).name;
      }
    };
  }
  for (const [name, input] of Object.entries(inputs)) {
    columns[name] =
      input instanceof GPUDataEvaluator
        ? columnFor(input)
        : {
            kind: 'segmented',
            values: columnFor(input.values),
            startIndices: columnFor(input.startIndices)
          };
  }
  function floatFormat(width: number) {
    const format = ([undefined, 'float32', 'float32x2', 'float32x3', 'float32x4'] as const)[width];
    if (!format) throw new Error('Expected one to four components');
    return format;
  }
  function isLiteral(value: Operand): value is number | number[] {
    return typeof value === 'number' || Array.isArray(value);
  }
  // Row operations require a named vector. Keep a literal as one row on the device.
  function asColumn(value: Operand): Column {
    if (!isLiteral(value)) return value;
    const data = new Float32Array(typeof value === 'number' ? [value] : value);
    const format = floatFormat(data.length);
    const output = next();
    graph.add(gpuUpload, {output, data, format});
    return {name: output};
  }
  function reference(value: Operand): string {
    if (typeof value === 'number') return String(value);
    if (Array.isArray(value))
      return value.length === 1 ? String(value[0]) : `vec${value.length}(${value.join(',')})`;
    return value.name;
  }
  function compute(source: string): Column {
    const output = next();
    graph.add(gpuExpression, {expression: source, output});
    return {name: output};
  }
  function binary(operator: string) {
    return (left: Operand, right: Operand) =>
      compute(`${reference(left)} ${operator} ${reference(right)}`);
  }
  function call(name: string) {
    return (...args: Operand[]) => compute(`${name}(${args.map(reference).join(',')})`);
  }
  const parse = createExpressionEvaluator<Column>(
    {
      add: binary('+'),
      subtract: binary('-'),
      multiply: binary('*'),
      divide: binary('/'),
      abs: call('abs'),
      cos: call('cos'),
      dot: call('dot'),
      equalAll: call('equalAll'),
      exp: call('exp'),
      fround: call('float32'),
      length: call('length'),
      log: call('log'),
      pow: call('pow'),
      select: call('select'),
      sin: call('sin'),
      sqrt: call('sqrt'),
      tan: call('tan'),
      swizzle: (input: Operand, indices: number[]) =>
        compute(asColumn(input).name + '.' + indices.map(index => 'xyzw'[index]).join('')),
      sequence(length: number, start = 0, step = 1) {
        const output = next();
        graph.add(gpuSequence, {output, length, start, step});
        return {name: output};
      },
      gather(indices: Operand, input: Operand) {
        const output = next();
        graph.add(gpuGather, {
          output,
          input: asColumn(input).name,
          indices: compute('uint32(' + asColumn(indices).name + ')').name
        });
        return {name: output};
      },
      interleave(...values: Operand[]) {
        const output = next();
        const names = values.map(value => asColumn(value).name);
        graph.add(gpuInterleave, {
          output,
          inputs: names,
          broadcast: names.filter((_, index) => isLiteral(values[index]))
        });
        return {name: output};
      },
      segmentedMap(starts: Column, length: number) {
        const output = next();
        graph.add(gpuSegmentMap, {output, starts: starts.name, length});
        return {name: output};
      },
      extent(input: Operand) {
        const output = next();
        graph.add(gpuExtent, {output, input: asColumn(input).name});
        return {name: output};
      }
    },
    asColumn,
    (value): value is Column => typeof value === 'object' && value !== null && 'name' in value
  );
  const result = parse(expression, columns);
  const compiled = graph.compile(device, {outputs: [result.name]});
  try {
    const outputs = await compiled.run({});
    const vector = outputs[result.name];
    if (!(vector instanceof GPUVector)) throw new Error('Expected a numeric column');
    try {
      if (vector.data.length !== 1)
        throw new Error('The table viewer requires a single output chunk');
      if (!vector.format) throw new Error('Missing calculator result format');
      const info = getGPUVectorFormatInfo(vector.format);
      const output = new GPUDataEvaluator({
        id: expression,
        buffer: vector.data[0].buffer,
        type: info.signedDataType,
        size: info.byteLength / 4,
        length: vector.length
      });
      return {
        output,
        nodeCount: graph.operationTree.length,
        destroy: () => {
          output.destroy();
          vector.destroy();
          compiled.destroy();
        }
      };
    } catch (error) {
      vector.destroy();
      throw error;
    }
  } catch (error) {
    compiled.destroy();
    throw error;
  }
}
