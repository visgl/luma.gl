// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {describe, expect, it} from 'vitest';
import {GPUCommandGraph, GPUGraphDataView, GPUCommandGraphInspector} from '@luma.gl/graph/api';
import {
  GPUCommandGraph as CoreGPUGraph,
  GPUGraphDataView as CoreGraphDataView
} from '../src/api/graph/commands/gpu-command-graph';
import {GPUCommandGraphInspector as CoreInspector} from '../src/api/graph/diagnostics/gpu-command-graph-inspector';
import {GPUScene} from '../src/api/scene/gpu-scene';
import {GPUVisibilityWorkflow} from '../src/api/scene/gpu-visibility-workflow';
import * as gpgpu from '@luma.gl/graph/gpgpu';
import * as graph from '@luma.gl/graph/api';
import {GPUGraph} from '../src/api/graph/gpu-graph';
import {GPUGraphCompiler} from '../src/api/graph/compiler/gpu-graph-compiler';
import {
  GPUGraphVector,
  GPUGraphTexture,
  GPUGraphTextureViewRef
} from '../src/api/graph/gpu-graph-value';
import {GPUGraphTextureView} from '../src/api/graph/commands/gpu-command-graph';
import {GPUGraphScope} from '../src/api/graph/gpu-graph-scope';
import {gpuCopy} from '../src/api/graph/operations/gpu-transfer-operation';
import {gpuScalarArithmetic} from '../src/api/graph/operations/gpu-semantic-scalar-operation';

describe('GPU Graph package entry points', () => {
  it('keeps graph and evaluator exports separate', () => {
    expect(gpgpu.GPUDataEvaluator).toBeTypeOf('function');
    expect(gpgpu.GPUVectorEvaluator).toBeTypeOf('function');
    expect(gpgpu).not.toHaveProperty('GPUGraph');
    expect(graph).not.toHaveProperty('GPUDataEvaluator');
    expect(graph).not.toHaveProperty('resolveBufferBindingSource');
    expect(graph._resolveBufferBindingSource).toBeTypeOf('function');
  });

  it('shares scheduler, resource handles, and diagnostics across entry points', () => {
    expect(GPUCommandGraph).toBe(CoreGPUGraph);
    expect(GPUGraphDataView).toBe(CoreGraphDataView);
    expect(GPUCommandGraphInspector).toBe(CoreInspector);
  });

  it('exports scene resources and visibility workflows from the graph API', () => {
    expect(graph.GPUScene).toBe(GPUScene);
    expect(graph.GPUVisibilityWorkflow).toBe(GPUVisibilityWorkflow);
  });

  it('keeps domain implementations out of the graph API', () => {
    for (const name of [
      'GPUGraphTraversal',
      'GPUScan',
      'GPUSort',
      'GPULZByteDecompressor',
      'GPUBVH',
      'GPUGridIndex'
    ]) {
      expect(graph).not.toHaveProperty(name);
    }
  });

  it('shares semantic authoring constructors and distinguishes command execution', () => {
    expect(graph.GPUGraph).toBe(GPUGraph);
    expect(graph.GPUGraphCompiler).toBe(GPUGraphCompiler);
    expect(graph.GPUGraphVector).toBe(GPUGraphVector);
    expect(graph.GPUGraphTexture).toBe(GPUGraphTexture);
    expect(graph.GPUGraph).not.toBe(graph.GPUCommandGraph);
    const authoredGraph = new graph.GPUGraph({id: 'authored'});
    expect(authoredGraph.compiler.vector('positions', 'float32', 3)).toBeInstanceOf(
      graph.GPUGraphVector
    );
    expect(authoredGraph.id).toBe('authored');
  });

  it('exports canonical graph resources and operation factories', () => {
    expect(graph.GPUGraphTextureView).toBe(GPUGraphTextureView);
    expect(graph.GPUGraphTextureViewRef).toBe(GPUGraphTextureViewRef);
    expect(graph.gpuCopy).toBe(gpuCopy);
    expect(graph.gpuScalarArithmetic).toBe(gpuScalarArithmetic);
    for (const name of [
      'GraphDataView',
      'GraphVectorView',
      'GraphTextureView',
      'GPUCopyOperation',
      'GPUExpressionOperation',
      'scalarArithmetic'
    ]) {
      expect(graph).not.toHaveProperty(name);
    }
  });

  it('exposes built-in control flow on graph scopes', () => {
    expect(graph.GPUGraphScope).toBe(GPUGraphScope);
    expect(new graph.GPUGraph()).toBeInstanceOf(graph.GPUGraphScope);
    expect(graph).not.toHaveProperty('gpuIf');
    expect(graph).not.toHaveProperty('gpuLoop');
  });

  it('exposes only the current graph authoring API', () => {
    expect(graph).not.toHaveProperty('gpuGraph');
    expect(graph).not.toHaveProperty('GPUGraphGroupAggregation');
    expect(graph.gpuGroupAggregate.configure).toBeTypeOf('function');
  });

  it('keeps optional processing modules out of the authoring API', () => {
    expect('GPUDataFrame' in graph).toBe(false);
    expect('GPUVolume' in graph).toBe(false);
    expect('GPUScan' in graph).toBe(false);
  });
});

it('exposes budgeting and diagnostics as standalone helpers', () => {
  expect(graph.getGPUCommandGraphExecutionPlan).toBeTypeOf('function');
  expect(graph.createGPUCommandGraphExecution).toBeTypeOf('function');
  expect(graph.inspectCompiledGPUGraph).toBeTypeOf('function');
  expect(graph.explainGPUGraph).toBeTypeOf('function');
  expect(graph.runGPUGraphWithReport).toBeTypeOf('function');
  expect(graph.CompiledGPUCommandGraph.prototype).not.toHaveProperty('getExecutionPlan');
  expect(graph.CompiledGPUCommandGraph.prototype).not.toHaveProperty('createExecution');
  expect(graph.CompiledGPUGraph.prototype).not.toHaveProperty('inspect');
  expect(graph.CompiledGPUGraph.prototype).not.toHaveProperty('explain');
  expect(graph.CompiledGPUGraph.prototype).not.toHaveProperty('runWithReport');
});
