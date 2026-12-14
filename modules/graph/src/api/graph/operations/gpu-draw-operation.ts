// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  assert,
  Buffer,
  type Device,
  type TextureFormatColor,
  type TextureFormatDepthStencil,
  type VertexFormat
} from '@luma.gl/core/api';
import {isFixedSizeListGPUVectorFormat} from '../../data/gpu-vector-format';
import {gpuCommandGraphContribution} from '../commands/gpu-command-node';
import {
  getDrawRecordByteLength,
  type GraphDrawCommand,
  type DrawCommandView
} from '../commands/draw-command-buffer';
import type {
  GPUCommandGraph,
  GPUGraphDataView,
  GPUGraphTextureView,
  GPUCommandGraphRenderExecutable
} from '../commands/gpu-command-graph';
import {acceptsStridedRows} from '../compiler/gpu-graph-lowering';
import type {GPUGraphOperationLoweringContext} from '../compiler/gpu-graph-lowering';
import {GPURenderInputs, type GPURenderInputsProps} from '../execution/gpu-render-inputs';
import type {GPUGraphStep} from '../gpu-operation';
import type {GPUGraphOperationValueUse} from '../gpu-operation-contract';
import type {
  GPUGraphTextureDescriptor,
  GPUGraphTextureExtent,
  GPUGraphVectorFormat
} from '../gpu-graph-value';

type DirectDraw = (
  | {vertexCount: number; indexCount?: never}
  | {indexCount: number; vertexCount?: never}
) & {instanceCount?: number};
type DrawArguments<Indirect> =
  | {draw: DirectDraw; indirect?: never}
  | {draw?: never; indirect: Indirect};
type ColorClear = readonly [number, number, number, number];
type Output<Format> = {output: string; format: Format; extent: GPUGraphTextureExtent};
type IndexStream = GPUGraphDataView<'uint16' | 'uint32'>;

/** Logical ports of a single draw. Each vector must resolve to one chunk. */
export type GPUDrawProps = DrawArguments<GraphDrawCommand> & {
  id: string;
  attributes?: Record<string, {source: string; stepMode?: 'vertex' | 'instance'}>;
  indices?: string;
  storage?: Record<string, {source: string; access: 'read' | 'read-write'}>;
  uniforms?: Record<string, {source: string}>;
  textures?: Record<string, {source: string}>;
  samplers?: GPURenderInputsProps['samplers'];
  colors: readonly (Output<TextureFormatColor> & {clear?: ColorClear})[];
  depth?: Output<TextureFormatDepthStencil> & {clear?: number};
};

/** Concrete ports for a draw on a GPUCommandGraph. */
export type GPUCommandDrawProps = Omit<GPURenderInputsProps, 'indirect'> &
  DrawArguments<DrawCommandView> & {
    id: string;
    indices?: IndexStream;
    colors: readonly {
      output: GPUGraphTextureView<TextureFormatColor>;
      clear?: ColorClear | false;
    }[];
    depth?: {output: GPUGraphTextureView<TextureFormatDepthStencil>; clear?: number | false};
  };

/** Pipeline state supplied to the engine once per compiled draw. */
export type GPUDrawPipeline = {
  id: string;
  inputs: GPURenderInputs;
  draw?: DirectDraw;
  indices?: IndexStream;
  colorAttachmentFormats: TextureFormatColor[];
  depthStencilAttachmentFormat?: TextureFormatDepthStencil;
};

type CreatePipeline = <Frame>(
  device: Device,
  pipeline: GPUDrawPipeline
) => GPUCommandGraphRenderExecutable<Frame>;

export interface GPUDrawOperation {
  readonly type: 'draw';
  configure(props: GPUDrawProps): GPUGraphStep;
  [gpuCommandGraphContribution]<Frame>(
    graph: GPUCommandGraph<Frame>,
    props: GPUCommandDrawProps
  ): {result: object};
}

