// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {CompositeShaderType} from '../../shadertypes/shader-types/shader-types';
import type {CompositeUniformValue} from '../adapter/types/uniforms';
import type {Device} from '../adapter/device';
import type {CommandEncoder} from '../adapter/resources/command-encoder';
import {Resource, type ResourceProps} from '../adapter/resources/resource';
import {Buffer} from '../adapter/resources/buffer';
import {arrayEqual} from '../utils/array-equal';
import {log} from '../utils/log';
import {
  makeShaderBlockLayout,
  type ShaderBlockLayout
} from '../../shadertypes/shader-types/shader-block-layout';
import {UniformBlock} from './uniform-block';
import {ShaderBlockWriter} from './shader-block-writer';

/** Definition of a single managed uniform block. */
export type UniformStoreBlockDefinition = {
  /** Declared shader types for the block's uniforms. */
  uniformTypes?: Record<string, CompositeShaderType>;
  /** Reserved for future prop-level defaults. */
  defaultProps?: Record<string, unknown>;
  /** Initial uniform values written into the backing block. */
  defaultUniforms?: Record<string, CompositeUniformValue>;
  /** Explicit shader-block layout override. */
  layout?: 'std140' | 'wgsl-uniform' | 'wgsl-storage';
};

/** Uniform block definitions keyed by block name. */
export type UniformStoreBlocks<TPropGroups extends Record<string, Record<string, unknown>>> =
  Record<keyof TPropGroups, UniformStoreBlockDefinition>;

/**
 * Smallest buffer size that can be used for uniform buffers.
 *
 * This is an allocation policy rather than part of {@link ShaderBlockLayout}.
 * Layouts report the exact packed size, while the store applies any minimum
 * buffer-size rule when allocating GPU buffers.
 *
 * TODO - does this depend on device?
 */
const minUniformBufferSize = 1024;

/** Shader block layout rules of a uniform buffer. */
type UniformBufferLayoutType = NonNullable<UniformStoreBlockDefinition['layout']>;

/**
 * Layouts by the uniform types of a shader module and by layout rules. Each model makes a uniform
 * store for the same few modules. The layouts are shared and must not be changed.
 */
const SHADER_BLOCK_LAYOUTS = new WeakMap<
  Record<string, CompositeShaderType>,
  Partial<Record<UniformBufferLayoutType, ShaderBlockLayout>>
>();

/**
 * A uniform store holds a uniform values for one or more uniform blocks,
 * - It can generate binary data for any uniform buffer
 * - It can manage a uniform buffer for each block
 * - It can update managed uniform buffers with a single call
 * - It performs some book keeping on what has changed to minimize unnecessary writes to uniform buffers.
 */
export class UniformStore<
  TPropGroups extends Record<string, Record<string, unknown>> = Record<
    string,
    Record<string, unknown>
  >
