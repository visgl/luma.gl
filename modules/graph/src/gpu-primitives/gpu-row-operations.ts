// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert, Buffer, Texture} from '@luma.gl/core/api';
import {RenderKernel} from '../kernels/render-kernel';
import {
  acceptsStridedRows,
  rebindable,
  packedRowInputs,
  type GPUGraphOperationLoweringContext
} from '../api/graph/compiler/gpu-graph-lowering';
import type {
  GPUCommandGraph,
  GPUGraphDataView,
  GPUGraphVectorView
} from '../api/graph/commands/gpu-command-graph';
import {
  getBoundedDispatchLayout,
  getBoundedInvocationIndexSource
} from '../api/graph/commands/gpu-dispatch-utils';
import {
  createTransientView,
  getViewBindingRange,
  getViewElementOffset
} from '../api/graph/utils/graph-data-view-utils';
import type {GPUGraphOperationContract} from '../api/graph/gpu-operation-contract';
import {valueDescriptors} from '../api/graph/gpu-graph-value';
import {
  getGPUExpressionRowInfo,
  isGPUExpressionRowFormat
} from '../api/graph/expressions/gpu-expression-step';

/** Generate signed integer rows in global row order. */
export type GPUSequenceProps = {
  /** Optional operation identifier. */
  id?: string;
  /** Name of the generated vector. */
  output: string;
  /** Total row count. */
  length: number;
  /** First value, default zero. */
  start?: number;
  /** Signed increment, default one. */
  step?: number;
  /** Optional partition of the generated rows. */
  chunkLengths?: readonly number[];
};
/** Gather numeric rows by logical index across all chunks. */
export type GPUIndexedGatherProps = {
  /** Optional operation identifier. */
  id?: string;
  /** Vector of numeric rows. */
  input: string;
  /** Unsigned row indices. */
  indices: string;
  /** Result follows the index vector's partition. */
  output: string;
};
/** Map rows to segment IDs and offsets within those segments. */
export type GPUSegmentMapProps = {
  /** Optional operation identifier. */
  id?: string;
  /** Unsigned nondecreasing segment starts beginning at zero. */
  starts: string;
  /** Number of rows covered by the segments. */
  length: number;
  /** Name of the uint32x2 result. */
  output: string;
};
/** Compute bounds across finite float rows. */
export type GPUExtentProps = {
  /** Optional operation identifier. */
  id?: string;
  /** Float vector to reduce. */
  input: string;
  /** One float32x2 min/max pair per input component. */
  output: string;
};

type RowStep = {
  /** Independent partitions can be processed without global addressing. */
  partitioned?: boolean;
  [acceptsStridedRows]: true;
  [rebindable]: true;
  backendLowerings: {lowerWebGL: typeof lowerWebGL; lowerWebGPU: typeof lowerWebGPU};
  id: string;
  type: string;
  output: string;
  contract: GPUGraphOperationContract;
  build: <Parameters>(
    graph: GPUCommandGraph<Parameters>,
    inputs: GPUGraphDataView[],
    output: GPUGraphDataView,
    run: RunPass,
    rowOffset?: number
  ) => void;
  inputs: string[];
};
type RunPass = (
  inputs: GPUGraphDataView[],
  output: GPUGraphDataView,
  glsl: string,
  wgsl: string
) => void;
const SCRATCH_USAGE = Buffer.STORAGE | Buffer.COPY_SRC | Buffer.COPY_DST;

/** Physical bytes between the first and last useful word, excluding trailing padding. */
function rowSpan(view: GPUGraphDataView) {
  return view.length ? (view.length - 1) * view.byteStride + view.rowByteLength : 0;
}

/** Word addressing shared by WGSL storage reads and GLSL lookup texture fetches. */
function rowAddress(view: GPUGraphDataView) {
  const lanes = view.rowByteLength / 4;
  return view.rowByteLength === view.byteStride
    ? 'word'
    : `(word / ${lanes}u) * ${view.byteStride / 4}u + word % ${lanes}u`;
}

/** A direct read must fit the full physical span, including padding between rows. */
function fitsRowInput<Parameters>(graph: GPUCommandGraph<Parameters>, view: GPUGraphDataView) {
  if (view.byteOffset % 4 || view.byteStride % 4) return false;
  const {limits, type} = graph.device;
  return type === 'webgl'
    ? rowSpan(view) / 4 <= limits.maxTextureDimension2D ** 2
    : Boolean(view.buffer.usage & Buffer.STORAGE) &&
        getViewBindingRange(view).size <= limits.maxStorageBufferBindingSize;
}

