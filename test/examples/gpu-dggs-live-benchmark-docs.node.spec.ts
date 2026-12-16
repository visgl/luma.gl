// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {readFileSync} from 'node:fs';

import {describe, expect, test} from 'vitest';

const documentation = readFileSync(
  new URL('../../docs/packages/graph/gpu-dggs/README.md', import.meta.url),
  'utf8'
);
const benchmarkComponent = readFileSync(
  new URL('../../website/src/components/docs/dggs-cell-projection-benchmark.tsx', import.meta.url),
  'utf8'
);
const packageManifest = readFileSync(
  new URL('../../modules/graph/package.json', import.meta.url),
  'utf8'
);

describe('GPU DGGS documentation', () => {
  test('covers H3 and A5 on one page with a live benchmark', () => {
    expect(documentation).toContain('H3');
    expect(documentation).toContain('A5');
    expect(documentation).toContain('<DGGSCellProjectionBenchmark />');
    expect(documentation).toContain(
      "import {DGGSCellProjectionBenchmark} from '@site/src/components/docs/dggs-cell-projection-benchmark';"
    );
    expect(benchmarkComponent).toContain('runGPUDGGSCellProjectionBenchmark');
    expect(benchmarkComponent).toContain('Live DGGS cell-center projection');
    expect(benchmarkComponent).toContain('Correctness checks');
  });

  test('keeps the reusable primitive and optional benchmark in isolated package entry points', () => {
    expect(packageManifest).toContain('"./gpu-dggs"');
    expect(packageManifest).toContain('"./gpu-dggs/benchmarks"');
    expect(documentation).toContain('GPUDGGSCellProjection');
    expect(documentation).not.toContain('@luma.gl/graph/gpu-dggs/benchmarks');
  });
});
