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

/** Explicit geometry and optional instance counts. */
type DirectDraw = (
  | {vertexCount: number; indexCount?: never}
  | {indexCount: number; vertexCount?: never}
) & {instanceCount?: number};
/** Choose direct counts or one indirect record. */
type DrawArguments<Indirect> =
  | {draw: DirectDraw; indirect?: never}
  | {draw?: never; indirect: Indirect};
/** RGBA attachment clear value. */
type ColorClear = readonly [number, number, number, number];
/** Named attachment with its logical texture descriptor. */
type Output<Format> = {output: string; format: Format; extent: GPUGraphTextureExtent};

/** Logical ports of a single draw. Each vector must resolve to one chunk. */
export type GPUDrawProps = DrawArguments<GraphDrawCommand> & {
  /** Unique graph step name. */
  id: string;
  /** Shader attributes and their vertex or instance streams. */
  attributes?: Record<string, {source: string; stepMode?: 'vertex' | 'instance'}>;
  /** Packed uint32 index stream for indexed draws. */
  indices?: string;
  /** WebGPU storage bindings and their access modes. */
  storage?: Record<string, {source: string; access: 'read' | 'read-write'}>;
  /** Uniform buffers bound from the beginning of each stream. */
  uniforms?: Record<string, {source: string}>;
  /** Sampled texture inputs by shader name. */
  textures?: Record<string, {source: string}>;
  /** Borrowed sampler bindings. */
  samplers?: GPURenderInputsProps['samplers'];
  /** Render targets in shader location order. */
  colors: readonly (Output<TextureFormatColor> & {clear?: ColorClear})[];
  /** Optional depth target and clear value. */
  depth?: Output<TextureFormatDepthStencil> & {clear?: number};
};

/** Concrete ports for a draw on a GPUCommandGraph. */
export type GPUCommandDrawProps = Omit<GPURenderInputsProps, 'indirect'> &
  DrawArguments<DrawCommandView> & {
    /** Unique render node name. */
    id: string;
    /** Color views in shader location order. Use false to load existing pixels. */
    colors: readonly {
      output: GPUGraphTextureView<TextureFormatColor>;
      clear?: ColorClear | false;
    }[];
    /** Optional depth view. Use false to load existing depth. */
    depth?: {output: GPUGraphTextureView<TextureFormatDepthStencil>; clear?: number | false};
  };

/** Pipeline state supplied to the engine once per compiled draw. */
export type GPUDrawPipeline = {
  /** Render node name. */
  id: string;
  /** Compiled attribute and resource bindings. */
  inputs: GPURenderInputs;
  /** Direct counts, omitted for an indirect draw. */
  draw?: DirectDraw;
  /** Target formats in shader location order. */
  colorAttachmentFormats: TextureFormatColor[];
  /** Format of the optional depth attachment. */
  depthStencilAttachmentFormat?: TextureFormatDepthStencil;
};

/** Build an engine executable for one compiled draw. */
type CreatePipeline = <Frame>(
  device: Device,
  pipeline: GPUDrawPipeline
) => GPUCommandGraphRenderExecutable<Frame>;

/** A draw definition accepted by named and command graphs. */
export interface GPUDrawOperation {
  /** Graph operation discriminator. */
  readonly type: 'draw';
  /** Declare a named draw. */
  configure(props: GPUDrawProps): GPUGraphStep;
  /** Register concrete views on a command graph. */
  [gpuCommandGraphContribution]<Frame>(
    graph: GPUCommandGraph<Frame>,
    props: GPUCommandDrawProps
  ): {result: object};
}

/** A reusable draw definition with named and concrete graph entry points. */
export function createDrawOperation(createPipeline: CreatePipeline): GPUDrawOperation {
  return Object.freeze({
    type: 'draw' as const,
    /** Declare the resource contract and lowering for a named draw. */
    configure(props: GPUDrawProps): GPUGraphStep {
      const configuration = snapshotDraw(props);
      const {id, indices, attributes, storage, uniforms, textures, colors, depth, indirect} =
        configuration;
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
      return {
        id,
        type: 'draw',
        contract: {values, outputs},
        [acceptsStridedRows]: new Set(
          attributes
            .map(attribute => attribute.source)
            .filter(
              source =>
                source !== indices &&
                source !== indirect?.source &&
                !storage.some(input => input.source === source) &&
                !uniforms.some(input => input.source === source)
            )
        ),
        backendLowerings: createDrawLowerings(configuration, createPipeline)
      };
    },
    /** Register a draw using concrete graph resources. */
    [gpuCommandGraphContribution]<Frame>(
      graph: GPUCommandGraph<Frame>,
      props: GPUCommandDrawProps
    ) {
      addDraw(graph, createPipeline, props);
      return {result: {}};
    }
  });
}

/** Copy mutable draw inputs while retaining borrowed samplers. */
function snapshotDraw(props: GPUDrawProps) {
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
  return {
    id,
    indices,
    samplers,
    attributes,
    storage,
    uniforms,
    textures,
    colors,
    depth,
    draw,
    indirect
  };
}