/** Resolve the physical layout required by a random-access row operation. */
function packRows<Parameters>(
  context: GPUGraphOperationLoweringContext<Parameters>,
  id: string,
  vector: GPUGraphVectorView,
  write: boolean
) {
  const {graph} = context;
  const {limits, type} = graph.device;
  const [first] = vector.data;
  const size = vector.rowByteLength * Math.max(1, vector.length);
  if (type === 'webgpu' && size > limits.maxStorageBufferBindingSize)
    throw new Error(
      `${id} requires a ${size}-byte storage binding, exceeding maxStorageBufferBindingSize (${limits.maxStorageBufferBindingSize})`
    );
  if (size > limits.maxBufferSize)
    throw new Error(id + ' requires a contiguous working range of ' + size + ' bytes');
  if (vector.data.length === 1) {
    const dense = first.byteStride === first.rowByteLength;
    if (dense && !first.byteOffset && (type === 'webgl' || first.buffer.usage & Buffer.STORAGE))
      return first;
    if (!write && fitsRowInput(graph, first)) return first;
  }
  const cache = context[packedRowInputs];
  const previous = !write && cache?.get(vector);
  if (previous) return previous;
  const packed = createTransientView(graph, id, vector.format, vector.length, SCRATCH_USAGE);
  if (!write) {
    copyChunks(graph, id, vector, packed, false);
    cache?.set(vector, packed);
  }
  return packed;
}
function copyChunks<Parameters>(
  graph: GPUCommandGraph<Parameters>,
  id: string,
  vector: GPUGraphVectorView,
  packed: GPUGraphDataView,
  write: boolean
) {
  let offset = 0;
  for (const [index, chunk] of vector.data.entries()) {
    if (!chunk.length) continue;
    const span = graph.createDataView(packed.buffer, {
      format: packed.format,
      length: chunk.length,
      byteOffset: offset
    });
    graph.add({
      command: 'copyRows',
      id: id + '-copy-' + index,
      source: write ? span : chunk,
      destination: write ? chunk : span
    });
    offset += chunk.length * packed.rowByteLength;
  }
}
function lowerRows<Parameters>(
  operation: RowStep,
  context: GPUGraphOperationLoweringContext<Parameters>,
  webgl: boolean
) {
  const {graph} = context;
  const result = context.resolveVector(operation.output);
  if (!result.length) return;
  let pass = 0;
  const run: RunPass = (sources, destination, glsl, wgsl) => {
    const id = operation.id + '-pass-' + pass++;
    const shaderSource = webgl
      ? renderRows(graph, id, sources, destination, glsl)
      : dispatchRows(graph, id, sources, destination, wgsl);
    context.recordDecision({
      operationId: operation.id,
      operationType: operation.type,
      lowering: webgl ? 'webgl-transform-feedback' : 'webgpu-compute',
      reason: 'Generate one row per invocation',
      shaderSource
    });
  };
  // Sequence partitions are independent. Preserve global indices even across empty chunks.
  const directOutput = result.data.every(
    chunk =>
      !chunk.byteOffset &&
      chunk.byteStride === chunk.rowByteLength &&
      (webgl ||
        (Boolean(chunk.buffer.usage & Buffer.STORAGE) &&
          rowSpan(chunk) <= graph.device.limits.maxStorageBufferBindingSize))
  );
  if (operation.type === 'sequence' && directOutput) {
    let rowOffset = 0;
    for (const chunk of result.data) {
      if (chunk.length) operation.build(graph, [], chunk, run, rowOffset);
      rowOffset += chunk.length;
    }
    return;
  }
  const vectors = operation.inputs.map(name => context.resolveVector(name));
  // Matching partitions can run separately without forming a global working range.
  if (
    operation.partitioned &&
    directOutput &&
    result.data.length > 1 &&
    vectors.every(
      vector =>
        vector.data.length === result.data.length &&
        vector.data.every(
          (chunk, index) => chunk.length === result.data[index].length && fitsRowInput(graph, chunk)
        )
    )
  ) {
    for (const [index, chunk] of result.data.entries()) {
      if (chunk.length)
        operation.build(
          graph,
          vectors.map(vector => vector.data[index]),
          chunk,
          run
        );
    }
    return;
  }
  const inputs = vectors.map((vector, index) =>
    packRows(context, operation.id + '-input-' + index, vector, false)
  );
  const output = packRows(context, operation.id + '-result', result, true);
  operation.build(graph, inputs, output, run);
  if (output !== result.data[0]) copyChunks(graph, operation.id, result, output, true);
}
function lowerWebGL<Parameters>(
  operation: RowStep,
  context: GPUGraphOperationLoweringContext<Parameters>
) {
  lowerRows(operation, context, true);
}
function lowerWebGPU<Parameters>(
  operation: RowStep,
  context: GPUGraphOperationLoweringContext<Parameters>
) {
  lowerRows(operation, context, false);
}

