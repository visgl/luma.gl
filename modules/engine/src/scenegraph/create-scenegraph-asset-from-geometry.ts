// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Buffer, type Device, type RenderPass} from '@luma.gl/core/api';
import {Matrix4} from '@math.gl/core/matrix';
import {makeGPUGeometry, type GPUGeometry} from '../api/geometry/gpu-geometry';
import type {Model} from '../api/model/model';
import {getPBREnvironmentBindings, getPBREnvironmentUniforms} from '../lighting/pbr-environment';
import {createPBRModel, getPBRProjectionProps} from '../lighting/pbr-model';
import type {GroupNode} from './group-node';
import {ScenegraphAsset, ScenegraphBatch, type ScenegraphView} from './scenegraph';
import {planGeometry, type GeometryAssetOptions, type Plan} from './geometry-plan';

/** Float32 elements per instance: one world matrix. */
const stride = 16;

/** Public metadata for a prepared draw group. */
export type GeometryDrawGroup = {
  /** Local instance slots for one placement. */
  readonly slots: number;
  /** Number of triangles across those slots. */
  readonly triangles: number;
  /** Bytes of positions, normals and indices. Zero when an earlier group supplies the mesh. */
  readonly geometryBytes: number;
  /** Bytes per instance buffer. Each pending WebGPU draw needs one buffer and one model. */
  readonly instanceBytes: number;
  /** Resolve a local slot and zero-based triangle number to a path. */
  getPartPath(slot: number, triangle: number): readonly string[] | undefined;
};

/** Immutable mesh shared across scene graphs. */
type Prepared = {
  /** Asset-owned geometry. */
  geometry: GPUGeometry;
} & Pick<Plan, 'slots' | 'surface' | 'mirrored'>;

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
  /** Upload the immutable mesh data. Groups with the same source share one mesh. */
  constructor(
    private readonly device: Device,
    root: GroupNode,
    private readonly options: GeometryAssetOptions
  ) {
    super();
    try {
      this.capacity = options.capacity;
      if (!Number.isSafeInteger(this.capacity) || this.capacity < 1)
        throw Error('Invalid capacity');
      const plans = planGeometry(root, options);
      const groups: GeometryDrawGroup[] = [];
      const uploads = new Map<Plan['geometry'], GPUGeometry>();
      for (const {geometry, slots, surface, mirrored} of plans) {
        const bytes = this.capacity * slots.length * stride * 4;
        if (
          !Number.isSafeInteger(bytes) ||
          bytes > Math.min(device.limits.maxBufferSize, 0xffffffff)
        )
          throw Error('Instance buffer too large');
        const shared = uploads.get(geometry);
        const upload = shared ?? makeGPUGeometry(device, geometry, {owner: this});
        uploads.set(geometry, upload);
        this.meshes.push({geometry: upload, slots, surface, mirrored});
        groups.push(
          Object.freeze({
            slots: slots.length,
            instanceBytes: bytes,
            triangles: (geometry.vertexCount * slots.length) / 3,
            geometryBytes: shared
              ? 0
              : geometry.attributes['POSITION'].value.byteLength +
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
    return new GeometryBatch(this.device, this.meshes, this.options);
  }
}

/** One recorded draw. Its buffers must stay unchanged until the GPU reads them. */
type Draw = {
  /** Model with its own uniform buffers. */
  model: Model;
  /** World matrices of the visible slots. */
  buffer: Buffer;
};

/** Graph-owned rendering state. */
class GeometryBatch extends ScenegraphBatch {
  /** Unused draws and shared scratch data for each group. */
  private readonly groups: {mesh: Prepared; available: Draw[]; data: Float32Array}[] = [];
  /** Create the first draw of each group. */
  constructor(
    private readonly device: Device,
    meshes: Prepared[],
    private readonly options: GeometryAssetOptions
  ) {
    super();
    try {
      for (const mesh of meshes) {
        const data = new Float32Array(options.capacity * mesh.slots.length * stride);
        this.groups.push({mesh, available: [this.createDraw(mesh, data.byteLength)], data});
      }
    } catch (error) {
      this.destroy();
      throw error;
    }
  }
  /** Allocate a model and an instance buffer for one group at full capacity. */
  private createDraw({geometry, surface, mirrored}: Prepared, byteLength: number): Draw {
    const {environment} = this.options;
    const doubleSided = Boolean(surface.doubleSided);
    const buffer = this.device
      .createBuffer({usage: Buffer.VERTEX | Buffer.COPY_DST, byteLength})
      .transferOwnershipTo(this);
    const model = createPBRModel(this.device, {
      geometry,
      material: surface.material,
      instanceMatrices: {buffer, count: 1},
      bindings: environment && getPBREnvironmentBindings(environment),
      defines: {
        HAS_NORMALS: true,
        ALPHA_OPAQUE: true,
        USE_LIGHTS: true,
        DOUBLE_SIDED: doubleSided,
        USE_IBL: Boolean(environment)
      },
      parameters: {
        depthWriteEnabled: true,
        depthCompare: 'less-equal',
        cullMode: doubleSided ? 'none' : 'back',
        frontFace: mirrored ? 'cw' : 'ccw'
      }
    }).transferOwnershipTo(this);
    return {model, buffer};
  }

  /** Update the used prefix of each buffer and record draws in the caller's pass. */
  override draw(pass: RenderPass, transforms: readonly Matrix4[], view: ScenegraphView): number {
    if (pass.device !== this.device) throw Error('Wrong device');
    const {capacity, environment, getShaderInputs} = this.options;
    if (transforms.length > capacity)
      throw RangeError('Required ' + transforms.length + ', capacity ' + capacity);
    if (!transforms.length) return 0;
    if (transforms.some(m => !(m.determinant() > 0))) throw Error('Invalid placement transform');
    const sceneInputs = getShaderInputs?.();
    const shaderInputs = {
      ...sceneInputs,
      pbrProjection: getPBRProjectionProps(
        new Matrix4(),
        view.viewProjectionMatrix,
        view.cameraPosition
      ),
      pbrScene: {
        ...(environment && getPBREnvironmentUniforms(environment)),
        ...sceneInputs?.['pbrScene']
      }
    };
    const world = new Matrix4();
    let count = 0;
    for (const {mesh, available, data} of this.groups) {
      let offset = 0;
      for (const placement of transforms)
        for (const slot of mesh.slots) {
          data.set(world.copy(placement).multiplyRight(slot.matrix), offset);
          offset += stride;
        }
      // Queue writes precede all draws in a submission. Keep each pending draw separate.
      const draw = available.pop() ?? this.createDraw(mesh, data.byteLength);
      const encoder = pass._commandEncoder;
      if (encoder?.onSubmittedOrDiscarded)
        encoder.onSubmittedOrDiscarded(() => available.push(draw));
      else available.push(draw);
      draw.buffer.write(data.subarray(0, offset));
      draw.model.shaderInputs.setProps(shaderInputs);
      draw.model.setInstanceCount(offset / stride);
      if (draw.model.draw(pass)) count++;
    }
    return count;
  }
}
