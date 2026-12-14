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
type NamedDraw = DrawArguments<GraphDrawCommand> & {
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
};

/** Attachments shared by all draws in one named pass. */
type NamedPass = {
  /** Unique graph step name. */
  id: string;
  /** Render targets in shader location order. */
  colors: readonly (Output<TextureFormatColor> & {clear?: ColorClear})[];
  /** Optional depth target and clear value. */
  depth?: Output<TextureFormatDepthStencil> & {clear?: number};
};

/** Logical inputs and outputs of one model. */
export type GPUDrawProps = NamedDraw & NamedPass;

/** Concrete input views and counts for one model. */
type CommandDraw = Omit<GPURenderInputsProps, 'indirect'> & DrawArguments<DrawCommandView>;

/** Concrete graph views shared by a render pass. */
type CommandPass = {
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

/** Concrete inputs and outputs of one model. */
export type GPUCommandDrawProps = CommandDraw & CommandPass;

/** Ordered model draws sharing one set of named graph attachments. */
export type GPUScenePassProps = NamedPass & {
  /** Models are prepared before the pass and drawn in declaration order. */
  draws: readonly (NamedDraw & {model: GPUDrawOperation})[];
};

/** Ordered model draws sharing concrete command graph attachments. */
export type GPUCommandScenePassProps = CommandPass & {
  /** Each occurrence supplies its own bindings, counts and model definition. */
  draws: readonly (CommandDraw & {model: GPUDrawOperation})[];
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

/** Internal bridge from a declarative model to its compiled executable. */
const drawPipeline = Symbol.for('@luma.gl/graph/draw-pipeline');

/** A draw definition accepted by named and command graphs. */
export interface GPUDrawOperation {
  /** Graph operation discriminator. */
  readonly type: 'draw';
  /** @internal Factory shared by single draws and scenes. */
  readonly [drawPipeline]?: CreatePipeline;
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
  const model: GPUDrawOperation = {
    type: 'draw',
    [drawPipeline]: createPipeline,
    /** Configure one named model draw. */
    configure(props) {
      return configurePass('draw', props, [{...props, model}]);
    },
    /** Register one concrete model draw. */
    [gpuCommandGraphContribution](graph, props) {
      addPass(graph, props, [{...props, model}]);
      return {result: {}};
    }
  };
  return Object.freeze(model);
}

/** Draw multiple graph-native models into a single shared render pass. */
export const gpuScenePass = {
  /** Semantic operation discriminator. */
  type: 'scene',
  /** Emit a portable scene with direct draws. */
  lowerWebGL: lowerPass,
  /** Emit a WebGPU scene with direct or indirect draws. */
  lowerWebGPU: lowerPass,
  /** Declare named attachment outputs and all model inputs. */
  configure(props: GPUScenePassProps): ConfiguredPass {
    return configurePass('scene', props, props.draws);
  },
  /** Bind concrete views without importing or owning the caller's resources. */
  [gpuCommandGraphContribution]<Frame>(
    graph: GPUCommandGraph<Frame>,
    props: GPUCommandScenePassProps
  ) {
    addPass(graph, props, props.draws);
    return {result: {}};
  }
} as const;

/** Captured inputs and shared attachments resolved by the selected backend. */
interface ConfiguredPass extends GPUGraphStep {
  /** Draw snapshots in submission order. */
  readonly draws: readonly ReturnType<typeof snapshotDraw>[];
  /** Color outputs in shader location order. */
  readonly colors: NamedPass['colors'];
  /** Shared depth attachment. */
  readonly depth?: NamedPass['depth'];
}

/** Capture per-occurrence input bindings and declare shared attachments once. */
function configurePass(
  type: 'draw' | 'scene',
  pass: NamedPass,
  entries: GPUScenePassProps['draws']
): ConfiguredPass {
  // An empty scene has no model to compile.
  assert(entries.length);
  const {id} = pass;
  const colors = structuredClone(pass.colors);
  const depth = structuredClone(pass.depth);
  const draws = entries.map(snapshotDraw);
  const values: GPUGraphOperationValueUse[] = [];
  const outputs: Record<string, GPUGraphTextureDescriptor> = Object.create(null);
  for (const {indices, attributes, storage, uniforms, textures, indirect} of draws) {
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
  }
  // Any packed use of a stream takes precedence over its vertex uses.
  const strided = new Set(draws.flatMap(draw => draw.attributes.map(input => input.source)));
  for (const use of values) {
    if (use.bufferUsage !== Buffer.VERTEX && typeof use.value === 'string')
      strided.delete(use.value);
  }
  for (const {output, format, extent} of [...colors, ...(depth ? [depth] : [])]) {
    assert(!outputs[output]);
    values.push({value: output, access: 'write', textureUsage: 'render-attachment'});
    outputs[output] = {type: 'texture', format, extent};
  }
  return {
    id,
    type,
    metadata: {workload: {drawCount: draws.length}},
    contract: {values, outputs},
    [acceptsStridedRows]: strided,
    draws,
    colors,
    depth,
    backendLowerings: draws.every(draw => !draw.indirect && !draw.storage.length)
      ? gpuScenePass
      : {lowerWebGPU: lowerPass}
  };
}

/** Copy mutable draw inputs while retaining borrowed samplers and immutable models. */
function snapshotDraw(props: GPUScenePassProps['draws'][number]) {
  const {model, indices} = props;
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
  const draw = props.draw && {...props.draw};
  const indirect = props.indirect && {...props.indirect};
  return {
    model,
    indices,
    samplers,
    attributes,
    storage,
    uniforms,
    textures,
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

/** Resolve the shared outputs once and lower all models on the selected backend. */
function lowerPass<Frame>(
  pass: ConfiguredPass,
  context: GPUGraphOperationLoweringContext<Frame>,
  label: string
): void {
  const {draws, colors, depth} = pass;
  const {resolveTextureView} = context;
  addPass(
    context.graph,
    {
      id: label,
      colors: colors.map(({output, clear}) => ({
        output: resolveTextureView<TextureFormatColor>(output),
        clear
      })),
      depth: depth && {
        output: resolveTextureView<TextureFormatDepthStencil>(depth.output),
        clear: depth.clear
      }
    },
    draws.map(draw => resolveDraw(draw, context))
  );
}

/** Resolve one model occurrence independently of the pass attachments. */
function resolveDraw<Frame>(
  configuration: ReturnType<typeof snapshotDraw>,
  context: GPUGraphOperationLoweringContext<Frame>
): GPUCommandScenePassProps['draws'][number] {
  const {indices, samplers, attributes, storage, uniforms, textures, draw, indirect} =
    configuration;
  const {resolveTextureView} = context;
  return {
    model: configuration.model,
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
    samplers
  };
}

/** Validate direct and indirect ranges before adding any graph nodes. */
function prepareDraw(device: Device, props: GPUCommandScenePassProps['draws'][number]) {
  const {indices, indirect} = props;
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
  if (device.type === 'webgl') assert(!Object.keys(props.storage ?? {}).length);

  assert(
    Boolean(indices) ===
      (indirect ? indirect.type === 'draw-indexed' : draw?.indexCount !== undefined)
  );
  if (indirect) {
    assert(device.type === 'webgpu');
    const size = getDrawRecordByteLength(indirect.type);
    assert(
      indirect.byteOffset >= 0 &&
        indirect.byteOffset % 4 === 0 &&
        indirect.byteOffset + size <= indirect.buffer.byteLength
    );
  }
  const inputs = new GPURenderInputs(props);

  const createPipeline = props.model[drawPipeline];
  // Scenes require graph-native model definitions.
  assert(createPipeline);
  return {inputs, draw, createPipeline};
}

/** A WebGPU render pass cannot mix writable storage and read-only uses of one buffer. */
function collectSceneResources(draws: readonly ReturnType<typeof prepareDraw>[]) {
  const resources = draws.flatMap(draw => draw.inputs.getResourceUses());
  const access = new Map<string, boolean>();
  for (const resource of resources) {
    if (!('buffer' in resource)) continue;
    const buffer = 'buffer' in resource.buffer ? resource.buffer.buffer : resource.buffer;
    const writable = resource.usage === 'storage-read-write';
    // Use separate passes for a storage producer and its vertex or indirect consumer.
    assert(!access.has(buffer.id) || access.get(buffer.id) === writable);
    access.set(buffer.id, writable);
  }
  return resources;
}

/** Add one render node with the union of all model dependencies. */
function addPass<Frame>(
  graph: GPUCommandGraph<Frame>,
  pass: CommandPass,
  entries: GPUCommandScenePassProps['draws']
) {
  // An empty scene has no model to compile.
  assert(entries.length);
  const {id, colors, depth} = pass;
  const draws = entries.map(entry => prepareDraw(graph.device, entry));
  const depthStencilAttachment = depth?.output;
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
    workload: {operation: draws.length === 1 ? 'draw' : 'scene', commandCount: draws.length},
    ...(draws.length === 1 ? {inputs: draws[0].inputs} : {resources: collectSceneResources(draws)}),
    attachments: {colorAttachments, depthStencilAttachment},
    /** Compile every model before publishing the pass executable. */
    compile({device}) {
      const executables: GPUCommandGraphRenderExecutable<Frame>[] = [];
      try {
        for (const [index, {inputs, draw, createPipeline}] of draws.entries()) {
          executables.push(
            createPipeline<Frame>(device, {
              id: draws.length === 1 ? id : id + '/' + index,
              inputs,
              draw,
              colorAttachmentFormats: colorAttachments.map(view => view.format),
              depthStencilAttachmentFormat: depthStencilAttachment?.format
            })
          );
        }
      } catch (error) {
        for (const executable of executables) executable.destroy?.();
        throw error;
      }
      return {
        prepare: context => {
          for (const executable of executables) executable.prepare?.(context);
        },
        getRenderPassProps: () => ({id, ...colorSettings, clearDepth}),
        encode: context => {
          for (const executable of executables) executable.encode(context);
        },
        destroy: () => {
          for (const executable of executables) executable.destroy?.();
        }
      };
    }
  });
}