function dispatchRows<Parameters>(
  graph: GPUCommandGraph<Parameters>,
  id: string,
  inputs: GPUGraphDataView[],
  output: GPUGraphDataView,
  body: string
) {
  const layout = getBoundedDispatchLayout(
    id,
    output.length,
    64,
    graph.device.limits.maxComputeWorkgroupsPerDimension
  );
  const declarations = inputs.map((input, index) => {
    const address = rowAddress(input);
    return `@group(0) @binding(${index + 1}) var<storage,read> source${index}:array<u32>;
fn read${index}(word:u32)->u32 {return source${index}[${getViewElementOffset(input)}u + ${address}];}`;
  });
  const source = `@group(0) @binding(0) var<storage,read_write> result:array<u32>;
${declarations.join('\n')}
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) workgroupId: vec3u, @builtin(local_invocation_index) localInvocationIndex:u32){
 ${getBoundedInvocationIndexSource(layout, 64)}
 let row=index;
 if(row>=${output.length}u){return;}
 ${body}
}`;
  graph.add({
    command: 'dispatch',
    id,
    source,
    workgroups: [layout.x, layout.y, layout.z],
    bindings: [
      {name: 'result', buffer: output, usage: 'storage-write'},
      ...inputs.map((buffer, index) => ({
        name: 'source' + index,
        buffer,
        usage: 'storage-read' as const
      }))
    ]
  });
  return source;
}

/** Preserve exact 32-bit words during GPU buffer-to-texture transfers. */
function lookupTexture<Parameters>(
  graph: GPUCommandGraph<Parameters>,
  id: string,
  input: GPUGraphDataView
) {
  const words = rowSpan(input) / 4;
  const limit = graph.device.limits.maxTextureDimension2D;
  const width = Math.max(1, Math.min(words, limit));
  const height = Math.max(1, Math.ceil(words / width));
  if (height > limit)
    throw new Error(
      id + ' requires ' + words + ' lookup texels, exceeding the device texture limit'
    );
  const texture = graph.createTransientTexture({
    id,
    format: 'r32uint',
    width,
    height,
    usage: Texture.COPY_DST | Texture.SAMPLE
  });
  if (words)
    graph.addCopyPass({
      id: id + '-upload',
      resources: [
        {buffer: input, usage: 'copy-source'},
        {texture, usage: 'copy-destination'}
      ],
      compile: () => ({
        encode: ({commandEncoder, getBuffer, getTexture}) => {
          const rows = Math.floor(words / width);
          const options = {sourceBuffer: getBuffer(input), destinationTexture: getTexture(texture)};
          commandEncoder.copyBufferToTexture({
            ...options,
            byteOffset: input.byteOffset,
            size: [width, rows, 1],
            bytesPerRow: width * 4,
            rowsPerImage: rows
          });
          if (words % width)
            commandEncoder.copyBufferToTexture({
              ...options,
              origin: [0, rows, 0],
              byteOffset: input.byteOffset + rows * width * 4,
              size: [words % width, 1, 1],
              bytesPerRow: (words % width) * 4,
              rowsPerImage: 1
            });
        },
        destroy() {}
      })
    });
  return {texture, width};
}