> extends Resource {
  /** Device used to infer layout and allocate buffers. */
  readonly device: Device;
  /** Stores the uniform values for each uniform block */
  uniformBlocks = new Map<keyof TPropGroups, UniformBlock>();
  /** Flattened layout metadata for each block. */
  shaderBlockLayouts = new Map<keyof TPropGroups, ShaderBlockLayout>();
  /** Serializers for block-backed uniform data. */
  shaderBlockWriters = new Map<keyof TPropGroups, ShaderBlockWriter>();
  /** Actual buffer for the blocks */
  uniformBuffers = new Map<keyof TPropGroups, Buffer>();

  /**
   * Creates a new {@link UniformStore} for the supplied device and block definitions.
   */
  constructor(device: Device, blocks: UniformStoreBlocks<TPropGroups>, props: ResourceProps = {}) {
    super();
    this.device = device;

    for (const [bufferName, block] of Object.entries(blocks)) {
      const uniformBufferName = bufferName as keyof TPropGroups;

      // Create a layout object to help us generate correctly formatted binary uniform buffers
      const shaderBlockLayout = getShaderBlockLayout(
        block.uniformTypes ?? {},
        block.layout ?? getDefaultUniformBufferLayout(device)
      );
      const shaderBlockWriter = new ShaderBlockWriter(shaderBlockLayout);
      this.shaderBlockLayouts.set(uniformBufferName, shaderBlockLayout);
      this.shaderBlockWriters.set(uniformBufferName, shaderBlockWriter);

      // Create a Uniform block to store the uniforms for each buffer.
      const uniformBlock = new UniformBlock({name: bufferName});
      uniformBlock.setUniforms(shaderBlockWriter.getFlatUniformValues(block.defaultUniforms || {}));
      this.uniformBlocks.set(uniformBufferName, uniformBlock);
    }
    this._initializeOwner(props.owner);
  }

  /**
   * Set uniforms
   *
   * Makes all group properties partial and eagerly propagates changes to any
   * managed GPU buffers.
   *
   * @param commandEncoder - Optional encoder used to order managed uniform
   * uploads with later GPU work in the same submission.
   */
  setUniforms(
    uniforms: Partial<{[group in keyof TPropGroups]: Partial<TPropGroups[group]>}>,
    commandEncoder?: CommandEncoder
  ): void {
    for (const blockName in uniforms) {
      if (!Object.hasOwn(uniforms, blockName)) continue;
      const block = this.uniformBlocks.get(blockName);
      const writer = this.shaderBlockWriters.get(blockName);
      const values = uniforms[blockName] as Record<string, CompositeUniformValue> | undefined;
      if (block && writer && values && !matchesUniformBlock(block, writer, values)) {
        block.setUniforms(writer.getFlatUniformValues(values));
      }
    }

    // A direct block write may still need an upload even if all inputs match.
    this.updateUniformBuffers(commandEncoder);
  }

  /**
   * Returns the allocation size for the named uniform buffer.
   *
   * This may exceed the packed layout size because minimum buffer-size policy is
   * applied at the store layer.
   */
  getUniformBufferByteLength(uniformBufferName: keyof TPropGroups): number {
    const packedByteLength = this.shaderBlockLayouts.get(uniformBufferName)?.byteLength || 0;
    return Math.max(packedByteLength, minUniformBufferSize);
  }

  /**
   * Returns packed binary data that can be uploaded to the named uniform buffer.
   *
   * The returned view length matches the packed block size and is not padded to
   * the store's minimum allocation size.
   */
  getUniformBufferData(uniformBufferName: keyof TPropGroups): Uint8Array {
    const uniformValues = this.uniformBlocks.get(uniformBufferName)?.getAllUniforms() || {};
    const shaderBlockWriter = this.shaderBlockWriters.get(uniformBufferName);
    return shaderBlockWriter?.getData(uniformValues) || new Uint8Array(0);
  }

  /**
   * Creates an unmanaged uniform buffer initialized with the current or supplied values.
   */
  createUniformBuffer(
    uniformBufferName: keyof TPropGroups,
    uniforms?: Partial<{[group in keyof TPropGroups]: Partial<TPropGroups[group]>}>
  ): Buffer {
    if (uniforms) {
      this.setUniforms(uniforms);
    }
    const buffer = this._createBuffer(uniformBufferName);
    buffer.write(this.getUniformBufferData(uniformBufferName));
    return buffer;
  }

  /** Returns the managed uniform buffer for the named block. */
  getManagedUniformBuffer(uniformBufferName: keyof TPropGroups): Buffer {
    let buffer = this.uniformBuffers.get(uniformBufferName);
    if (!buffer) {
      buffer = this._createBuffer(uniformBufferName)._initializeOwner(this);
      this.uniformBuffers.set(uniformBufferName, buffer);
    }
    return buffer;
  }

  /** Allocate storage without clearing the block's redraw flag. */
  private _createBuffer(name: keyof TPropGroups): Buffer {
    return this.device.createBuffer({
      usage: Buffer.UNIFORM | Buffer.COPY_DST,
      byteLength: this.getUniformBufferByteLength(name)
    });
  }

  /**
   * Updates every managed uniform buffer whose source uniforms have changed.
   *
   * @param commandEncoder - Optional encoder used to record ordered uploads for
   * changed uniform buffers.
   * @returns The first redraw reason encountered, or `false` if nothing changed.
   */
  updateUniformBuffers(commandEncoder?: CommandEncoder): false | string {
    let reason: false | string = false;
    for (const uniformBufferName of this.uniformBlocks.keys()) {
      const bufferReason = this.updateUniformBuffer(uniformBufferName, commandEncoder);
      reason ||= bufferReason;
    }
    if (reason) {
      log.log(3, `UniformStore.updateUniformBuffers(): ${reason}`)();
    }
    return reason;
  }

  /**
   * Updates one managed uniform buffer if its corresponding block is dirty.
   *
   * @param commandEncoder - Optional encoder used to record the upload instead
   * of writing the buffer immediately.
   * @returns The redraw reason for the update, or `false` if no write occurred.
   */
  updateUniformBuffer(
    uniformBufferName: keyof TPropGroups,
    commandEncoder?: CommandEncoder
  ): false | string {
    const block = this.uniformBlocks.get(uniformBufferName);
    const buffer = this.uniformBuffers.get(uniformBufferName);
    if (!buffer || !block?.needsRedraw) {
      return false;
    }

    // Reading the packed data clears the redraw flag.
    const reason = block.needsRedraw;
    const data = this.getUniformBufferData(uniformBufferName);
    if (commandEncoder) {
      this.device.writeBufferViaCommandEncoder(commandEncoder, buffer, data);
    } else {
      buffer.write(data);
    }

    if (log.level >= 4) {
      log.log(4, `Writing to uniform buffer ${String(uniformBufferName)}`, data, block.uniforms)();
    }
    return reason;
  }
}

/** Returns the layout of a uniform block, and computes it once per uniform types object. */
function getShaderBlockLayout(
  uniformTypes: Record<string, CompositeShaderType>,
  layout: UniformBufferLayoutType
): ShaderBlockLayout {
  let layouts = SHADER_BLOCK_LAYOUTS.get(uniformTypes);
  if (!layouts) {
    layouts = {};
    SHADER_BLOCK_LAYOUTS.set(uniformTypes, layouts);
  }
  layouts[layout] ??= makeShaderBlockLayout(uniformTypes, {layout});
  return layouts[layout];
}

/**
 * Returns the default uniform-buffer layout for the supplied device.
 */
function getDefaultUniformBufferLayout(device: Device): 'std140' | 'wgsl-uniform' | 'wgsl-storage' {
  return device.type === 'webgpu' ? 'wgsl-uniform' : 'std140';
}

/**
 * Compare supplied leaves with the block's own copies. Direct writes change this
 * baseline. Omitted fields retain their values. Always flatten composite inputs.
 */
function matchesUniformBlock(
  block: UniformBlock,
  writer: ShaderBlockWriter,
  values: Record<string, CompositeUniformValue>
): boolean {
  for (const name in values) {
    if (!writer.layout.fields[name] || !arrayEqual(block.uniforms[name], values[name])) {
      return false;
    }
  }
  return true;
}
