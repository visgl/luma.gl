// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import {NullDevice} from '@luma.gl/core/test-utils';
import {
  GPUGraph,
  type GPUGraphOperation,
  gpuExpression,
  gpuCompact,
  GPUGraphCompiler,
  type GPUGraphOperationLowering,
  type GPUGraphStep,
  type GPUGraphOperationContract,
  GPUData,
  GPUVector
} from '@luma.gl/graph/api';
import {
  GPUGraphDotProduct,
  GPUGraphVectorMADD
} from '../../../src/api/graph/operations/gpu-semantic-vector-operation';
import {GPULoopOperation} from '../../../src/api/graph/operations/gpu-control-flow-operation';
import {GPUGraphScalarLiteral} from '../../../src/api/graph/operations/gpu-semantic-state-operation';
import {GPUGraphScalarOperation} from '../../../src/api/graph/operations/gpu-semantic-scalar-operation';

import {GPUExpressionProgram} from '../../../src/api/graph/compiler/gpu-expression-plan';
import {validateGPUOperationContract} from '../../../src/api/graph/gpu-operation-contract';

function makeOperation(contract: GPUGraphOperationContract): GPUGraphStep {
  return {id: 'custom', type: 'custom', contract};
}

test('loop summaries preserve initial scalar reads and internal initialization', () => {
  const device = new NullDevice({});
  try {
    for (const initializeInside of [false, true]) {
      const graph = new GPUGraph();
      const state = graph.compiler.scalar('state', 'float32');
      const output = graph.compiler.scalar('output', 'float32');
      if (!initializeInside)
        graph.add(new GPUGraphScalarOperation({operation: 'copy', left: state, output}));
      graph.add(
        new GPULoopOperation({
          maximumIterations: 2,
          body: [
            ...(initializeInside ? [new GPUGraphScalarLiteral({output: state, value: 7})] : []),
            new GPUGraphScalarOperation({
              operation: 'add',
              left: state,
              right: state,
              output: state
            })
          ]
        })
      );
      const program = new GPUExpressionProgram(graph, {outputs: ['state']});
      const invocation = program.prepare(device, initializeInside ? {} : {state: 7});
      invocation.destroy();
      if (!initializeInside) expect(() => program.prepare(device, {})).toThrow('binding state');
    }
  } finally {
    device.destroy();
  }
});

test('lowering snapshots retain prototype methods and their receiver', () => {
  const device = new NullDevice({});
  Object.defineProperty(device, 'type', {value: 'webgpu'});
  const lower = vi.fn();
  class CustomLowering implements GPUGraphOperationLowering {
    readonly type = 'custom';
    readonly value = 7;
    lower() {
      lower(this.value);
    }
  }
  try {
    const graph = new GPUGraph();
    graph.add(makeOperation({values: []}));
    new GPUGraphCompiler(device, [new CustomLowering()]).compile(graph);
    expect(lower).toHaveBeenCalledOnce();
    expect(lower).toHaveBeenCalledWith(7);
  } finally {
    device.destroy();
  }
});

test('expressions reject self references after a contract writer', () => {
  const graph = new GPUGraph();
  graph.compiler.vector('output', 'float32');
  graph.add([
    makeOperation({values: [{value: 'output', access: 'write', shape: {length: 1}}]}),
    gpuExpression.configure({output: 'output', expression: 'output + 1'})
  ]);
  expect(() => new GPUExpressionProgram(graph)).toThrow('before it is produced');
});

test('fixed-count loop scalar writes are available to subsequent consumers', () => {
  const device = new NullDevice({});
  const graph = new GPUGraph();
  const intermediate = graph.compiler.scalar('intermediate', 'float32');
  const output = graph.compiler.scalar('output', 'float32');
  graph.add([
    new GPULoopOperation({
      maximumIterations: 1,
      body: new GPULoopOperation({
        maximumIterations: 2,
        body: new GPUGraphScalarLiteral({output: intermediate, value: 7})
      })
    }),
    new GPUGraphScalarOperation({operation: 'copy', left: intermediate, output})
  ]);
  try {
    const program = new GPUExpressionProgram(graph, {outputs: ['intermediate', 'output']});
    const invocation = program.prepare(device, {});
    invocation.destroy();
  } finally {
    device.destroy();
  }
});