function renderRows<Parameters>(
  graph: GPUCommandGraph<Parameters>,
  id: string,
  inputs: GPUGraphDataView[],
  output: GPUGraphDataView,
  body: string
) {
  const sources = inputs.map((input, index) =>
    lookupTexture(graph, id + '-lookup-' + index, input)
  );
  const lanes = output.rowByteLength / 4;
  const vertexSource = `#version 300 es
precision highp float;
precision highp int;
${sources
  .map(
    ({width}, index) => `uniform highp usampler2D source${index};
uint read${index}(uint word){uint i=${rowAddress(inputs[index])};return texelFetch(source${index},ivec2(i%${width}u,i/${width}u),0).r;}`
  )
  .join('\n')}
flat out ${lanes === 1 ? 'uint' : 'uvec' + lanes} resultValue;
void main(){
 gl_Position=vec4(0.,0.,0.,1.);
 uint row=uint(gl_VertexID);
 ${body}
}`;
  graph.addRenderPass({
    id,
    resources: [
      ...sources.map(({texture}) => ({texture, usage: 'sampled' as const})),
      {buffer: output, usage: 'storage-write'}
    ],
    compile: ({device}) => {
      const kernel = new RenderKernel(device, {
        vertexSource,
        fragmentSource:
          '#version 300 es\nprecision highp float;out vec4 color;void main(){color=vec4(0.);}',
        topology: 'point-list',
        bufferLayout: [],
        varyings: ['resultValue'],
        bufferMode: 0x8c8c
      });
      const layout = kernel.pipeline.shaderLayout;
      const vertexArray = device.createVertexArray({shaderLayout: layout, bufferLayout: []});
      return {
        getRenderPassProps: () => ({
          discard: true,
          clearColor: false,
          clearDepth: false,
          clearStencil: false
        }),
        encode: ({renderPass, getBuffer, getTexture}) => {
          const feedback = device.createTransformFeedback({
            layout,
            buffers: {
              resultValue: {
                buffer: getBuffer(output),
                byteOffset: 0,
                byteLength: output.length * output.rowByteLength
              }
            }
          });
          try {
            const bindings = Object.fromEntries(
              sources.map(({texture}, index) => ['source' + index, getTexture(texture)])
            );
            kernel.draw(renderPass, {
              vertexArray,
              bindings,
              vertexCount: output.length,
              instanceCount: 1,
              transformFeedback: feedback
            });
          } finally {
            feedback.destroy();
          }
        },
        destroy() {
          vertexArray.destroy();
          kernel.destroy();
        }
      };
    }
  });
  return vertexSource;
}

/** Generate signed 32-bit rows, wrapping modulo 2^32. */
export const gpuSequence = {
  type: 'sequence',
  lowerWebGL,
  lowerWebGPU,
  configure({
    output,
    id = output + '-sequence',
    start = 0,
    step = 1,
    length,
    chunkLengths
  }: GPUSequenceProps): RowStep {
    assert(
      Number.isSafeInteger(length) &&
        length >= 0 &&
        Number.isSafeInteger(start) &&
        Number.isSafeInteger(step)
    );
    if (chunkLengths)
      assert(
        chunkLengths.every(count => Number.isSafeInteger(count) && count >= 0) &&
          chunkLengths.reduce((sum, count) => sum + count, 0) === length
      );
    const shape = {length, chunkLengths: chunkLengths?.slice()};

    return {
      id,
      type: 'sequence',
      [acceptsStridedRows]: true,
      [rebindable]: true,
      backendLowerings: gpuSequence,
      inputs: [],
      output,
      contract: {
        outputs: {[output]: valueDescriptors.vector('sint32', shape)},
        values: [{value: output, access: 'write', shape, bufferUsage: Buffer.COPY_DST}]
      },
      build(_graph, inputs, destination, run, rowOffset = 0) {
        const expression = `${start >>> 0}u + (row + ${rowOffset >>> 0}u) * ${step >>> 0}u`;
        run(inputs, destination, `resultValue=${expression};`, `result[row]=${expression};`);
      }
    };
  }
} as const;

