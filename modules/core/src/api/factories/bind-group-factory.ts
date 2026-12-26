// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Bindings, BindingsByGroup} from '../adapter/types/shader-layout';
import type {Device} from '../adapter/device';
import type {ComputePipeline} from '../adapter/resources/compute-pipeline';
import type {RenderPipeline} from '../adapter/resources/render-pipeline';
import {normalizeBindingsByGroup} from '../adapter-utils/bind-groups';

type AnyPipeline = RenderPipeline | ComputePipeline;
type BindGroupCacheKeys = Partial<Record<number, object>>;
type BindGroupMap = Partial<Record<number, unknown>>;
/** The parts of a pipeline's bind group that do not depend on the bindings. */
type PipelineGroup = {layout: object; label: string; hasBindings: boolean};
type LayoutBindGroupCache = {
  bindGroupsBySource: WeakMap<object, unknown | null>;
  emptyBindGroup?: unknown;
};

export class BindGroupFactory {
  readonly device: Device;

  private readonly _groupsByPipeline: WeakMap<AnyPipeline, PipelineGroup[]> = new WeakMap();
  private readonly _bindGroupCacheByLayout: WeakMap<object, LayoutBindGroupCache> = new WeakMap();

  constructor(device: Device) {
    this.device = device;
  }

  getBindGroups(
    pipeline: AnyPipeline,
    bindings?: Bindings | BindingsByGroup,
    bindGroupCacheKeys?: BindGroupCacheKeys
  ): BindGroupMap {
    if (this.device.type !== 'webgpu' || pipeline.shaderLayout.bindings.length === 0) {
      return {};
    }

    const bindingsByGroup = normalizeBindingsByGroup(pipeline.shaderLayout, bindings);
    const resolvedBindGroups: BindGroupMap = {};

    const pipelineGroups = this._getPipelineGroups(pipeline);
    for (let group = 0; group < pipelineGroups.length; group++) {
      const {layout, label, hasBindings} = pipelineGroups[group];
      const groupBindings = bindingsByGroup[group] || {};
      const createBindGroup = () =>
        this.device._createBindGroupWebGPU(
          layout,
          pipeline.shaderLayout,
          groupBindings,
          group,
          label
        ) || null;

      const cacheKey = bindGroupCacheKeys?.[group];
      if (Object.keys(groupBindings).length === 0) {
        if (!hasBindings) {
          const layoutCache = this._getLayoutBindGroupCache(layout);
          layoutCache.emptyBindGroup ||= createBindGroup();
          resolvedBindGroups[group] = layoutCache.emptyBindGroup;
        }
      } else if (cacheKey) {
        const {bindGroupsBySource} = this._getLayoutBindGroupCache(layout);
        if (!bindGroupsBySource.has(cacheKey)) {
          bindGroupsBySource.set(cacheKey, createBindGroup());
        }
        resolvedBindGroups[group] = bindGroupsBySource.get(cacheKey);
      } else {
        resolvedBindGroups[group] = createBindGroup();
      }
    }

    return resolvedBindGroups;
  }

  private _getPipelineGroups(pipeline: AnyPipeline): PipelineGroup[] {
    let groups = this._groupsByPipeline.get(pipeline);
    if (!groups) {
      const {bindings} = pipeline.shaderLayout;
      const groupCount = bindings.reduce((count, {group}) => Math.max(count, group + 1), 0);
      groups = Array.from({length: groupCount}, (_, group) => {
        const names = bindings
          .filter(binding => binding.group === group)
          .sort((left, right) => left.location - right.location)
          .map(binding => binding.name);
        return {
          layout: this.device._createBindGroupLayoutWebGPU(pipeline, group) as object,
          label: `${pipeline.id}/group${group}[${names.join(',') || 'empty'}]`,
          hasBindings: names.length > 0
        };
      });
      this._groupsByPipeline.set(pipeline, groups);
    }
    return groups;
  }

  private _getLayoutBindGroupCache(bindGroupLayout: object): LayoutBindGroupCache {
    let layoutCache = this._bindGroupCacheByLayout.get(bindGroupLayout);
    if (!layoutCache) {
      layoutCache = {bindGroupsBySource: new WeakMap()};
      this._bindGroupCacheByLayout.set(bindGroupLayout, layoutCache);
    }
    return layoutCache;
  }
}

export function _getDefaultBindGroupFactory(device: Device): BindGroupFactory {
  device._factories.bindGroupFactory ||= new BindGroupFactory(device);
  return device._factories.bindGroupFactory as BindGroupFactory;
}