/** Resolve one physical stream without implicit packing. */
function resolveStream<Format extends GPUGraphVectorFormat>(
  resolveVector: GPUGraphOperationLoweringContext['resolveVector'],
  source: string
) {
  const vector = resolveVector<Format>(source);
  // Packing or one draw per chunk must be explicit.
  assert(vector.data.length === 1);
  return vector.data[0];
}

/** Resolve a packed indirect record and its count word from the same view. */
function resolveRecord<Frame>(
  context: GPUGraphOperationLoweringContext<Frame>,
  reference: GraphDrawCommand
): DrawCommandView {
  const words = resolveStream<'uint32'>(context.resolveVector, reference.source);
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
    instanceCount: context.graph.createDataView(words.buffer, {
      format: 'uint32',
      length: 1,
      byteOffset: byteOffset + 4
    })
  };
}

/** Bind one draw snapshot to each supported backend. */
function createDrawLowerings(
  configuration: ReturnType<typeof snapshotDraw>,
  createPipeline: CreatePipeline
): NonNullable<GPUGraphStep['backendLowerings']> {
  const lowerings: NonNullable<GPUGraphStep['backendLowerings']> = {
    /** Resolve the draw against the current compilation's resources. */
    lowerWebGPU(_step, context, label) {
      lowerDraw(configuration, createPipeline, context, label);
    }
  };
  if (!configuration.indirect && !configuration.storage.length)
    lowerings.lowerWebGL = lowerings.lowerWebGPU;
  return lowerings;
}

/** Lower a named draw into the command graph for this invocation. */
function lowerDraw<Frame>(
  configuration: ReturnType<typeof snapshotDraw>,
  createPipeline: CreatePipeline,
  context: GPUGraphOperationLoweringContext<Frame>,
  label: string
) {
  const {
    indices,
    samplers,
    attributes,
    storage,
    uniforms,
    textures,
    colors,
    depth,
    draw,
    indirect
  } = configuration;
  const {graph, resolveTextureView} = context;
  addDraw(graph, createPipeline, {
    id: label,
    ...(indirect ? {indirect: resolveRecord(context, indirect)} : {draw: draw!}),
    attributes: Object.fromEntries(
      attributes.map(({name, source, stepMode}) => {
        const view = resolveStream<Extract<GPUGraphVectorFormat, VertexFormat>>(
          context.resolveVector,
          source
        );
        assert(!isFixedSizeListGPUVectorFormat(view.format));
        return [name, {source: view, stepMode}];
      })
    ),
    indices: indices ? resolveStream<'uint32'>(context.resolveVector, indices) : undefined,
    storage: Object.fromEntries(
      storage.map(({name, source, access}) => [
        name,
        {source: resolveStream(context.resolveVector, source), access}
      ])
    ),
    uniforms: Object.fromEntries(
      uniforms.map(({name, source}) => {
        const view = resolveStream(context.resolveVector, source);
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

/** Validate concrete draw inputs and register a graph-owned render pass. */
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
    // The backing buffer may extend beyond the declared graph read. Indexed vertex
    // addresses depend on GPU data, but direct instance counts are still known.
    for (const {source, stepMode} of Object.values(props.attributes ?? {})) {
      const count = stepMode === 'instance' ? (draw.instanceCount ?? 1) : draw.vertexCount;
      if (count !== undefined) assert(count <= source.length);
    }
  }
  // WebGL has no shader storage buffers or indirect draw calls.
  if (graph.device.type === 'webgl') assert(!Object.keys(props.storage ?? {}).length);

  assert(
    Boolean(indices) ===
      (indirect ? indirect.type === 'draw-indexed' : draw?.indexCount !== undefined)
  );
  if (indirect) {
    assert(graph.device.type === 'webgpu');
    const size = getDrawRecordByteLength(indirect.type);
    assert(
      indirect.byteOffset >= 0 &&
        indirect.byteOffset % 4 === 0 &&
        indirect.byteOffset + size <= indirect.buffer.byteLength
    );
  }
  const inputs = new GPURenderInputs(props);
  const colorAttachments = colors.map(color => color.output);
  const clearColors = colors.map(({clear}) =>
    clear === false ? (false as const) : new Float32Array(clear ?? [0, 0, 0, 0])
  );
  const colorSettings = clearColors.every(color => color === false)
    ? {clearColor: false as const}
    : {clearColors};
  const clearDepth = depth?.clear ?? 1;
  graph.addRenderPass({
    id,
    inputs,
    attachments: {colorAttachments, depthStencilAttachment: depth?.output},
    compile: ({device}) => {
      const executable = createPipeline<Frame>(device, {
        id,
        inputs,
        draw,
        colorAttachmentFormats: colorAttachments.map(view => view.format),
        depthStencilAttachmentFormat: depth?.output.format
      });
      return {...executable, getRenderPassProps: () => ({id, ...colorSettings, clearDepth})};
    }
  });
}