test('contracts resolve named and typed references and reject invalid shapes', () => {
  const graph = new GPUGraph();
  const input = graph.compiler.vector('input', 'uint32x2');
  const output = graph.compiler.vector('output', 'uint32x2');
  graph.compiler.scalar('scalar', 'float32');
  expect(() =>
    validateGPUOperationContract(graph, {
      values: [
        {value: input, access: 'read'},
        {value: output, access: 'write', shape: {like: 'input'}}
      ]
    })
  ).not.toThrow();
  for (const contract of [
    {values: [{value: 'missing', access: 'read'}]},
    {values: [{value: 'scalar', access: 'write', shape: {length: 1}}]},
    {values: [{value: input, access: 'read', shape: {length: 1}}]},
    {values: [{value: output, access: 'write', shape: {like: 'scalar'}}]},
    {values: [{value: output, access: 'write', shape: {like: input}}]},
    {values: [{value: output, access: 'write', shape: {length: -1}}]},
    {values: [{value: output, access: 'write', shape: {length: 3, chunkLengths: [1, 1]}}]}
  ] satisfies GPUGraphOperationContract[]) {
    expect(() => validateGPUOperationContract(graph, contract)).toThrow();
  }
  const other = new GPUGraph().compiler.vector('input', 'float32');
  expect(() =>
    validateGPUOperationContract(graph, {values: [{value: other, access: 'read'}]})
  ).toThrow('Incompatible operation reference');
});

test('custom producers participate in ordering and scalar output selection', () => {
  const graph = new GPUGraph();
  graph.compiler.scalar('computed', 'float32');
  graph.compiler.scalar('output', 'float32');
  const producer = makeOperation({values: [{value: 'computed', access: 'write'}]});
  const consumer = gpuExpression.configure({
    output: 'output',
    expression: 'computed * 2'
  });
  graph.add([producer, consumer]);
  const program = new GPUExpressionProgram(graph, {outputs: ['computed', 'output']});
  expect(program.expressions[0].gpuScalarInputs).toEqual(['computed']);
  const reversed = new GPUGraph();
  reversed.compiler.scalar('computed', 'float32');
  reversed.compiler.scalar('output', 'float32');
  reversed.add([consumer, producer]);
  const device = new NullDevice({});
  try {
    const reversedProgram = new GPUExpressionProgram(reversed);
    expect(() => reversedProgram.prepare(device, {})).toThrow('Missing execution binding computed');
    const invocation = reversedProgram.prepare(device, {computed: 3});
    invocation.destroy();
  } finally {
    device.destroy();
  }
});

test('contract dependencies reject a forward read by a custom operation', () => {
  const graph = new GPUGraph();
  graph.compiler.vector('input', 'float32');
  graph.compiler.vector('output', 'float32');
  graph.add([
    makeOperation({values: [{value: 'output', access: 'read'}]}),
    gpuExpression.configure({output: 'output', expression: 'input * 2'})
  ]);
  expect(() => new GPUExpressionProgram(graph)).toThrow(
    'custom: Reads output before it is produced'
  );
});

test('generic vector allocation honors typed formats, fixed shapes and empty chunks', () => {
  const device = new NullDevice({});
  const graph = new GPUGraph();
  graph.compiler.vector('output', 'uint32x2');
  graph.add(
    makeOperation({
      values: [{value: 'output', access: 'write', shape: {length: 3, chunkLengths: [1, 0, 2]}}]
    })
  );
  const program = new GPUExpressionProgram(graph, {outputs: ['output']});
  const invocation = program.prepare(device, {});
  try {
    const result = invocation.finish();
    try {
      expect(result.output.format).toBe('uint32x2');
      expect(result.output.data.map(chunk => chunk.length)).toEqual([1, 0, 2]);
      expect(result.output.data.map(chunk => chunk.rowByteLength)).toEqual([8, 8, 8]);
    } finally {
      result.output.destroy();
    }
  } finally {
    invocation.destroy();
    device.destroy();
  }
});