/** A reusable draw definition with named and concrete graph entry points. */
export function createDrawOperation(createPipeline: CreatePipeline): GPUDrawOperation {
  return Object.freeze({
    type: 'draw' as const,
    configure(props: GPUDrawProps): GPUGraphStep {
      const {id, indices} = props;
      const samplers = {...props.samplers};
      assert(Boolean(props.draw) !== Boolean(props.indirect));
      const attributes = Object.entries(props.attributes ?? {}).map(([name, input]) => ({
        name,
        ...input
      }));
      const storage = Object.entries(props.storage ?? {}).map(([name, input]) => ({
        name,
        ...input
      }));
      const uniforms = Object.entries(props.uniforms ?? {}).map(([name, {source}]) => ({
        name,
        source
      }));
      const textures = Object.entries(props.textures ?? {}).map(([name, {source}]) => ({
        name,
        source
      }));
      const colors = structuredClone(props.colors);
      const depth = structuredClone(props.depth);
      const draw = props.draw && {...props.draw};
      const indirect = props.indirect && {...props.indirect};
      const values: GPUGraphOperationValueUse[] = [];
      const outputs: Record<string, GPUGraphTextureDescriptor> = Object.create(null);
      for (const {source} of attributes)
        values.push({value: source, access: 'read', bufferUsage: Buffer.VERTEX});
      for (const {source, access} of storage)
        values.push({value: source, access, bufferUsage: Buffer.STORAGE});
      for (const {source} of uniforms)
        values.push({value: source, access: 'read', bufferUsage: Buffer.UNIFORM});
      for (const {source} of textures)
        values.push({value: source, access: 'read', textureUsage: 'sampled'});
      if (indices) values.push({value: indices, access: 'read', bufferUsage: Buffer.INDEX});
      if (indirect)
        values.push({value: indirect.source, access: 'read', bufferUsage: Buffer.INDIRECT});
      for (const {output, format, extent} of [...colors, ...(depth ? [depth] : [])]) {
        assert(!outputs[output]);
        values.push({value: output, access: 'write', textureUsage: 'render-attachment'});
        outputs[output] = {type: 'texture', format, extent};
      }
      function lower<Frame>(
        _step: GPUGraphStep,
        context: GPUGraphOperationLoweringContext<Frame>,
        label: string
      ) {
        const {graph, resolveTextureView} = context;
        function stream<Format extends GPUGraphVectorFormat>(source: string) {
          const vector = context.resolveVector<Format>(source);
          // Packing or one draw per chunk must be explicit.
          assert(vector.data.length === 1);
          return vector.data[0];
        }
        function record(reference: GraphDrawCommand): DrawCommandView {
          const words = stream<'uint32'>(reference.source);
          const {index, type} = reference;
          const size = getDrawRecordByteLength(type);
          assert(
            words.format === 'uint32' &&
              words.byteStride === 4 &&
              Number.isSafeInteger(index) &&
              index >= 0 &&
              (index + 1) * size <= words.length * 4
          );
          const byteOffset = words.byteOffset + index * size;
          return {
            type,
            buffer: words.buffer,
            byteOffset,
            instanceCount: graph.createDataView(words.buffer, {
              format: 'uint32',
              length: 1,
              byteOffset: byteOffset + 4
            })
          };
        }
        addDraw(graph, createPipeline, {
          id: label,
          ...(indirect ? {indirect: record(indirect)} : {draw: draw!}),
          attributes: Object.fromEntries(
            attributes.map(({name, source, stepMode}) => {
              const view = stream<Extract<GPUGraphVectorFormat, VertexFormat>>(source);
              assert(!isFixedSizeListGPUVectorFormat(view.format));
              return [name, {source: view, stepMode}];
            })
          ),
          indices: indices ? stream<'uint32'>(indices) : undefined,
          storage: Object.fromEntries(
            storage.map(({name, source, access}) => [name, {source: stream(source), access}])
          ),
          uniforms: Object.fromEntries(
            uniforms.map(({name, source}) => {
              const view = stream(source);
              // Uniform handles bind from the beginning of the buffer.
              assert(view.byteOffset === 0);
              return [name, {source: view.buffer}];
            })
          ),
          textures: Object.fromEntries(
            textures.map(({name, source}) => [name, {source: resolveTextureView(source)}])
          ),
          samplers,
          colors: colors.map(({output, clear}) => ({
            output: resolveTextureView<TextureFormatColor>(output),
            clear
          })),
          depth: depth && {
            output: resolveTextureView<TextureFormatDepthStencil>(depth.output),
            clear: depth.clear
          }
        });
      }
      return {
        id,
        type: 'draw',
        contract: {values, outputs},
        ...(attributes.length && !storage.length && !uniforms.length
          ? {[acceptsStridedRows]: true}
          : {}),
        backendLowerings: {
          lowerWebGPU: lower,
          ...(!indirect && !storage.length && {lowerWebGL: lower})
        }
      };
    },
    [gpuCommandGraphContribution]<Frame>(
      graph: GPUCommandGraph<Frame>,
      props: GPUCommandDrawProps
    ) {
      addDraw(graph, createPipeline, props);
      return {result: {}};
    }
  });
}

