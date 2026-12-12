// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, expectTypeOf, test, vi} from 'vitest';
import {NullDevice} from '@luma.gl/core/test-utils';
import type {Device, Texture, TextureView} from '@luma.gl/core/api';
import {
  GPUGraph,
  type GPUGraphOperation,
  type GPUGraphEntry,
  type GPUGraphStep,
  type GPUGraphCommandProducer,
  gpuCompact,
  gpuExpression,
  gpuUpload,
  type GPUGraphOutput,
  type GPUGraphOutputs,
  type GPUGraphResultSelection,
  type CPUVector,
  type GPUVector
} from '@luma.gl/graph/api';

import {GPUSimpleGraph} from '@luma.gl/graph/gpu-simple-graph';
import {GPUExpressionProgram} from '../../../src/api/graph/compiler/gpu-expression-plan';

test('graph entries accept both semantic steps and explicit command producers', () => {
  const graph = new GPUGraph();
  const step: GPUGraphStep = gpuExpression.configure({output: 'result', expression: '1 + 2'});
  const producer: GPUGraphCommandProducer = {getCommandNodes: () => []};
  expectTypeOf<GPUGraphEntry>().toEqualTypeOf<GPUGraphStep | GPUGraphCommandProducer>();
  expectTypeOf<GPUGraphCommandProducer>().not.toExtend<GPUGraphStep>();
  graph.add(step).add(producer);
  expect(graph.operations).toEqual([step, producer]);
});

test('expression chains preserve known lengths and chunk boundaries', () => {
  const layout = {type: 'vector', format: 'float32', length: 3, chunkLengths: [1, 2]} as const;
  const graph = new GPUGraph({inputs: {source: layout}});
  graph.add(gpuExpression, {output: 'mid', expression: 'source + 1'});
  graph.add(gpuExpression, {output: 'result', expression: 'mid * 2'});
  const program = new GPUExpressionProgram(graph, {outputs: {result: layout}});
  expect(program.vectors.find(value => value.id === 'result')).toMatchObject({
    length: 3,
    chunkLengths: [1, 2]
  });
  expect(
    () => new GPUExpressionProgram(graph, {outputs: {result: {...layout, chunkLengths: [2, 1]}}})
  ).toThrow(/result/);
});

test('checked output selection validates resolved results', () => {
  const graph = new GPUGraph();
  graph.addInput('source', {type: 'vector', format: 'float32x2'});
  graph.addInput('image', {type: 'texture', format: 'rgba8unorm'});
  graph.add(gpuExpression, {output: 'lengths', expression: 'length(source)'});
  const lengths = {type: 'vector', format: 'float32'} as const;
  const image = {type: 'texture', format: 'rgba8unorm'} as const;
  expect(new GPUExpressionProgram(graph, {outputs: {lengths, image}}).outputs).toEqual([
    'lengths',
    'image'
  ]);
  expect(new GPUExpressionProgram(graph, {outputs: {}}).outputs).toEqual([]);
  const mismatches: GPUGraphResultSelection[] = [
    {missing: lengths},
    {lengths: {type: 'scalar', format: 'float32'} as const},
    {lengths: {type: 'vector', format: 'uint32'} as const},
    // This dynamic input cannot prove a two-row result at compile time.
    {lengths: {type: 'vector', format: 'float32', length: 2} as const}
  ];
  for (const outputs of mismatches) {
    expect(() => new GPUExpressionProgram(graph, {outputs})).toThrow();
  }
  expect(
    () => new GPUExpressionProgram(graph, {outputs: {lengths}, outputLocations: {missing: 'gpu'}})
  ).toThrow(/missing/);
  expect(
    () => new GPUExpressionProgram(graph, {outputs: {image}, outputLocations: {image: 'cpu'}})
  ).toThrow(/image/);
});

