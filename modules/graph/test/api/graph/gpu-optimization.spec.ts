// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  inspectCompiledGPUGraph,
  runGPUGraphWithReport,
  explainGPUGraph,
  traceGPUGraphOperation,
  GPUGraph,
  gpuExpression,
  gpuRender,
  GPUVector,
  GPUData,
  CPUVector
} from '@luma.gl/graph/api';
import {expect, test} from 'vitest';
import {getWebGLTestDevice, getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import {Buffer, type Device} from '@luma.gl/core/api';

/** Distinct buffers let a hit exercise real input replacement. */
function makeInput(device: Device, length: number, value: number) {
  return new GPUVector({
    type: 'data',
    format: 'float32',
    name: 'rows',
    ownsData: true,
    data: [
      new GPUData({
        format: 'float32',
        length,
        buffer: device.createBuffer({
          usage: Buffer.VERTEX | Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST,
          data: new Float32Array(length).fill(value)
        })
      })
    ]
  });
}

/** A chain with two private intermediate results. */
function makeProgram() {
  const graph = new GPUGraph();
  graph.addInput('rows', {type: 'vector', format: 'float32'});
  graph.addInput('scale', {type: 'scalar', format: 'float32'});
  graph.add(gpuExpression, {id: 'double', output: 'middle', expression: 'rows * scale'});
  graph.add(gpuExpression, {id: 'increment', output: 'next', expression: 'middle + 1'});
  graph.add(gpuExpression, {id: 'halve', output: 'result', expression: 'next * 0.5'});
  return graph;
}

test('fusion eliminates scratch and dispatches while selected outputs remain observable', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const rows = makeInput(device, 128, 3);
  try {
    for (const fuseExpressions of [false, true]) {
      for (const pin of [false, true]) {
        const compiled = makeProgram().compile<Record<string, GPUVector>>(device, {
          outputs: pin ? ['middle', 'result'] : ['result'],
          fuseExpressions
        });
        try {
          const {outputs, report} = await runGPUGraphWithReport(compiled, {
            inputs: {rows, scale: 2}
          });
          try {
            const stage = report.stages[0];
            if (stage.location !== 'gpu') throw new Error('Expected GPU execution');
            expect(stage.lowering.nodes.filter(node => node.nodeType === 'compute')).toHaveLength(
              fuseExpressions ? (pin ? 2 : 1) : 3
            );
            expect(stage.fusion?.filter(pair => pair.fused)).toHaveLength(
              fuseExpressions ? (pin ? 1 : 2) : 0
            );
            const trace = traceGPUGraphOperation(stage, 'double');
            expect(trace.target).toBe(fuseExpressions && !pin ? 'halve' : 'double');
            expect(trace.commands.some(node => node.nodeType === 'compute')).toBe(true);
            expect(explainGPUGraph(stage)).toContain(trace.commands[0].nodeId);
            expect(explainGPUGraph(report)).toContain('Observed');
            if (pin && fuseExpressions)
              expect(explainGPUGraph(report)).toMatch(/Separate.*selected/);
            if (pin && fuseExpressions) expect(stage.fusion?.[0].reason).toMatch(/selected/);
            const bytes = await outputs['result'].data[0].buffer.readAsync(0, 4);
            expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(3.5);
            const intervals = stage.memory.resourceLifetimes!;
            expect(intervals.some(resource => resource.id === 'middle')).toBe(
              pin || !fuseExpressions
            );
            expect(intervals.some(resource => resource.id === 'next')).toBe(!fuseExpressions);
            const live = stage.memory.nodeOrder.map((_, index) =>
              intervals
                .filter(
                  range => range.allocation && range.firstUse <= index && index <= range.lastUse
                )
                .reduce((total, range) => total + range.byteLength, 0)
            );
            expect(stage.memory.peakLiveTransientBytes).toBe(Math.max(...live));
          } finally {
            for (const value of Object.values(outputs)) value.destroy();
          }
        } finally {
          compiled.destroy();
        }
      }
    }
  } finally {
    rows.destroy();
  }
});

