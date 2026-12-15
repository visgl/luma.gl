// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it, vi} from 'vitest';
import {NullDevice} from '@luma.gl/core/test-utils';
import {WebGPUDevice} from '../../../src/webgpu/adapter/webgpu-device';
import {getWebGPUFeaturesToRequest} from '../../../src/webgpu/adapter/webgpu-adapter';
import {WebGPURenderPass} from '../../../src/webgpu/adapter/resources/webgpu-render-pass';
import {WebGPUComputePass} from '../../../src/webgpu/adapter/resources/webgpu-compute-pass';
import {WebGPUPipelineLayout} from '../../../src/webgpu/adapter/resources/webgpu-pipeline-layout';

const feature = 'sampling-resource-table';
const experimental = 'chromium-experimental-sampling-resource-table';

it('requests the standard or Chromium name only when supported', () => {
  function request(...names: string[]) {
    return getWebGPUFeaturesToRequest(new Set(names) as GPUSupportedFeatures, {
      requestedFeatureLevel: 'core',
      optionalFeatures: [feature]
    });
  }
  expect(request()).toEqual([]);
  expect(request(experimental)).toEqual([experimental]);
  expect(request(feature, experimental)).toEqual([feature]);
});

it('rejects sampling tables on unsupported devices', () => {
  const device = new NullDevice({});
  try {
    expect(() => device.createResourceTable({size: 8})).toThrow(feature);
    expect(() =>
      WebGPUDevice.prototype.createResourceTable.call(device as unknown as WebGPUDevice, {size: 8})
    ).toThrow(feature);
  } finally {
    device.destroy();
  }
});

it('forwards native slot operations and pass bindings while borrowing entries', () => {
  const nativeTable = {insert: vi.fn(() => 5), update: vi.fn(), remove: vi.fn(), destroy: vi.fn()};
  const handle = {
    createResourceTable: vi.fn(() => nativeTable),
    createPipelineLayout: vi.fn(() => ({}))
  };
  const base = new NullDevice({});
  const sampler = base.createSampler({});
  const adopted = base.createSampler({});
  const managed = base.createSampler({owner: null});
  const owned = base.createSampler({owner: sampler});
  const texture = base.createTexture({width: 1, height: 1});
  const device = Object.assign(base, {
    handle,
    pushErrorScope: vi.fn(),
    popErrorScope: vi.fn(),
    features: new Set([feature])
  }) as unknown as WebGPUDevice;
  const table = WebGPUDevice.prototype.createResourceTable.call(device, {id: 'materials', size: 8});
  const layout = new WebGPUPipelineLayout(device, {
    shaderLayout: {bindings: [], attributes: [], usesResourceTable: true}
  });
  const beginRenderPass = vi.fn(() => ({}));
  const framebuffer = base.createFramebuffer({colorAttachments: [texture]});
  const renderPass = new WebGPURenderPass(device, {framebuffer, resourceTable: table}, {
    beginRenderPass
  } as unknown as GPUCommandEncoder);
  const setResourceTable = vi.fn();
  const pass = new WebGPUComputePass(device, {handle: {setResourceTable}}, {} as GPUCommandEncoder);
  try {
    expect(handle.createResourceTable).toHaveBeenCalledWith({label: 'materials', size: 8});
    expect(handle.createPipelineLayout).toHaveBeenCalledWith(
      expect.objectContaining({usesResourceTable: true})
    );
    expect(beginRenderPass).toHaveBeenCalledWith(
      expect.objectContaining({resourceTable: nativeTable})
    );
    const slot = table.insert(sampler);
    expect(slot).toBe(5);
    expect(nativeTable.insert).toHaveBeenCalledWith(sampler.handle);
    table.update(slot, texture.view);
    expect(nativeTable.update).toHaveBeenCalledWith(5, texture.view.handle);
    pass.setResourceTable(table);
    pass.setResourceTable(null);
    expect(setResourceTable.mock.calls).toEqual([[nativeTable], [null]]);
    table.remove(slot);
    expect(nativeTable.remove).toHaveBeenCalledWith(5);
    expect(sampler.owner).toBeUndefined();
    const adoptedSlot = table.insert(table.adopt(adopted));
    table.update(adoptedSlot, table.adopt(managed));
    table.remove(adoptedSlot);
    expect(adopted.owner).toBe(table);
    expect(adopted.destroyed).toBe(false);
    expect(managed.owner).toBeNull();
    expect(table.adopt(owned).owner).toBe(sampler);
    table.destroy();
    table.destroy();
    expect(adopted.destroyed).toBe(true);
    expect(managed.destroyed).toBe(false);
    expect(owned.destroyed).toBe(false);
    expect(nativeTable.destroy).toHaveBeenCalledTimes(1);
    expect(sampler.destroyed).toBe(false);
    expect(texture.view.destroyed).toBe(false);
  } finally {
    renderPass.destroy();
    framebuffer.destroy();
    pass.destroy();
    layout.destroy();
    table.destroy();
    managed.destroy();
    adopted.destroy();
    sampler.destroy();
    texture.destroy();
    base.destroy();
  }
});
