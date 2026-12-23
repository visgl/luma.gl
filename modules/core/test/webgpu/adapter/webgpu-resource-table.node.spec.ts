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

/** Portable device feature name. */
const feature = 'sampling-resource-table';
/** Native Chromium feature name. */
const experimental = 'chromium-experimental-sampling-resource-table';

/** Resolve the optional feature against a simulated adapter feature set. */
function requestSamplingFeatures(...names: string[]) {
  return getWebGPUFeaturesToRequest(new Set(names) as GPUSupportedFeatures, {
    requestedFeatureLevel: 'core',
    optionalFeatures: [feature]
  });
}

it('requests the standard or Chromium name only when supported', () => {
  expect(requestSamplingFeatures()).toEqual([]);
  expect(requestSamplingFeatures(experimental)).toEqual([experimental]);
  expect(requestSamplingFeatures(feature, experimental)).toEqual([feature]);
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
    features: new Set<string>(),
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
    table.update(2, texture.view);
    expect(nativeTable.update).toHaveBeenCalledWith(2, texture.view.handle);
    expect(table.supportsCompute).toBe(true);
    pass.setResourceTable(table);
    pass.setResourceTable(null);
    expect(setResourceTable.mock.calls).toEqual([[nativeTable], [null]]);
    handle.features.add(experimental);
    Object.assign(device.info, {gpuArchitecture: 'metal-3'});
    expect(table.supportsCompute).toBe(false);
    expect(() => pass.setResourceTable(table)).toThrow();
    expect(setResourceTable).toHaveBeenCalledTimes(2);
    table.remove(slot);
    expect(nativeTable.remove).toHaveBeenCalledWith(5);
    expect(sampler.owner).toBeUndefined();
    const adoptedSlot = table.insert(table.adopt(adopted));
    table.update(3, table.adopt(managed));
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

it('initializes sparse borrowed slots by index and releases partial tables on failure', () => {
  const base = new NullDevice({});
  const sampler = base.createSampler({});
  const texture = base.createTexture({width: 1, height: 1});
  const slots = {0: texture.view, 2: sampler};
  const update = vi.fn();
  const destroy = vi.fn();
  const createResourceTable = vi.fn(() => ({update, destroy}));
  const device = Object.assign(base, {
    handle: {createResourceTable},
    features: new Set([feature])
  }) as unknown as WebGPUDevice;
  const create = WebGPUDevice.prototype.createResourceTable.bind(device);
  try {
    expect(() => create({size: 2, slots})).toThrow();
    expect(() => create({slots: {[-1]: sampler}})).toThrow();
    expect(() => create({slots: {1.5: sampler}})).toThrow();
    expect(createResourceTable).not.toHaveBeenCalled();
    const table = create({slots});
    expect(table.size).toBe(3);
    expect(createResourceTable).toHaveBeenCalledWith({size: 3, label: table.id});
    expect(update.mock.calls).toEqual([
      [0, texture.view.handle],
      [2, sampler.handle]
    ]);
    expect(table.props).not.toHaveProperty('slots');
    table.destroy();
    const reserved = create({size: 16, slots: {0: texture.view, 1: sampler}});
    expect(reserved.size).toBe(16);
    reserved.destroy();
    update
      .mockImplementationOnce(() => {})
      .mockImplementationOnce(() => {
        throw new Error('invalid slot');
      });
    expect(() => create({slots})).toThrow('invalid slot');
    expect(destroy).toHaveBeenCalledTimes(3);
    expect(texture.view.destroyed).toBe(false);
    expect(sampler.destroyed).toBe(false);
  } finally {
    texture.destroy();
    sampler.destroy();
    base.destroy();
  }
});