/** Read rows by global unsigned index. Missing rows become zeros. */
export const gpuGather = {
  type: 'gather',
  lowerWebGL,
  lowerWebGPU,
  configure({output, input, indices, id = output + '-gather'}: GPUIndexedGatherProps): RowStep {
    return {
      id,
      type: 'gather',
      [acceptsStridedRows]: true,
      [rebindable]: true,
      backendLowerings: gpuGather,
      inputs: [input, indices],
      output,
      contract: {
        outputs: ({getValue}) => {
          const source = getValue(input),
            keys = getValue(indices);
          assert(
            source.type === 'vector' &&
              isGPUExpressionRowFormat(source.format) &&
              keys.type === 'vector' &&
              keys.format === 'uint32'
          );
          return {
            [output]: valueDescriptors.vector(source.format, {
              length: keys.length,
              chunkLengths: keys.chunkLengths
            })
          };
        },
        values: [
          {value: input, access: 'read', bufferUsage: Buffer.COPY_SRC},
          {value: indices, access: 'read', bufferUsage: Buffer.COPY_SRC},
          {value: output, access: 'write', shape: {like: indices}, bufferUsage: Buffer.COPY_DST}
        ]
      },
      build(_graph, inputs, destination, run) {
        const lanes = destination.rowByteLength / 4;
        const components = Array.from({length: lanes}, (_, index) => `key*${lanes}u+${index}u`);
        const type = lanes === 1 ? 'uint' : 'uvec' + lanes;
        const count = inputs[0].length;
        if (!count) {
          run(
            [],
            destination,
            `resultValue=${type}(0u);`,
            `for(var lane=0u;lane<${lanes}u;lane++){result[row*${lanes}u+lane]=0u;}`
          );
          return;
        }
        run(
          inputs,
          destination,
          `uint key=read1(row); resultValue=key<${count}u ? ${type}(${components.map(component => 'read0(' + component + ')').join(',')}) : ${type}(0u);`,
          `let key=read1(row);
            for(var lane=0u;lane<${lanes}u;lane++){
              var word=0u;
              if(key<${count}u){word=read0(key*${lanes}u+lane);}
              result[row*${lanes}u+lane]=word;
            }`
        );
      }
    };
  }
} as const;

/** Find the last segment starting at or before each row, skipping empty segments. */
export const gpuSegmentMap = {
  type: 'segment-map',
  lowerWebGL,
  lowerWebGPU,
  configure({output, starts, length, id = output + '-segments'}: GPUSegmentMapProps): RowStep {
    assert(Number.isSafeInteger(length) && length >= 0);
    return {
      id,
      type: 'segment-map',
      [acceptsStridedRows]: true,
      [rebindable]: true,
      backendLowerings: gpuSegmentMap,
      inputs: [starts],
      output,
      contract: {
        outputs: ({getValue}) => {
          const source = getValue(starts);
          assert(source.type === 'vector' && source.format === 'uint32');
          return {[output]: valueDescriptors.vector('uint32x2', {length})};
        },
        values: [
          {value: starts, access: 'read', bufferUsage: Buffer.COPY_SRC},
          {value: output, access: 'write', shape: {length}, bufferUsage: Buffer.COPY_DST}
        ]
      },
      build(_graph, inputs, destination, run) {
        const count = inputs[0].length;
        assert(count > 0);
        run(
          inputs,
          destination,
          `uint low=0u,high=${count}u;
 while(low+1u<high){uint mid=low+(high-low)/2u;if(read0(mid)<=row){low=mid;}else{high=mid;}}
 resultValue=uvec2(low,row-read0(low));`,
          `var low=0u; var high=${count}u;
 while(low+1u<high){let mid=low+(high-low)/2u;if(read0(mid)<=row){low=mid;}else{high=mid;}}
 result[2u*row]=low;result[2u*row+1u]=row-read0(low);`
        );
      }
    };
  }
} as const;

/** Reduce each channel in blocks, then reduce the resulting pairs on the same device. */
export const gpuExtent = {
  type: 'extent',
  lowerWebGL,
  lowerWebGPU,
  configure({output, input, id = output + '-extent'}: GPUExtentProps): RowStep {
    return {
      id,
      type: 'extent',
      [acceptsStridedRows]: true,
      [rebindable]: true,
      backendLowerings: gpuExtent,
      inputs: [input],
      output,
      contract: {
        outputs: ({getValue}) => {
          const source = getValue(input);
          assert(
            source.type === 'vector' &&
              isGPUExpressionRowFormat(source.format) &&
              source.format.startsWith('float32')
          );
          const length = getGPUExpressionRowInfo(source.format).components;
          return {[output]: valueDescriptors.vector('float32x2', {length, chunkLengths: [length]})};
        },
        values: [
          {value: input, access: 'read', bufferUsage: Buffer.COPY_SRC},
          {value: output, access: 'write', bufferUsage: Buffer.COPY_DST}
        ]
      },
      build(graph, [source], destination, run) {
        const lanes = source.rowByteLength / 4;
        let count = source.length;
        assert(count > 0);
        let pairs = false;
        while (true) {
          const blocks = Math.ceil(count / 128);
          const target =
            blocks === 1
              ? destination
              : createTransientView(
                  graph,
                  id + '-blocks-' + blocks,
                  'float32x2',
                  blocks * lanes,
                  SCRATCH_USAGE
                );
          const word = `(i*${lanes}u+row%${lanes}u)*${pairs ? 2 : 1}u`;
          const end = `min(first+128u,${count}u)`;
          run(
            [source],
            target,
            `uint first=(row/${lanes}u)*128u;
 float lo=uintBitsToFloat(0x7f7fffffu),hi=-lo;
 for(uint i=first;i<${end};++i){
 lo=min(lo,uintBitsToFloat(read0(${word})));
 hi=max(hi,uintBitsToFloat(read0(${word}+${pairs ? 1 : 0}u)));}
 resultValue=floatBitsToUint(vec2(lo,hi));`,
            `let first=(row/${lanes}u)*128u;
 var lo=bitcast<f32>(0x7f7fffffu); var hi=-lo;
 for(var i=first;i<${end};i++){
 lo=min(lo,bitcast<f32>(read0(${word})));
 hi=max(hi,bitcast<f32>(read0(${word}+${pairs ? 1 : 0}u)));}
 result[row*2u]=bitcast<u32>(lo);result[row*2u+1u]=bitcast<u32>(hi);`
          );
          if (blocks === 1) break;
          source = target;
          count = blocks;
          pairs = true;
        }
      }
    };
  }
} as const;