test('mixed operations preserve expression shapes across invocations and deferred storage', () => {
  const device = new NullDevice({});
  try {
    const graph = new GPUGraph();
    graph.compiler.vector('input', 'float32');
    graph.add(gpuExpression, {output: 'scale', expression: '2.0'});
    graph.add(
      makeOperation({
        values: [{value: 'input', access: 'write', shape: {length: 3, chunkLengths: [1, 0, 2]}}]
      })
    );
    graph.add(gpuExpression, {output: 'scaled', expression: 'scale * input'});
    graph.add(gpuExpression, {output: 'result', expression: 'scaled + input'});
    const program = new GPUExpressionProgram(graph, {outputs: ['result']});
    for (const deferred of [true, false]) {
      const invocation = program.prepare(device, {}, {}, deferred);
      try {
        expect(invocation.transientVectors.has('scaled')).toBe(deferred);
        const {result} = invocation.finish();
        try {
          expect(result.data.map(chunk => chunk.length)).toEqual([1, 0, 2]);
        } finally {
          result.destroy();
        }
      } finally {
        invocation.destroy();
      }
    }
  } finally {
    device.destroy();
  }
});

test('reusing an expression program resolves each new input layout after a failed binding', () => {
  const device = new NullDevice({});
  try {
    const graph = new GPUGraph();
    graph.compiler.vector('input', 'float32');
    graph.add(gpuExpression, {output: 'scaled', expression: 'input * 2'});
    graph.add(gpuExpression, {output: 'result', expression: 'scaled + input'});
    const program = new GPUExpressionProgram(graph, {outputs: ['result']});
    for (const lengths of [[1, 2], [2, 0, 1], [4]]) {
      const input = new GPUVector({
        type: 'data',
        format: 'float32',
        ownsData: true,
        data: lengths.map(
          length =>
            new GPUData({
              format: 'float32',
              length,
              buffer: device.createBuffer({byteLength: Math.max(1, length) * 4})
            })
        )
      });
      try {
        expect(() => program.prepare(device, {})).toThrow('Missing execution binding input');
        const invocation = program.prepare(device, {input}, {}, true);
        try {
          expect(invocation.transientVectors.get('scaled')?.chunkLengths).toEqual(lengths);
          const {result} = invocation.finish();
          try {
            expect(result.data.map(chunk => chunk.length)).toEqual(lengths);
          } finally {
            result.destroy();
          }
        } finally {
          invocation.destroy();
        }
      } finally {
        input.destroy();
      }
    }
  } finally {
    device.destroy();
  }
});

test('expression inputs with equal lengths must share runtime chunk boundaries', () => {
  const device = new NullDevice({});
  try {
    const graph = new GPUGraph();
    graph.compiler.vector('left', 'float32');
    graph.compiler.vector('right', 'float32');
    graph.add(
      makeOperation({
        values: [
          {value: 'left', access: 'write', shape: {length: 3, chunkLengths: [1, 2]}},
          {value: 'right', access: 'write', shape: {length: 3, chunkLengths: [2, 1]}}
        ]
      })
    );
    graph.add(gpuExpression, {output: 'result', expression: 'left + right'});
    const program = new GPUExpressionProgram(graph);
    expect(() => program.prepare(device, {})).toThrow('matching vector chunk boundaries');
  } finally {
    device.destroy();
  }
});

test('contracts enforce declared length and chunk constraints', () => {
  const device = new NullDevice({});
  try {
    for (const props of [{length: 2}, {length: 3, chunkLengths: [3]}]) {
      const graph = new GPUGraph();
      graph.compiler.vector('output', 'float32', props);
      graph.add(
        makeOperation({
          values: [{value: 'output', access: 'write', shape: {length: 3, chunkLengths: [1, 2]}}]
        })
      );
      expect(() => new GPUExpressionProgram(graph).prepare(device, {})).toThrow(
        'constraint failed'
      );
    }
  } finally {
    device.destroy();
  }
});

