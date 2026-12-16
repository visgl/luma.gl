// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import * as graphApi from '@luma.gl/graph/api';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import ts from 'typescript';
import {expect, test} from 'vitest';

// Each fragment has its own module scope. Supply only objects introduced in surrounding prose.
const fixtures = `
import type {Device, Texture} from '@luma.gl/core/api';
import type {GPUVector, GPUData, GPUGraphBindings, GPUGraphPredicate} from '@luma.gl/graph/api';
import {GPUGraphCompiler} from '@luma.gl/graph/api';
declare global {
const device: Device;
const graph: import('@luma.gl/graph/api').GPUGraph;
const compiledGraph: import('@luma.gl/graph/api').CompiledGPUGraph<{lengths:typeof values; result:typeof values}>;
const encoder: import('@luma.gl/core/api').CommandEncoder;
const program: import('@luma.gl/graph/api').GPUGraph;
const positions: typeof initialPositions;
const values: GPUVector<'float32'>, samples: typeof values, destinationVector: typeof values;
const batches: typeof values[];
const positionsVector: GPUVector<'float32x3'>;
const initialPositions: GPUVector<'float32x2'>;
const keys: GPUVector<'uint32'>, selection: typeof keys, weights: typeof values;
const sourceTexture: Texture, destinationTexture: Texture;
const bindings: GPUGraphBindings, compiler: GPUGraphCompiler;
const batch0: GPUData<'float32'>, batch1: typeof batch0, inputChunks: (typeof batch0)[];
const keepGoing: GPUGraphPredicate;
function addDownstreamCommands(encoder: import('@luma.gl/core/api').CommandEncoder, result: typeof values): void;
}
`;

test('GPU Graph guides and public examples type-check with strict bindings', () => {
  const config = ts.readConfigFile('tsconfig.type-tests.json', ts.sys.readFile);
  const {options, fileNames} = ts.parseJsonConfigFileContent(config.config, ts.sys, process.cwd(), {
    noEmit: true,
    noUnusedLocals: false,
    skipLibCheck: true
  });
  const sources = new Map<string, string>([[resolve('graph-guide-fixtures.d.ts'), fixtures]]);
  for (const page of [
    '../gpgpu/README',
    'getting-started',
    'gpu-graph',
    'gpu-graph-compilation',
    'gpu-graph-executable',
    'gpu-graph-state',
    'gpu-graph-textures',
    'gpu-graph-values',
    'gpu-graph-cookbook',
    'gpu-control-flow-operation'
  ]) {
    const path = resolve('docs/packages/graph/api', page + '.md');
    // The GPGPU introduction has self-contained examples before the detailed API reference.
    const source = readFileSync(path, 'utf8');
    const text = page === '../gpgpu/README' ? source.split('## Operations')[0] : source;
    const blocks = Array.from(
      text.matchAll(/^```(?:ts|typescript)\n([\s\S]*?)^```/gm),
      match => match[1]
    );
    expect(blocks.length).toBeGreaterThan(0);
    for (const [index, code] of blocks.entries()) {
      let context = `export {};
       import type {GPUGraphStep, GPUGraphOperationContract} from '@luma.gl/graph/api';
       import {GPUGraphCompiler} from '@luma.gl/graph/api';
     `;
      if (page === 'gpu-control-flow-operation' && index < 3) {
        context += "import {GPUGraph,gpuScalarLiteral} from '@luma.gl/graph/api';\n";
        if (index === 1) context += blocks[0];
      }
      if (page === 'gpu-graph' && index === 1) context += blocks[0];
      if (page === 'gpu-graph-textures' && index === 3) context += blocks[2];
      if (code.includes('scope.add(updateEstimate'))
        context +=
          "import {gpuCopy as updateEstimate} from '@luma.gl/graph/api'; declare const props:{input:string; output:string};\n";
      sources.set(path + '.' + (index + 1) + '.ts', context + code);
    }
  }
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile;
  host.readFile = path => sources.get(path) ?? readFile(path);
  const examples = ['run-and-encode', 'declarative-expression', 'color-adjustment'].map(name =>
    resolve('examples/v10/gpu-graph-calculator/src', name + '.ts')
  );
  const roots = [
    ...sources.keys(),
    ...examples,
    resolve('examples/v10/gpu-graph-studio/src/orbits.ts'),
    ...fileNames.filter(path => path.endsWith('gpu-result-selection.node.spec.ts'))
  ];
  const program = ts.createProgram(roots, options, host);
  const diagnostics = roots.flatMap(path => {
    const file = program.getSourceFile(path);
    if (!file) throw new Error(path);
    return [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)];
  });
  expect(ts.formatDiagnostics(diagnostics, host)).toBe('');
}, 60000);

test('the backend support table covers every exported graph operation exactly once', () => {
  const documentation = readFileSync(resolve('docs/packages/graph/api/README.md'), 'utf8');
  const operations = Object.entries(graphApi)
    .filter(
      ([, value]) =>
        typeof value === 'object' &&
        value !== null &&
        'configure' in value &&
        typeof value.configure === 'function'
    )
    .map(([name]) => name);
  const rows = [
    ...documentation.matchAll(
      /^\| \[\x60(\w+)\x60\]\(([^)]+)\) \| (✅|❌|⚠️|🖥️) \| (✅|❌|⚠️|🖥️) \| ([^|]+) \|$/gm
    )
  ];
  expect(rows.map(row => row[1]).sort()).toEqual(operations.sort());
  for (const [, name, link, , webgl] of rows) {
    const [file, anchor] = link.split('#');
    const reference = readFileSync(resolve('docs/packages/graph/api', file), 'utf8');
    if (anchor) expect(reference.toLowerCase().replaceAll(' ', '-')).toContain('##-' + anchor);
    const definition = Reflect.get(graphApi, name);
    if (definition.type === 'cpu') {
      expect(webgl).toBe('🖥️');
    } else {
      expect(webgl !== '❌').toBe(typeof definition.lowerWebGL === 'function');
    }
  }
});
