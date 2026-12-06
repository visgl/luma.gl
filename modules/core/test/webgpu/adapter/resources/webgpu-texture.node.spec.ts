// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Stats} from 'probe.gl/stats';
import {textureFormatDecoder, type Buffer, type TextureWriteOptions} from '@luma.gl/core/api';
import {describe, expect, test, vi} from 'vitest';
import type {WebGPUDevice} from '../../../../src/webgpu/adapter/webgpu-device';
import {WebGPUTexture} from '../../../../src/webgpu/adapter/resources/webgpu-texture';
import {WebGPUTextureView} from '../../../../src/webgpu/adapter/resources/webgpu-texture-view';

test('passes texture view swizzles to new and reinitialized WebGPU views', () => {
  const device = makeMockWebGPUDevice();
  const handle = makeMockGPUTexture();
  const texture = new WebGPUTexture(device, {handle, width: handle.width, height: handle.height});
  const view = texture.createView({swizzle: 'rrr1', mipLevelCount: 1, arrayLayerCount: 1});
  const replacementHandle = makeMockGPUTexture();
  const replacement = new WebGPUTexture(device, {handle: replacementHandle, width: 8, height: 4});

  try {
    expect(handle.createView).toHaveBeenLastCalledWith(expect.objectContaining({swizzle: 'rrr1'}));
    expect(view).toBeInstanceOf(WebGPUTextureView);
    view._reinitialize(replacement);
    expect(replacementHandle.createView).toHaveBeenLastCalledWith(
      expect.objectContaining({swizzle: 'rrr1'})
    );
  } finally {
    view.destroy();
    replacement.destroy();
    texture.destroy();
  }
});

describe('borrowed WebGPU textures', () => {
  test('never modifies opaque borrowed texture labels or destroys their handles', () => {
    const device = makeMockWebGPUDevice();
    const handle = makeMockGPUTexture({readOnlyLabel: true});
    const texture = new WebGPUTexture(device, {
      id: 'xr-compositor-color',
      handle,
      width: handle.width,
      height: handle.height,
      _isHandleBorrowed: true
    });

    expect(texture.isHandleBorrowed).toBe(true);
    expect(texture.handle).toBe(handle);
    expect(handle.label).toBe('');
    expect(handle.createView).toHaveBeenCalledOnce();

    texture.destroy();

    expect(handle.destroy).not.toHaveBeenCalled();
  });

  test('preserves existing labels and fills unlabeled ordinary supplied handles', () => {
    const device = makeMockWebGPUDevice();
    const unlabeledHandle = makeMockGPUTexture();
    const labeledHandle = makeMockGPUTexture({label: 'application-owned'});
    const unlabeledTexture = new WebGPUTexture(device, {
      id: 'generated-label',
      handle: unlabeledHandle,
      width: unlabeledHandle.width,
      height: unlabeledHandle.height
    });
    const labeledTexture = new WebGPUTexture(device, {
      id: 'replacement-label',
      handle: labeledHandle,
      width: labeledHandle.width,
      height: labeledHandle.height
    });

    expect(unlabeledHandle.label).toBe('generated-label');
    expect(labeledHandle.label).toBe('application-owned');

    unlabeledTexture.destroy();
    labeledTexture.destroy();
  });

  test('does not mutate a borrowed handle when updating an existing texture wrapper', () => {
    const device = makeMockWebGPUDevice();
    const initialHandle = makeMockGPUTexture({readOnlyLabel: true});
    const nextHandle = makeMockGPUTexture({readOnlyLabel: true});
    const texture = new WebGPUTexture(device, {
      id: 'xr-compositor-swapchain',
      handle: initialHandle,
      width: initialHandle.width,
      height: initialHandle.height,
      _isHandleBorrowed: true
    });

    texture._reinitialize(nextHandle);

    expect(texture.handle).toBe(nextHandle);
    expect(nextHandle.label).toBe('');
    expect(nextHandle.createView).toHaveBeenCalledOnce();

    texture.destroy();

    expect(initialHandle.destroy).not.toHaveBeenCalled();
    expect(nextHandle.destroy).not.toHaveBeenCalled();
  });

  test('continues labeling ordinary replacement texture handles', () => {
    const device = makeMockWebGPUDevice();
    const initialHandle = makeMockGPUTexture();
    const nextHandle = makeMockGPUTexture();
    const texture = new WebGPUTexture(device, {
      id: 'ordinary-swapchain',
      handle: initialHandle,
      width: initialHandle.width,
      height: initialHandle.height
    });

    texture._reinitialize(nextHandle);

    expect(initialHandle.label).toBe('ordinary-swapchain');
    expect(nextHandle.label).toBe('ordinary-swapchain');

    texture.destroy();
  });
});

