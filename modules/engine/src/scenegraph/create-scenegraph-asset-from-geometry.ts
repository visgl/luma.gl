// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, type Device, type RenderPass} from '@luma.gl/core/api';
import {Matrix4} from '@math.gl/core/matrix';
import {makeGPUGeometry, type GPUGeometry} from '../api/geometry/gpu-geometry';
import {Model} from '../api/model/model';
import type {GroupNode} from './group-node';
import {ScenegraphAsset, ScenegraphBatch, type ScenegraphView} from './scenegraph';
import {planGeometry, type GeometryAssetOptions, type Slot} from './geometry-plan';
import {columns, vs, fs, source} from './geometry-shaders';

/** Float32 elements per instance. */
const stride = columns.length * 4;

/** Public metadata for a prepared draw group. */
export type GeometryDrawGroup = {
  /** Local instance slots for one placement. */
  readonly slots: number;
  /** Number of triangles across those slots. */
  readonly triangles: number;
  /** Position, normal and index bytes excluding instance buffers. */
  readonly geometryBytes: number;
  /** Bytes per instance buffer. Each pending WebGPU draw needs one buffer. */
  readonly instanceBytes: number;
  /** Resolve a local slot and zero-based triangle number to a path. */
  getPartPath(slot: number, triangle: number): readonly string[] | undefined;
};

/** Immutable mesh shared across scene graphs. */
type Prepared = {
  /** Asset-owned geometry. */
  geometry: GPUGeometry;
  /** Local transforms and surface data. */
  slots: Slot[];
};

/** Prepare an opaque geometry hierarchy for repeated scenegraph placement. */
export function createScenegraphAssetFromGeometry(
  device: Device,
  root: GroupNode,
  options: GeometryAssetOptions
): ScenegraphAsset & {readonly groups: readonly GeometryDrawGroup[]} {
  return new GeometryAsset(device, root, options);
}

/** Shares GPU geometry while each graph owns its own instance buffers. */
class GeometryAsset extends ScenegraphAsset {
  /** Per-group metadata for inspection and picking. */
  readonly groups: readonly GeometryDrawGroup[];
  /** Prepared geometry and local slots. */
  private readonly meshes: Prepared[] = [];
  /** Visible placements per graph. */
  private readonly capacity: number;
  /** Snapshot materials and upload the immutable mesh data. */
  constructor(
    private readonly device: Device,
    root: GroupNode,
    options: GeometryAssetOptions
  ) {
    super();
    try {
      this.capacity = options.capacity;
      if (!Number.isSafeInteger(this.capacity) || this.capacity < 1)
        throw Error('Invalid capacity');
      const plans = planGeometry(root, options);
      const groups: GeometryDrawGroup[] = [];
      for (const {geometry, slots} of plans) {
        const bytes = this.capacity * slots.length * stride * 4;
        if (
          !Number.isSafeInteger(bytes) ||
          bytes > Math.min(device.limits.maxBufferSize, 0xffffffff)
        )
          throw Error('Instance buffer too large');
        this.meshes.push({geometry: makeGPUGeometry(device, geometry, {owner: this}), slots});
        groups.push(
          Object.freeze({
            slots: slots.length,
            instanceBytes: bytes,
            triangles: (geometry.vertexCount * slots.length) / 3,
            geometryBytes:
              geometry.attributes['POSITION'].value.byteLength +
              geometry.attributes['NORMAL'].value.byteLength +
              (geometry.indices?.value.byteLength ?? 0),
            getPartPath(slot: number, triangle: number) {
              if (!Number.isInteger(triangle)) return undefined;
              return slots[slot]?.ranges.find(
                range => triangle >= range.first && triangle < range.end
              )?.path;
            }
          })
        );
      }
      this.groups = Object.freeze(groups);
    } catch (error) {
      this.destroy();
      throw error;
    }
  }
  /** Create mutable state for one graph. */
  override createBatch(): ScenegraphBatch {
    if (this.destroyed) throw Error('Asset destroyed');
    return new GeometryBatch(this.device, this.meshes, this.capacity);
  }
}

