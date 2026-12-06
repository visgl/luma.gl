// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {describe, expect, it} from 'vitest';
import {
  getRequiredWebGPUFeatures,
  getWebGPUOptionalFeatures
} from '../../../../src/webgpu/adapter/webgpu-adapter';

describe('getWebGPUOptionalFeatures', () => {
  it('returns the optional features unchanged without debug props', () => {
    expect(getWebGPUOptionalFeatures({})).toEqual([]);
    expect(getWebGPUOptionalFeatures({optionalFeatures: ['shader-f16']})).toEqual(['shader-f16']);
  });

  it('requests timestamp-query when debugGPUTime is set', () => {
    expect(getWebGPUOptionalFeatures({debugGPUTime: true})).toEqual(['timestamp-query']);
    expect(
      getWebGPUOptionalFeatures({debugGPUTime: true, optionalFeatures: ['shader-f16']})
    ).toEqual(['shader-f16', 'timestamp-query']);
  });

  it('requests timestamp-query when debug is set', () => {
    expect(getWebGPUOptionalFeatures({debug: true})).toEqual(['timestamp-query']);
  });

  it('does not add timestamp-query two times', () => {
    expect(
      getWebGPUOptionalFeatures({debugGPUTime: true, optionalFeatures: ['timestamp-query']})
    ).toEqual(['timestamp-query']);
  });

  it('does not change the optionalFeatures prop', () => {
    const optionalFeatures = ['shader-f16'] as const;
    getWebGPUOptionalFeatures({debugGPUTime: true, optionalFeatures});
    expect(optionalFeatures).toEqual(['shader-f16']);
  });

  it('requires timestamp-query at the core level only when the adapter supports it', () => {
    const withTimestamps = new Set(['timestamp-query']) as unknown as GPUSupportedFeatures;
    const withoutTimestamps = new Set<string>() as unknown as GPUSupportedFeatures;
    const optionalFeatures = getWebGPUOptionalFeatures({debugGPUTime: true});

    expect(getRequiredWebGPUFeatures(withTimestamps, 'core', optionalFeatures)).toEqual([
      'timestamp-query'
    ]);
    expect(getRequiredWebGPUFeatures(withoutTimestamps, 'core', optionalFeatures)).toEqual([]);
  });
});