test('read-write contracts require initialized storage', () => {
  const device = new NullDevice({});
  const graph = new GPUGraph();
  graph.compiler.vector('state', 'uint32', 1);
  graph.add(makeOperation({values: [{value: 'state', access: 'read-write'}]}));
  try {
    expect(() => new GPUExpressionProgram(graph).prepare(device, {})).toThrow('read-write binding');
  } finally {
    device.destroy();
  }
});

test('existing algorithms describe their dependencies and output topology', () => {
  const graph = new GPUGraph();
  const input = graph.compiler.vector('input', 'float32');
  const output = graph.compiler.vector('output', 'float32');
  const scalar = graph.compiler.scalar('scalar', 'float32');
  const dot = new GPUGraphDotProduct({left: input, right: input, output: scalar});
  expect(dot.contract.values.map(use => use.access)).toEqual(['read', 'read', 'write']);
  const madd = new GPUGraphVectorMADD({input, addend: input, scale: scalar, output});
  expect(madd.contract.values.at(-1)?.shape).toEqual({like: input});
});

test('lowering inputs augment core implementations and are snapshotted without mutation', () => {
  const device = new NullDevice({});
  const custom = {type: 'custom', lower: () => {}};
  const lowerings: GPUGraphOperationLowering[] = [custom];
  try {
    const compiler = new GPUGraphCompiler(device, lowerings);
    expect(compiler.lowerings.map(lowering => lowering.type)).toContain('custom');
    expect(compiler.lowerings.map(lowering => lowering.type)).not.toContain('dot-product');
    lowerings.push({type: 'later', lower: () => {}});
    custom.type = 'changed';
    expect(compiler.lowerings.map(lowering => lowering.type)).toContain('custom');
    expect(compiler.lowerings.map(lowering => lowering.type)).not.toContain('later');
    expect(Object.isFrozen(compiler.lowerings)).toBe(true);
    expect(compiler.lowerings.every(Object.isFrozen)).toBe(true);
    expect(() => new GPUGraphCompiler(device, [{type: 'conditional', lower: () => {}}])).toThrow(
      'Duplicate'
    );
    expect(() => new GPUGraphCompiler(device, [custom, custom])).toThrow('Duplicate');
  } finally {
    device.destroy();
  }
});

test('operation-owned lowerings take precedence over compiler extensions with the same name', () => {
  const device = new NullDevice({});
  Object.defineProperty(device, 'type', {value: 'webgpu'});
  Object.defineProperty(device, 'limits', {
    value: {
      ...device.limits,
      maxStorageBufferBindingSize: 1024,
      maxComputeWorkgroupsPerDimension: 65535
    }
  });
  const lower = vi.fn();
  try {
    const compiler = new GPUGraphCompiler(device, [{type: 'dot-product', lower}]);
    const graph = new GPUGraph();
    const input = graph.compiler.vector('input', 'float32', 4);
    const output = graph.compiler.scalar('output', 'float32');
    graph.add(new GPUGraphDotProduct({left: input, right: input, output}));
    const compilation = compiler.compile(graph);
    expect(
      compilation.lowering.decisions.some(
        decision => decision.lowering === 'webgpu-hierarchical-dot'
      )
    ).toBe(true);
    expect(lower).not.toHaveBeenCalled();
  } finally {
    device.destroy();
  }
});

test('feature requirements are checked by reusable and legacy compilation paths', () => {
  const device = new NullDevice({});
  Object.defineProperty(device, 'type', {value: 'webgpu'});
  const features = vi.spyOn(device.features, 'has').mockReturnValue(false);
  const graph = new GPUGraph();
  graph.add(makeOperation({values: [], requiredFeatures: ['timestamp-query']}));
  try {
    expect(() => new GPUExpressionProgram(graph).prepare(device, {})).toThrow(
      'requires timestamp-query'
    );
    const compiler = new GPUGraphCompiler(device, [{type: 'custom', lower: () => {}}]);
    expect(() => compiler.compile(graph)).toThrow('custom requires timestamp-query');
  } finally {
    features.mockRestore();
    device.destroy();
  }
});