test('bounded idle cache respects recency, disabled reuse and explicit eviction', async ({
  skip
}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  for (const maxCachedExecutables of [0, 2]) {
    const compiled = makeProgram().compile<Record<string, GPUVector>>(device, {
      outputs: ['result'],
      fuseExpressions: true,
      maxCachedExecutables
    });
    try {
      for (const [index, length] of [4, 8, 4, 12, 8, 8].entries()) {
        if (index === 5) compiled.clearCache();
        const rows = makeInput(device, length, index);
        try {
          const {outputs, report} = await runGPUGraphWithReport(compiled, {
            inputs: {rows, scale: index + 1}
          });
          try {
            const stage = report.stages[0];
            if (stage.location !== 'gpu') throw new Error('Expected GPU stage');
            expect(stage.cacheStatus).toBe(
              maxCachedExecutables === 0
                ? 'bypass'
                : index === 2
                  ? 'hit'
                  : index === 0 || index === 5
                    ? 'miss'
                    : 'layout-change'
            );
            expect(stage.cacheReason).toBeTruthy();
            const bytes = await outputs['result'].data[0].buffer.readAsync(0, 4);
            expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(
              (index * (index + 1) + 1) * 0.5
            );
          } finally {
            outputs['result'].destroy();
          }
        } finally {
          rows.destroy();
        }
      }
      expect(inspectCompiledGPUGraph(compiled).cache).toMatchObject(
        maxCachedExecutables === 0
          ? {capacity: 0, bypasses: 6, idle: 0, capacityEvictions: 0}
          : {capacity: 2, hits: 1, misses: 5, idle: 1, capacityEvictions: 2}
      );
    } finally {
      compiled.destroy();
    }
  }
});

test('CPU result keeps a single terminal readback with fusion', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const rows = makeInput(device, 8, 4);
  const compiled = makeProgram().compile<Record<string, CPUVector>>(device, {
    outputs: ['result'],
    outputLocations: {result: 'cpu'},
    fuseExpressions: true
  });
  try {
    const {outputs, report} = await runGPUGraphWithReport(compiled, {inputs: {rows, scale: 3}});
    expect(report.cpuReadbackCount).toBe(1);
    expect(
      report.stages
        .flatMap(stage => (stage.location === 'gpu' ? (stage.fusion ?? []) : []))
        .filter(pair => pair.fused)
    ).toHaveLength(2);
    expect(new Float32Array(outputs['result'].data[0].buffer)[0]).toBe(6.5);
  } finally {
    rows.destroy();
    compiled.destroy();
  }
});

test('fusion preserves repeated reads and fan-out', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  for (const fanOut of [false, true]) {
    const graph = new GPUGraph();
    graph.addInput('rows', {type: 'vector', format: 'float32'});
    graph.add(gpuExpression, {output: 'first', expression: 'rows * 2'});
    graph.add(gpuExpression, {
      output: 'second',
      expression: fanOut ? 'first + 1' : 'first * first'
    });
    if (fanOut) graph.add(gpuExpression, {output: 'third', expression: 'first + 3'});
    const compiled = graph.compile(device, {fuseExpressions: true});
    try {
      expect(inspectCompiledGPUGraph(compiled).fusion?.[0]).toMatchObject({
        fused: false,
        reason: fanOut ? 'Multiple consumers' : 'Repeated reference'
      });
    } finally {
      compiled.destroy();
    }
  }
});