test('graph.add configures definitions with no required arguments and preserves configured steps', () => {
  const graph = new GPUGraph();
  const parameterless = {
    type: 'fixed',
    configure: () => gpuExpression.configure({output: 'fixed', expression: 'input + 1'})
  } satisfies GPUGraphOperation;
  const defaulted = {
    type: 'defaulted',
    configure: (expression = 'input + 2') =>
      gpuExpression.configure({output: 'defaulted', expression})
  } satisfies GPUGraphOperation;
  const bound = gpuExpression.configure({
    output: 'explicit',
    expression: 'input + 3'
  });
  graph.add(parameterless).add(defaulted).add(bound);
  expect(graph.operations.map(operation => 'id' in operation && operation.id)).toEqual([
    parameterless.configure().id,
    defaulted.configure().id,
    bound.id
  ]);
  expect(graph.operations[2]).toBe(bound);
});

// Type-checked by tsconfig.type-tests.json. No device is required to test inference.
export function checkSelectionTypes(graph: GPUGraph | GPUSimpleGraph, device: Device) {
  const compiled = graph.compile(device, {
    outputs: {
      positions: {type: 'vector', format: 'float32x2'},
      count: {type: 'scalar', format: 'uint32'},
      image: {type: 'texture', format: 'rgba8unorm'}
    },
    outputLocations: {count: 'cpu'}
  });
  type Results = Awaited<ReturnType<typeof compiled.run>>;
  expectTypeOf<Results>().toEqualTypeOf<{
    positions: GPUVector<'float32x2'>;
    count: CPUVector<'uint32'>;
    image: Texture | TextureView;
  }>();
}

/** Exercise default inference through the shared public compile, run and createInvocation signatures. */
export function checkUncheckedSelectionTypes(
  graph: GPUGraph | GPUSimpleGraph,
  device: Device,
  names: string[],
  possibleNames: readonly ('positions' | 'image')[],
  name: 'positions' | 'image',
  pattern: `tile-${number}`
) {
  const implicit = graph.compile(device);
  expectTypeOf<Awaited<ReturnType<typeof implicit.run>>>().toEqualTypeOf<GPUGraphOutputs>();
  const dynamic = graph.compile(device, {outputs: names});
  expectTypeOf<Awaited<ReturnType<typeof dynamic.run>>>().toEqualTypeOf<GPUGraphOutputs>();
  const subset = graph.compile(device, {outputs: possibleNames});
  expectTypeOf<Awaited<ReturnType<typeof subset.run>>>().toEqualTypeOf<GPUGraphOutputs>();
  const choice = graph.compile(device, {outputs: [name]});
  expectTypeOf<
    ReturnType<typeof choice.createInvocation>['outputs']
  >().toEqualTypeOf<GPUGraphOutputs>();
  const tile = graph.compile(device, {outputs: [pattern]});
  expectTypeOf<Awaited<ReturnType<typeof tile.run>>>().toEqualTypeOf<GPUGraphOutputs>();
  const named = graph.compile(device, {outputs: ['positions', 'image']});
  type Named = Record<'positions' | 'image', GPUGraphOutput>;
  expectTypeOf<Awaited<ReturnType<typeof named.run>>>().toEqualTypeOf<Named>();
  expectTypeOf<ReturnType<typeof named.createInvocation>['outputs']>().toEqualTypeOf<Named>();
  const empty = graph.compile(device, {outputs: []});
  expectTypeOf<keyof Awaited<ReturnType<typeof empty.run>>>().toBeNever();
  const explicit = graph.compile<{positions: GPUVector<'float32x2'>}>(device, {
    outputs: ['positions']
  });
  expectTypeOf<Awaited<ReturnType<typeof explicit.run>>>().toEqualTypeOf<{
    positions: GPUVector<'float32x2'>;
  }>();
}

test('each compilation captures one operation contract and supports retrying a selection', () => {
  const device = new NullDevice({});
  const graph = new GPUSimpleGraph();
  graph.addInput('value', {type: 'scalar', format: 'float32'});
  const operation = gpuExpression.configure({
    output: 'scaled',
    expression: 'value * 2'
  });
  const contract = vi.spyOn(operation, 'contract', 'get');
  graph.add(operation);
  try {
    expect(() => graph.compile(device, {outputs: ['typo']})).toThrow(/typo/);
    const first = graph.compile(device, {outputs: []});
    try {
      const second = graph.compile(device, {outputs: ['scaled']});
      second.destroy();
      expect(contract).toHaveBeenCalledTimes(3);
    } finally {
      first.destroy();
    }
  } finally {
    contract.mockRestore();
    device.destroy();
  }
});