/** Pack float columns into one row, including rows wider than four components. */
export type GPUInterleaveProps = {
  /** Optional operation identifier. */
  id?: string;
  /** Float columns with equal row counts, in component order. */
  inputs: readonly string[];
  /** Single-row input columns repeated for every row of the other inputs. */
  broadcast?: readonly string[];
  /** Name of the packed output. */
  output: string;
};

/** Pack the columns of equal-length float vectors, preserving the first input partition. */
export const gpuInterleave = {
  type: 'interleave',
  lowerWebGL,
  lowerWebGPU,
  configure({
    inputs,
    broadcast = [],
    output,
    id = output + '-interleave'
  }: GPUInterleaveProps): RowStep {
    assert(inputs.length > 0);
    const names = [...new Set(inputs)];
    const slots = inputs.map(input => names.indexOf(input));
    const repeat = names.map(name => broadcast.includes(name));
    const shapeSource = names.find(name => !broadcast.includes(name)) ?? names[0];
    return {
      id,
      type: 'interleave',
      [acceptsStridedRows]: true,
      [rebindable]: true,
      backendLowerings: gpuInterleave,
      partitioned: !repeat.some(Boolean),
      inputs: names,
      output,
      contract: {
        outputs: ({getValue}) => {
          const columns = names.map(name => {
            const column = getValue(name);
            assert(
              column.type === 'vector' &&
                isGPUExpressionRowFormat(column.format) &&
                column.format.startsWith('float32')
            );
            return getGPUExpressionRowInfo(column.format).components;
          });
          const width = slots.reduce((sum, slot) => sum + columns[slot], 0);
          return {
            [output]: valueDescriptors.vector(
              width === 1
                ? 'float32'
                : width === 2
                  ? 'float32x2'
                  : width === 3
                    ? 'float32x3'
                    : width === 4
                      ? 'float32x4'
                      : `fixed-size-list<float32,${width}>`
            )
          };
        },
        values: [
          ...names.map(value => ({value, access: 'read' as const, bufferUsage: Buffer.COPY_SRC})),
          {value: output, access: 'write', shape: {like: shapeSource}, bufferUsage: Buffer.COPY_DST}
        ]
      },
      build(graph, sources, destination, run) {
        assert(
          sources.every(
            (source, index) => source.length === (repeat[index] ? 1 : destination.length)
          )
        );
        const width = destination.rowByteLength / 4;
        const words = graph.createDataView(destination.buffer, {
          format: 'uint32',
          length: destination.length * width
        });
        let offset = 0;
        const lanes = slots.map(slot => {
          const count = sources[slot].rowByteLength / 4;
          const base = repeat[slot] ? '0u' : `(row/${width}u)*${count}u`;
          const index = `${base}+row%${width}u-${offset}u`;
          offset += count;
          return {slot, index, end: offset};
        });
        const glsl = lanes
          .map(
            ({slot, index, end}) =>
              `if(row%${width}u<${end}u){resultValue=read${slot}(${index});return;}`
          )
          .join('\n');
        const wgsl = lanes
          .map(
            ({slot, index, end}) =>
              `if(row%${width}u<${end}u){result[row]=read${slot}(${index});return;}`
          )
          .join('\n');
        run(sources, words, glsl, wgsl);
      }
    };
  }
} as const;