for (const [backend, getDevice] of [
  ['webgl', getWebGLTestDevice],
  ['webgpu', getWebGPUTestDevice]
] as const) {
  test(
    backend + ' drops unused branches and shares equivalent private expressions',
    async ({skip}) => {
      const device = await getDevice();
      if (!device) return skip();
      const graph = new GPUGraph({inputs: {rows: {type: 'vector', format: 'float32'}}});
      for (const [output, expression] of [
        ['first', 'rows * 2'],
        ['unused', 'rows + 1'],
        ['discard', 'unused + 3'],
        ['second', 'rows*2'],
        ['result', 'first + second']
      ])
        graph.add(gpuExpression, {id: output, output, expression});
      const rows = makeInput(device, 16, 3);
      try {
        for (const fuseExpressions of [false, true]) {
          const compiled = graph.compile<Record<string, GPUVector>>(device, {
            outputs: ['result'],
            fuseExpressions
          });
          try {
            expect(inspectCompiledGPUGraph(compiled).optimizations).toEqual([
              'Unused result · discard',
              'Unused result · unused',
              'Shared result · second → first'
            ]);
            const {outputs, report} = await runGPUGraphWithReport(compiled, {inputs: {rows}});
            try {
              const stage = report.stages[0];
              if (stage.location !== 'gpu') throw new Error('Expected GPU execution');
              const shared = traceGPUGraphOperation(stage, 'second');
              expect(shared.commands).toEqual(traceGPUGraphOperation(stage, 'first').commands);
              expect(shared.commands.length).toBeGreaterThan(0);
              expect(shared.lifetimes?.length).toBeGreaterThan(0);
              expect(traceGPUGraphOperation(stage, 'unused').eliminated).toEqual([
                {operationId: 'unused'}
              ]);
              expect(explainGPUGraph(report)).toContain('Shared second → first');
              expect(stage.memory.resourceLifetimes?.map(resource => resource.id)).not.toEqual(
                expect.arrayContaining(['second'])
              );
              const bytes = await outputs['result'].data[0].buffer.readAsync();
              expect(Array.from(new Float32Array(bytes.buffer, bytes.byteOffset, 16))).toEqual(
                Array(16).fill(12)
              );
            } finally {
              outputs['result'].destroy();
            }
          } finally {
            compiled.destroy();
          }
        }
      } finally {
        rows.destroy();
      }
    }
  );

  test(backend + ' finishes independent branches before opening more scratch', async ({skip}) => {
    const device = await getDevice();
    if (!device) return skip();
    const graph = new GPUGraph({inputs: {rows: {type: 'vector', format: 'float32'}}});
    for (const [output, expression] of [
      ['first', 'rows * 2'],
      ['second', 'rows + 1'],
      ['left', 'first + 3'],
      ['right', 'second * 4']
    ])
      graph.add(gpuExpression, {id: output, output, expression});
    const compiled = graph.compile<Record<string, GPUVector>>(device, {outputs: ['left', 'right']});
    const rows = makeInput(device, 16, 3);
    try {
      expect(explainGPUGraph(inspectCompiledGPUGraph(compiled))).toContain(
        'first → left → second → right'
      );
      const outputs = await compiled.run({inputs: {rows}});
      try {
        for (const [name, expected] of [
          ['left', 9],
          ['right', 16]
        ] as const) {
          const bytes = await outputs[name].data[0].buffer.readAsync();
          expect(new Float32Array(bytes.buffer, bytes.byteOffset, 1)[0]).toBe(expected);
        }
      } finally {
        outputs['left'].destroy();
        outputs['right'].destroy();
      }
    } finally {
      compiled.destroy();
      rows.destroy();
    }
  });
}

test('a vector consumed only inside a fixed loop stays live', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  const graph = makeProgram();
  let resolvedInput = false;
  graph.loop({maximumIterations: 2}, body =>
    body.add(gpuRender, {
      id: 'draw',
      vectors: ['next'],
      createNodes: (_resources, vectors) => {
        resolvedInput = Boolean(vectors['next']);
        return [];
      }
    })
  );
  const compiled = graph.compile<{middle: GPUVector}>(device, {outputs: ['middle']});
  const rows = makeInput(device, 16, 3);
  try {
    const outputs = await compiled.run({inputs: {rows, scale: 2}});
    outputs.middle.destroy();
    expect(resolvedInput).toBe(true);
    expect(inspectCompiledGPUGraph(compiled).optimizations).toBeUndefined();
  } finally {
    compiled.destroy();
    rows.destroy();
  }
});

test('a render callback remains observable alongside a dead expression', async ({skip}) => {
  const device = await getWebGPUTestDevice();
  if (!device) return skip();
  let calls = 0;
  const graph = makeProgram();
  graph.add(gpuRender, {
    id: 'present',
    createNodes: () => {
      calls++;
      return [];
    }
  });
  const compiled = graph.compile<Record<string, GPUVector>>(device, {outputs: ['middle']});
  const rows = makeInput(device, 16, 3);
  try {
    expect(inspectCompiledGPUGraph(compiled).optimizations).toEqual([
      'Unused result · halve',
      'Unused result · increment'
    ]);
    const outputs = await compiled.run({inputs: {rows, scale: 2}});
    outputs['middle'].destroy();
    expect(calls).toBe(1);
  } finally {
    compiled.destroy();
    rows.destroy();
  }
});