test('read-write outputs preserve initialized storage and reject replacement targets', () => {
  const device = new NullDevice({});
  const makeVector = () =>
    new GPUVector({
      type: 'data',
      format: 'uint32',
      ownsData: true,
      data: [
        new GPUData({
          format: 'uint32',
          length: 1,
          buffer: device.createBuffer({data: new Uint32Array([7])})
        })
      ]
    });
  const input = makeVector();
  const replacement = makeVector();
  const graph = new GPUGraph();
  graph.compiler.vector('state', 'uint32', 1);
  graph.add(makeOperation({values: [{value: 'state', access: 'read-write'}]}));
  const program = new GPUExpressionProgram(graph, {outputs: ['state']});
  try {
    expect(() =>
      program.prepare(device, {state: input}, {outputTargets: {state: replacement}})
    ).toThrow('bound storage');
    const invocation = program.prepare(device, {state: input});
    expect(invocation.finish().state).toBe(input);
    expect(input.data[0].buffer.destroyed).toBe(false);
  } finally {
    input.destroy();
    replacement.destroy();
    device.destroy();
  }
});

test('each use of a declarative operation captures its own named ports', () => {
  const graph = new GPUGraph();
  const bindings = {input: 'rows', flags: 'flags', output: 'first', count: 'count1'};
  graph.add(gpuCompact, bindings);
  bindings.output = 'second';
  bindings.count = 'count2';
  graph.add(gpuCompact, bindings);
  const operations = graph.operations.map(operation => {
    if (!('contract' in operation)) throw new Error('Expected a bound semantic operation');
    return {
      id: operation.id,
      writes: operation.contract?.values.filter(use => use.access === 'write').map(use => use.value)
    };
  });
  expect(operations[0].id).not.toBe(operations[1].id);
  expect(operations.map(operation => operation.writes)).toEqual([
    ['first', 'count1'],
    ['second', 'count2']
  ]);
});

test('an expression definition exposes the same resource accesses as its bound step', () => {
  const props = {expression: 'x * scale', output: 'scaled'};
  const accesses = gpuExpression.getContract(props).values;
  expect(accesses).toEqual([
    {value: 'x', access: 'read'},
    {value: 'scale', access: 'read'},
    {value: 'scaled', access: 'write'}
  ]);
  expect(gpuExpression.configure(props).contract.values).toEqual(accesses);
  expect(typeof gpuExpression).toBe('object');
});

test('fixed-port definitions lower at the top level and inside composites and loops', () => {
  const lower = vi.fn();
  const definition = {
    type: 'read-scalar',
    inputs: {input: {type: 'scalar', format: 'uint32'}},
    outputs: {},
    lowerWebGPU: lower
  } as const satisfies GPUGraphOperation;
  const device = new NullDevice({});
  Object.defineProperty(device, 'type', {value: 'webgpu'});
  try {
    const graph = new GPUGraph();
    graph.compiler.scalar('first', 'uint32');
    graph.compiler.scalar('second', 'uint32');
    const bindings = {input: 'first'};
    const body = graph.createScope({id: 'nested'}).add(definition, bindings);
    bindings.input = 'second';
    graph.add(definition, bindings);
    graph.loop({maximumIterations: 2}, body);
    const compilation = new GPUGraphCompiler(device).compile(graph);
    try {
      expect(lower.mock.calls.map(([, ports]) => ports.input)).toEqual([
        'second',
        'first',
        'first'
      ]);
      expect(new Set(lower.mock.calls.map(([, , id]) => id)).size).toBe(3);
      expect(body.id).toBe('nested');
    } finally {
      compilation.graph.destroy();
    }
  } finally {
    device.destroy();
  }
});