/** Graph-owned rendering state. */
class GeometryBatch extends ScenegraphBatch {
  /** Per-draw resources. */
  private readonly draws: {
    model: Model;
    bound: Buffer;
    available: Buffer[];
    data: Float32Array;
    slots: Slot[];
  }[] = [];
  /** Create interleaved per-instance attributes. */
  constructor(
    private readonly device: Device,
    meshes: Prepared[],
    private readonly capacity: number
  ) {
    super();
    try {
      for (const {geometry, slots} of meshes) {
        const data = new Float32Array(capacity * slots.length * stride);
        const buffer = this.createInstanceBuffer(data.byteLength);
        const model = new Model(device, {
          geometry,
          vs,
          fs,
          source,
          instanceCount: 1,
          shaderLayout: {
            bindings: [],
            attributes: ['positions', 'normals', ...columns].map((name, location) => ({
              name,
              location,
              type: location < 2 ? ('vec3<f32>' as const) : ('vec4<f32>' as const)
            }))
          },
          parameters: {depthWriteEnabled: true, depthCompare: 'less-equal'},
          bufferLayout: [
            {
              name: 'placements',
              stepMode: 'instance',
              byteStride: stride * 4,
              attributes: columns.map((attribute, i) => ({
                attribute,
                format: 'float32x4' as const,
                byteOffset: i * 16
              }))
            }
          ],
          attributes: {placements: buffer}
        }).transferOwnershipTo(this);
        this.draws.push({model, bound: buffer, available: [buffer], data, slots});
      }
    } catch (error) {
      this.destroy();
      throw error;
    }
  }
  /** Allocate one buffer for a draw group at full capacity. */
  private createInstanceBuffer(byteLength: number): Buffer {
    return this.device
      .createBuffer({usage: Buffer.VERTEX | Buffer.COPY_DST, byteLength})
      .transferOwnershipTo(this);
  }

  /** Update the used prefix of each buffer and record draws in the caller's pass. */
  override draw(pass: RenderPass, transforms: readonly Matrix4[], view: ScenegraphView): number {
    if (pass.device !== this.device) throw Error('Wrong device');
    if (transforms.length > this.capacity)
      throw RangeError('Required ' + transforms.length + ', capacity ' + this.capacity);
    if (!transforms.length) return 0;
    if (transforms.some(m => !(m.determinant() > 0))) throw Error('Invalid placement transform');
    let count = 0;
    const world = new Matrix4(),
      clip = new Matrix4(),
      normal = new Matrix4();
    for (const draw of this.draws) {
      const {model, available, data, slots} = draw;
      let offset = 0;
      for (const placement of transforms)
        for (const slot of slots) {
          world.copy(placement).multiplyRight(slot.matrix);
          clip.copy(view.viewProjectionMatrix).multiplyRight(world);
          normal.copy(world).invert().transpose();
          data.set(clip, offset);
          data.set(normal, offset + 16);
          data[offset + 19] = slot.surface[4];
          for (let k = 0; k < 4; k++) data[offset + 28 + k] = slot.surface[k];
          offset += stride;
        }
      // Queue writes precede all draws in a submission. Keep each pending draw separate.
      const encoder = pass._commandEncoder;
      if (encoder?.onSubmittedOrDiscarded) {
        const buffer = available.pop() ?? this.createInstanceBuffer(data.byteLength);
        encoder.onSubmittedOrDiscarded(() => available.push(buffer));
        if (draw.bound !== buffer) {
          model.setAttributes({placements: buffer});
          draw.bound = buffer;
        }
      }
      draw.bound.write(data.subarray(0, offset));
      model.setInstanceCount(offset / stride);
      if (model.draw(pass)) count++;
    }
    return count;
  }
}