export function checkTargetTypes(
  graph: GPUGraph | GPUSimpleGraph,
  device: Device,
  vector: GPUVector<'float32'>,
  host: CPUVector<'float32'>,
  texture: Texture
) {
  const compiled = graph.compile(device, {
    outputs: {
      numbers: {type: 'vector', format: 'float32'},
      image: {type: 'texture', format: 'rgba8unorm'}
    }
  });
  compiled.createInvocation({outputTargets: {numbers: vector, image: texture}});
  // @ts-expect-error Output targets use selected names.
  compiled.run({outputTargets: {missing: vector}});
  // @ts-expect-error Textures cannot back numeric results.
  compiled.createInvocation({}, {outputTargets: {numbers: texture}});
  // @ts-expect-error Host storage cannot back a GPU output.
  compiled.run({outputTargets: {numbers: host}});
  const readback = graph.compile(device, {
    outputs: {
      a: {type: 'vector', format: 'float32'},
      b: {type: 'vector', format: 'float32'}
    },
    outputLocations: {b: 'cpu'}
  });
  // @ts-expect-error CPU execution owns all results, including GPU-resident siblings.
  readback.run({outputTargets: {a: vector}});
  graph.compile(device, {
    // @ts-expect-error Texture extents belong to declarations.
    outputs: {
      image: {type: 'texture', format: 'rgba8unorm', extent: {width: 2, height: 2}}
    }
  });
  graph.compile(device, {
    outputs: {image: {type: 'texture', format: 'rgba8unorm'}},
    // @ts-expect-error Texture readback is unsupported.
    outputLocations: {image: 'cpu'}
  });
}

/** Compile-only assertions for the two-argument authoring form. */
export function checkCompactionBindingTypes(graph: GPUGraph) {
  graph.add(gpuCompact, {input: 'rows', flags: 'mask', output: 'selected', count: 'length'});
  const scope = graph.createScope();
  scope.add(gpuCompact, {input: 'rows', flags: 'mask', output: 'rowsOut', count: 'length'});
  // @ts-expect-error A nested step requires every output port.
  scope.add(gpuCompact, {input: 'rows', flags: 'mask', output: 'rowsOut'});
  // @ts-expect-error Configured definitions require their declared props.
  scope.add(gpuExpression, {});
  // @ts-expect-error count is a required output port
  graph.add(gpuCompact, {input: 'rows', flags: 'mask', output: 'selected'});
  // @ts-expect-error mask is a value name, while flags is the port name
  graph.add(gpuCompact, {input: 'rows', mask: 'mask', output: 'selected', count: 'length'});
  // @ts-expect-error a definition requires bindings
  graph.add(gpuCompact);
}

export function checkConfiguredOperationTypes(graph: GPUGraph) {
  graph.add(gpuExpression, {expression: 'x + 1', output: 'y'});
  graph.add(
    graph.createScope({id: 'double'}).add(gpuExpression, {expression: 'y * 2', output: 'z'})
  );
  // @ts-expect-error Operation exports are definition objects.
  gpuExpression({expression: 'x', output: 'y'});
  // @ts-expect-error Plain factories are not graph definitions.
  graph.add((output: string) => output, 'y');
  // @ts-expect-error Upload requires data.
  graph.add(gpuUpload, {output: 'x', format: 'float32'});
  // @ts-expect-error The definition requires its configuration.
  graph.add(gpuExpression);
  // @ts-expect-error Expression props do not take an extra argument.
  graph.add(gpuExpression, {expression: 'x + 1', output: 'y'}, {});
}

