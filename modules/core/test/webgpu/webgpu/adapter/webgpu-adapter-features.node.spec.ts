// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {describe, expect, it} from 'vitest';
import {getWebGPUFeaturesToRequest} from '../../../../src/webgpu/adapter/webgpu-adapter';

describe('WebGPU debug feature requests', () => {
  const supported = new Set(['timestamp-query', 'shader-f16']) as GPUSupportedFeatures;
  const requestedFeatureLevel = 'core' as const;

  it('leaves optional requests alone without debug', () => {
    expect(getWebGPUFeaturesToRequest(supported, {requestedFeatureLevel})).toEqual([]);
    expect(
      getWebGPUFeaturesToRequest(supported, {
        requestedFeatureLevel,
        optionalFeatures: ['shader-f16']
      })
    ).toEqual(['shader-f16']);
  });

  it('adds timestamps when debug is enabled without modifying optional features', () => {
    const optionalFeatures = ['shader-f16'] as const;
    expect(
      getWebGPUFeaturesToRequest(supported, {requestedFeatureLevel, debug: true, optionalFeatures})
    ).toEqual(['shader-f16', 'timestamp-query']);
    expect(optionalFeatures).toEqual(['shader-f16']);
  });

  it('does not add timestamps when debug is false', () => {
    expect(
      getWebGPUFeaturesToRequest(supported, {
        requestedFeatureLevel,
        debug: false,
        optionalFeatures: ['shader-f16']
      })
    ).toEqual(['shader-f16']);
  });

  it('requests timestamps only once when already explicitly requested', () => {
    expect(
      getWebGPUFeaturesToRequest(supported, {
        requestedFeatureLevel,
        debug: true,
        requiredFeatures: ['timestamp-query'],
        optionalFeatures: ['timestamp-query']
      })
    ).toEqual(['timestamp-query']);
  });

  it('skips optional timestamps when the adapter does not support them', () => {
    const withoutTimestamps = new Set(['shader-f16']) as GPUSupportedFeatures;
    expect(
      getWebGPUFeaturesToRequest(withoutTimestamps, {
        requestedFeatureLevel,
        debug: true,
        optionalFeatures: ['shader-f16']
      })
    ).toEqual(['shader-f16']);
  });
});
