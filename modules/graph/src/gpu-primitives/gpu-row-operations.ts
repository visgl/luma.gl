// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert, Buffer, Texture} from '@luma.gl/core/api';
import {RenderKernel} from '../kernels/render-kernel';
import {getGPUVectorFormatInfo} from '../api/data/gpu-vector-format';
import type {GPUGraphOperationLoweringContext} from '../api/graph/compiler/gpu-graph-lowering';
import type {
  GPUCommandGraph,
  GPUGraphDataView,
  GPUGraphVectorView
} from '../api/graph/commands/gpu-command-graph';
import {createTransientView} from '../api/graph/utils/graph-data-view-utils';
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
  backendLowerings: {lowerWebGL: typeof lowerWebGL; lowerWebGPU: typeof lowerWebGPU};
  id: string;
  type: string;
  output: string;
  contract: GPUGraphOperationContract;
  build: <Parameters>(
    graph: GPUCommandGraph<Parameters>,
    inputs: GPUGraphDataView[],
    output: GPUGraphDataView,
    run: RunPass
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

/** Materialize a global address space only for operations requiring random access. */
function packRows<Parameters>(
  graph: GPUCommandGraph<Parameters>,
  id: string,
  vector: GPUGraphVectorView,
  write: boolean
) {
  if (graph.device.type === 'webgpu') {
    const byteLength =
      Math.max(1, vector.length) * getGPUVectorFormatInfo(vector.format).byteLength;
    const bindingLimit = graph.device.limits.maxStorageBufferBindingSize;
    if (byteLength > bindingLimit) {
      throw new Error(
        `${id} requires a ${byteLength}-byte storage binding, exceeding maxStorageBufferBindingSize (${bindingLimit})`
      );
    }
  }
  const [first] = vector.data;
  if (vector.data.length === 1 && !first.byteOffset && first.byteStride === first.rowByteLength)
    return first;
  const packed = createTransientView(graph, id, vector.format, vector.length, SCRATCH_USAGE);
  if (!write) copyChunks(graph, id, vector, packed, false);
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
  const inputs = operation.inputs.map((name, index) =>
    packRows(graph, operation.id + '-input-' + index, context.resolveVector(name), false)
  );
  const output = packRows(graph, operation.id + '-result', result, true);
  let pass = 0;
  operation.build(graph, inputs, output, (sources, destination, glsl, wgsl) => {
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
  });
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
  const groups = Math.ceil(output.length / 64);
  const width = Math.min(groups, graph.device.limits.maxComputeWorkgroupsPerDimension);
  const source = `@group(0) @binding(0) var<storage,read_write> result:array<u32>;
${inputs.map((_, index) => `@group(0) @binding(${index + 1}) var<storage,read> source${index}:array<u32>;`).join('\n')}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) position:vec3<u32>){
 let row=position.x+position.y*${width * 64}u;
 if(row>=${output.length}u){return;}
 ${body}
}`;
  graph.add({
    command: 'dispatch',
    id,
    source,
    workgroups: [width, Math.ceil(groups / width), 1],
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
  const words = (input.length * input.rowByteLength) / 4;
  const limit = graph.device.limits.maxTextureDimension2D;
  const width = Math.max(1, Math.min(words, limit));
  const height = Math.max(1, Math.ceil(words / width));
  assert(height <= limit);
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
            size: [width, rows, 1],
            bytesPerRow: width * 4,
            rowsPerImage: rows
          });
          if (words % width)
            commandEncoder.copyBufferToTexture({
              ...options,
              origin: [0, rows, 0],
              byteOffset: rows * width * 4,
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
uint read${index}(uint i){return texelFetch(source${index},ivec2(i%${width}u,i/${width}u),0).r;}`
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
    const expression = `${start >>> 0}u + row * ${step >>> 0}u`;
    return {
      id,
      type: 'sequence',
      backendLowerings: gpuSequence,
      inputs: [],
      output,
      contract: {
        outputs: {[output]: valueDescriptors.vector('sint32', shape)},
        values: [{value: output, access: 'write', shape, bufferUsage: Buffer.COPY_DST}]
      },
      build(_graph, inputs, destination, run) {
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
          `let key=source1[row];
            for(var lane=0u;lane<${lanes}u;lane++){
              var word=0u;
              if(key<${count}u){word=source0[key*${lanes}u+lane];}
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
 while(low+1u<high){let mid=low+(high-low)/2u;if(source0[mid]<=row){low=mid;}else{high=mid;}}
 result[2u*row]=low;result[2u*row+1u]=row-source0[low];`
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
 lo=min(lo,bitcast<f32>(source0[${word}]));
 hi=max(hi,bitcast<f32>(source0[${word}+${pairs ? 1 : 0}u]));}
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
      backendLowerings: gpuInterleave,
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
              `if(row%${width}u<${end}u){result[row]=source${slot}[${index}];return;}`
          )
          .join('\n');
        run(sources, words, glsl, wgsl);
      }
    };
  }
} as const;