function addDraw<Frame>(
  graph: GPUCommandGraph<Frame>,
  createPipeline: CreatePipeline,
  props: GPUCommandDrawProps
) {
  const {id, indices, indirect, colors, depth} = props;
  const draw = props.draw && {...props.draw};
  assert(Boolean(draw) !== Boolean(indirect));
  if (draw) {
    // Direct counts must be unsigned integers and match the declared stream.
    assert((draw.vertexCount === undefined) !== (draw.indexCount === undefined));
    for (const count of [draw.vertexCount ?? draw.indexCount, draw.instanceCount ?? 1]) {
      assert(count !== undefined && Number.isInteger(count) && count >= 0 && count <= 0xffffffff);
    }
    if (indices) assert(draw.indexCount !== undefined && draw.indexCount <= indices.length);
  }
  // WebGL has no shader storage buffers or indirect draw calls.
  if (graph.device.type === 'webgl') assert(!Object.keys(props.storage ?? {}).length);

  assert(
    Boolean(indices) ===
      (indirect ? indirect.type === 'draw-indexed' : draw?.indexCount !== undefined)
  );
  if (indirect) {
    // Indirect records encode firstIndex relative to the beginning of the buffer.
    assert(graph.device.type === 'webgpu' && !indices?.byteOffset);
    const size = getDrawRecordByteLength(indirect.type);
    assert(
      indirect.byteOffset >= 0 &&
        indirect.byteOffset % 4 === 0 &&
        indirect.byteOffset + size <= indirect.buffer.byteLength
    );
  }
  if (indices) {
    if (indices.buffer.transient) assert(indices.buffer.indexType === indices.format);
    assert(
      (indices.format === 'uint32' || indices.format === 'uint16') &&
        indices.byteStride === (indices.format === 'uint32' ? 4 : 2) &&
        indices.byteOffset % indices.byteStride === 0
    );
  }
  const inputs = new GPURenderInputs(props);
  const colorAttachments = colors.map(color => color.output);
  const clearColors = colors.map(({clear}) =>
    clear === false ? (false as const) : new Float32Array(clear ?? [0, 0, 0, 0])
  );
  const clearDepth = depth?.clear ?? 1;
  graph.addRenderPass({
    id,
    inputs,
    resources: indices ? [{buffer: indices, usage: 'index'}] : [],
    attachments: {colorAttachments, depthStencilAttachment: depth?.output},
    compile: ({device}) => {
      const executable = createPipeline<Frame>(device, {
        id,
        inputs,
        draw,
        indices,
        colorAttachmentFormats: colorAttachments.map(view => view.format),
        depthStencilAttachmentFormat: depth?.output.format
      });
      return {...executable, getRenderPassProps: () => ({id, clearColors, clearDepth})};
    }
  });
}
