// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Device} from '../adapter/device';
import {Shader, type ShaderProps} from '../adapter/resources/shader';
import {log} from '../utils/log';
import type {CoreModuleState} from './core-module-state';

type CacheItem = {resource: Shader; useCount: number};

/** Manages a cached pool of Shaders for reuse. */
export class ShaderFactory {
  static readonly defaultProps: Required<ShaderProps> = {...Shader.defaultProps};

  /** Returns the default ShaderFactory for the given {@link Device}, creating one if necessary. */
  static getDefaultShaderFactory(device: Device): ShaderFactory {
    const moduleData = device.getModuleData<CoreModuleState>('@luma.gl/core');
    moduleData.defaultShaderFactory ||= new ShaderFactory(device);
    return moduleData.defaultShaderFactory;
  }

  public readonly device: Device;

  /**
   * Shaders by stage and then by source. The source is the key itself: it can be long, and a key
   * made from it would be hashed again for each lookup.
   */
  private readonly _cache = new Map<ShaderProps['stage'], Map<string, CacheItem>>();

  get [Symbol.toStringTag](): string {
    return 'ShaderFactory';
  }

  toString(): string {
    return `${this[Symbol.toStringTag]}(${this.device.id})`;
  }

  /** @internal */
  constructor(device: Device) {
    this.device = device;
  }

  /** Requests a {@link Shader} from the cache, creating a new Shader only if necessary. */
  createShader(props: ShaderProps): Shader {
    if (!this.device.props._cacheShaders) {
      return this.device.createShader(props);
    }

    let cache = this._cache.get(props.stage);
    if (!cache) {
      cache = new Map();
      this._cache.set(props.stage, cache);
    }
    let cacheEntry = cache.get(props.source);
    if (!cacheEntry) {
      const resource = this.device.createShader({
        ...props,
        id: props.id ? `${props.id}-cached` : undefined
      });
      cacheEntry = {resource, useCount: 1};
      cache.set(props.source, cacheEntry);
      if (this.device.props.debugFactories) {
        log.log(3, `${this}: Created new shader ${resource.id}`)();
      }
    } else {
      cacheEntry.useCount++;
      if (this.device.props.debugFactories) {
        log.log(
          3,
          `${this}: Reusing shader ${cacheEntry.resource.id} count=${cacheEntry.useCount}`
        )();
      }
    }

    return cacheEntry.resource;
  }

  /** Releases a previously-requested {@link Shader}, destroying it if no users remain. */
  release(shader: Shader): void {
    if (!this.device.props._cacheShaders) {
      shader.destroy();
      return;
    }

    const cache = this._cache.get(shader.stage);
    const cacheEntry = cache?.get(shader.source);
    if (cacheEntry) {
      cacheEntry.useCount--;
      if (cacheEntry.useCount === 0) {
        if (this.device.props._destroyShaders) {
          cache!.delete(shader.source);
          cacheEntry.resource.destroy();
          if (this.device.props.debugFactories) {
            log.log(3, `${this}: Releasing shader ${shader.id}, destroyed`)();
          }
        }
      } else if (cacheEntry.useCount < 0) {
        throw new Error(`ShaderFactory: Shader ${shader.id} released too many times`);
      } else if (this.device.props.debugFactories) {
        log.log(3, `${this}: Releasing shader ${shader.id} count=${cacheEntry.useCount}`)();
      }
    }
  }
}