export function checkFixedSchema(
  device: Device,
  values: GPUVector<'float32'>,
  wrong: GPUVector<'uint32'>,
  host: CPUVector<'float32'>,
  image: Texture
) {
  const graph = new GPUGraph({
    inputs: {
      values: {type: 'vector', format: 'float32'},
      scale: {type: 'scalar', format: 'float32'}
    }
  });
  graph.add(gpuExpression, {output: 'result', expression: 'values * scale'});
  const compiled = graph.compile(device, {outputs: {result: {type: 'vector', format: 'float32'}}});
  // @ts-expect-error Constructor schemas cannot silently grow after inference.
  graph.addInput('offset', {type: 'scalar', format: 'float32'});
  graph.compile(device, {
    outputs: ['result'],
    // @ts-expect-error Location keys must be selected.
    outputLocations: {other: 'cpu'}
  });
  const inputs = {values, scale: 2};
  compiled.run({inputs, outputTargets: {result: values}});
  compiled.runWithReport({inputs: {values: host, scale: 2}});
  compiled.createInvocation({inputs});
  const executable = compiled.instantiate({inputs});
  const persistent: GPUVector<'float32'> = executable.outputs.result;
  executable.update({scale: 2});
  executable.rebind({inputs: {values}, outputTargets: {result: persistent}});
  // @ts-expect-error Host inputs must be scalar numbers.
  executable.update({scale: '2'});
  // @ts-expect-error Misspelled parameter.
  executable.execute({scle: 2});
  // @ts-expect-error Vectors require a resource update.
  executable.update({values: 2});
  // @ts-expect-error Cannot rebind an incompatible format.
  executable.rebind({inputs: {values: wrong}});
  // @ts-expect-error Cannot bind a scalar through the resource API.
  executable.rebind({inputs: {scale: values}});
  // @ts-expect-error A persistent instance cannot borrow CPU storage.
  compiled.instantiate({inputs: {values: host, scale: 2}});
  // @ts-expect-error Structured bindings are required.
  compiled.run(inputs);
  // @ts-expect-error Unknown input.
  compiled.run({inputs: {...inputs, extra: values}});
  // @ts-expect-error Missing scalar.
  compiled.runWithReport({inputs: {values}});
  // @ts-expect-error Scalar values must be numbers.
  compiled.createInvocation({inputs: {values, scale: '2'}});
  // @ts-expect-error Wrong format.
  compiled.run({inputs: {values: wrong, scale: 2}});
  // @ts-expect-error CPU input requires async execution.
  compiled.createInvocation({inputs: {values: host, scale: 2}});
  // @ts-expect-error Target format must match.
  compiled.run({inputs, outputTargets: {result: wrong}});
  const stateful = new GPUGraph({
    inputs: {image: {type: 'texture', format: 'rgba8unorm'}},
    state: {positions: {type: 'vector', format: 'float32'}}
  }).compile(device);
  const instance = stateful.createState({positions: values});
  expectTypeOf(instance.values.positions).toEqualTypeOf<GPUVector<'float32'>>();
  // @ts-expect-error Reset must match the state format.
  instance.reset({positions: wrong});
  const layout = {type: 'vector', format: 'float32', length: 3} as const;
  const shaped = new GPUGraph({inputs: {source: layout}});
  const selected = shaped
    .compile(device, {outputs: ['source']})
    .createInvocation({inputs: {source: values}});
  expectTypeOf(selected.outputs.source.length).toEqualTypeOf<3>();
  shaped.add(gpuExpression, {expression: 'source * 2', output: 'twice'});
  const result = shaped
    .compile(device, {outputs: {twice: layout}})
    .instantiate({inputs: {source: values}, outputTargets: {twice: values}});
  expectTypeOf(result.outputs.twice.length).toEqualTypeOf<3>();
  stateful.createInvocation({inputs: {image}, state: {positions: values}});
  // @ts-expect-error State is required.
  stateful.run({inputs: {image}});
  // @ts-expect-error State format must match.
  stateful.createState({positions: wrong});
  // @ts-expect-error A vector cannot bind a texture.
  stateful.run({inputs: {image: values}, state: {positions: values}});
}