function makeMockWebGPUDevice(): WebGPUDevice {
  const statisticsByName = new Map<string, Stats>();

  return {
    type: 'webgpu',
    userData: {},
    statsManager: {
      getStats(name: string): Stats {
        let statistics = statisticsByName.get(name);
        if (!statistics) {
          statistics = new Stats({id: name});
          statisticsByName.set(name, statistics);
        }
        return statistics;
      }
    },
    incrementTimestamp: () => 1,
    isExternalImage: () => false,
    getDefaultSampler: () => ({}),
    pushErrorScope: () => {},
    popErrorScope: () => {}
  } as unknown as WebGPUDevice;
}

function makeMockGPUTexture(options: {label?: string; readOnlyLabel?: boolean} = {}): GPUTexture {
  const handle = {
    label: options.label ?? '',
    width: 8,
    height: 4,
    createView: vi.fn(() => ({label: ''})),
    destroy: vi.fn()
  };

  if (options.readOnlyLabel) {
    Object.defineProperty(handle, 'label', {writable: false});
  }

  return handle as unknown as GPUTexture;
}

test.each([
  'data',
  'buffer'
] as const)('%s uploads reuse scratch options across nested and failed calls', method => {
  const device = makeMockWebGPUDevice();
  const writeTexture = vi.fn();
  const copyBufferToTexture = vi.fn();
  Object.assign(device, {
    handle: {
      queue: {writeTexture, submit: vi.fn()},
      createCommandEncoder: () => ({copyBufferToTexture, finish: () => ({})})
    },
    getTextureFormatInfo: () => ({bytesPerPixel: 4})
  });
  const texture = new WebGPUTexture(device, {handle: makeMockGPUTexture(), width: 4, height: 4});
  const normalize = vi.spyOn(texture, '_normalizeTextureWriteOptions');
  const data = new Uint8Array(64);
  const buffer = {handle: {}} as Buffer;
  const upload = method === 'data' ? writeTexture : copyBufferToTexture;
  const write = (options?: TextureWriteOptions) =>
    method === 'data' ? texture.writeData(data, options) : texture.writeBuffer(buffer, options);
  try {
    upload.mockImplementationOnce(() =>
      method === 'data'
        ? texture.writeBuffer(buffer, {width: 1, height: 1})
        : texture.writeData(data, {width: 1, height: 1})
    );
    write({width: 2, height: 2});
    const outer = normalize.mock.results[0].value;
    const inner = normalize.mock.results[1].value;
    expect(outer).not.toBe(inner);
    expect(outer.width).toBe(2);
    expect(inner.width).toBe(1);
    write({width: 3, height: 1});
    expect(normalize.mock.results[2].value).toBe(outer);
    upload.mockImplementationOnce(() => {
      throw new Error('upload failed');
    });
    expect(() => write()).toThrow('upload failed');
    write({width: 1, height: 1});
    expect(normalize.mock.results[4].value).toBe(outer);
    expect(() => write({bytesPerRow: 1})).toThrow('bytesPerRow');
    write({width: 1, height: 1});
    expect(normalize.mock.results[6].value).toBe(outer);
  } finally {
    texture.destroy();
  }
});

test('compressed uploads submit padded extents and block row strides', () => {
  const device = makeMockWebGPUDevice();
  const writeTexture = vi.fn();
  const copyBufferToTexture = vi.fn();
  Object.assign(device, {
    handle: {
      queue: {writeTexture, submit: vi.fn()},
      createCommandEncoder: () => ({copyBufferToTexture, finish: () => ({})})
    },
    getTextureFormatInfo: textureFormatDecoder.getInfo.bind(textureFormatDecoder)
  });
  const texture = new WebGPUTexture(device, {
    handle: makeMockGPUTexture(),
    format: 'bc1-rgba-unorm',
    width: 8,
    height: 4,
    mipLevels: 4
  });

  try {
    const data = new Uint8Array(8);
    texture.writeData(data, {mipLevel: 3, rowsPerImage: 1});
    expect(writeTexture).toHaveBeenCalledWith(
      expect.objectContaining({mipLevel: 3}),
      data,
      {offset: 0, bytesPerRow: 8, rowsPerImage: 1},
      {width: 4, height: 4, depthOrArrayLayers: 1}
    );

    texture.writeBuffer({handle: {}} as Buffer, {mipLevel: 3});
    expect(copyBufferToTexture).toHaveBeenCalledWith(
      expect.objectContaining({bytesPerRow: 256, rowsPerImage: 1}),
      expect.objectContaining({mipLevel: 3}),
      {width: 4, height: 4, depthOrArrayLayers: 1}
    );
  } finally {
    texture.destroy();
  }
});
