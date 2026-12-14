// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {planExpressionStep, resolveExpressionShape} from '../compiler/gpu-expression-validation';
import {planExpressionFusion} from '../compiler/gpu-expression-fusion';
import {planStateUpdate} from '../compiler/gpu-state-update';
import {GPUExpressionKernel} from './gpu-expression-kernel';
import {WebGLExpressionKernel} from './webgl-expression-kernel';
import {
  expressionPlanner,
  pureExpression,
  supportsStateUpdate,
  GPUExpressionStep,
  type GPUExpression,
  type GPUExpressionProps,
  parsedExpression,
  parseGPUExpression,
  normalizeGPUExpression,
  type GPUExpressionAST,
  getGPUExpressionReferences,
  isGPUExpressionRowFormat,
  getGPUExpressionFormat,
  isGPUExpressionFormat
} from './gpu-expression-step';
import {valueDescriptors} from '../gpu-graph-value';
import type {GPUGraphOperationContract} from '../gpu-operation-contract';

export {
  GPUExpressionStep,
  parsedExpression,
  parseGPUExpression,
  getGPUExpressionReferences,
  getGPUExpressionFormat,
  isGPUExpressionFormat,
  getGPUExpressionRowInfo,
  isGPUExpressionRowFormat,
  makeGPUExpressionRowFormat,
  type GPUExpression,
  type GPUExpressionAST,
  type GPUExpressionFormat,
  type GPUExpressionProps,
  type GPUExpressionRowFormat
} from './gpu-expression-step';

/** Configured occurrence retaining its shared operation definition. */
export class GPUExpressionOperation extends GPUExpressionStep {
  /** @internal Eligible for elimination and sharing when the result is private. */
  readonly [pureExpression] = true;
  /** Keep kernel imports optional and exclude subclasses with custom implementations. @internal */
  get [supportsStateUpdate](): boolean {
    return Object.getPrototypeOf(this) === GPUExpressionOperation.prototype;
  }
  /** Capture the selected parser and backend support for this occurrence. */
  constructor(
    props: GPUExpressionProps,
    readonly definition: GPUExpressionDefinition
  ) {
    super(props);
  }
}

/** Only callers supplying a syntax tree can omit parsing. */
type ASTProps = Omit<GPUExpressionProps, 'expression'> & {expression: GPUExpressionAST};

/** Compiler hooks common to all expression variants. @internal */
export type GPUExpressionDefinition = {
  /** Shared planner for mixed expression programs. */
  readonly [expressionPlanner]: typeof planner;
  /** WebGPU kernel constructor. */
  readonly lowerWebGPU: typeof GPUExpressionKernel;
  /** Optional transform-feedback implementation. */
  readonly lowerWebGL?: typeof WebGLExpressionKernel;
  /** Evaluate the contract using the parser selected for this step. */
  getContract(
    props: GPUExpressionProps
  ): GPUGraphOperationContract & {[parsedExpression]: GPUExpression};
};

/** Shared expression passes stay independent of parsing and backend selection. */
const planner = {planExpressionStep, resolveExpressionShape, planExpressionFusion, planStateUpdate};

/** Build a definition whose static imports determine the retained implementations. */
function createExpressionDefinition<
  Props extends GPUExpressionProps,
  Backend extends typeof WebGLExpressionKernel | undefined
>(normalize: (expression: Props['expression']) => GPUExpression, lowerWebGL: Backend) {
  const definition = {
    /** @internal */
    [expressionPlanner]: planner,
    /** Backend-specific compiled kernel implementations. */
    lowerWebGPU: GPUExpressionKernel,
    lowerWebGL,
    /** Semantic discriminator for planning and diagnostics. */
    type: 'expression',
    /** Resolve the configured expression and its logical inputs and outputs. */
    getContract(props: Props): GPUGraphOperationContract & {[parsedExpression]: GPUExpression} {
      return getExpressionContract(props, normalize(props.expression));
    },
    /** Capture a configured occurrence for graph.add. */
    configure(props: Props): GPUExpressionOperation {
      return new GPUExpressionOperation(props, definition);
    }
  } as const;
  return definition;
}

/** Numeric expressions from source strings or syntax trees on WebGPU and WebGL. */
export const gpuExpression = /* @__PURE__ */ createExpressionDefinition<
  GPUExpressionProps,
  typeof WebGLExpressionKernel
>(parseGPUExpression, WebGLExpressionKernel);

/** Pre-parsed expressions on WebGPU and WebGL, without the string parser. */
export const gpuExpressionFromAST = /* @__PURE__ */ createExpressionDefinition<
  ASTProps,
  typeof WebGLExpressionKernel
>(normalizeGPUExpression, WebGLExpressionKernel);

/** Numeric expressions from source strings or syntax trees on WebGPU only. */
export const gpuExpressionWebGPU = /* @__PURE__ */ createExpressionDefinition<
  GPUExpressionProps,
  undefined
>(parseGPUExpression, undefined);

/** Pre-parsed expressions without either the string parser or the WebGL implementation. */
export const gpuExpressionFromASTWebGPU = /* @__PURE__ */ createExpressionDefinition<
  ASTProps,
  undefined
>(normalizeGPUExpression, undefined);

/** Derive result formats and shapes from normalized expression references. */
function getExpressionContract(
  props: GPUExpressionProps,
  expression: GPUExpression
): GPUGraphOperationContract & {[parsedExpression]: GPUExpression} {
  const references = getGPUExpressionReferences(expression);
  return {
    [parsedExpression]: expression,
    outputs: ({getValue}) => {
      const inputs = references.map(name => {
        const value = getValue(name);
        if (value.type === 'texture') throw new Error('Numeric expressions cannot read textures');
        if (!isGPUExpressionRowFormat(value.format))
          throw new Error(`Unsupported expression format for "${name}"`);
        return {
          name,
          type: value.type,
          format: value.format,
          shape: value.type === 'vector' ? value : undefined
        };
      });
      const format = getGPUExpressionFormat(
        expression,
        new Map(inputs.map(({name, format}) => [name, format]))
      );
      const shapes = inputs.flatMap(input => (input.shape ? [input.shape] : []));
      const length = shapes.find(shape => shape.length !== undefined)?.length;
      const chunkLengths = shapes.find(shape => shape.chunkLengths)?.chunkLengths;
      for (const shape of shapes) {
        if (length !== undefined && shape.length !== undefined && shape.length !== length)
          throw new Error('Expression requires matching vector lengths');
        if (
          chunkLengths &&
          shape.chunkLengths &&
          (shape.chunkLengths.length !== chunkLengths.length ||
            shape.chunkLengths.some((count, index) => count !== chunkLengths[index]))
        )
          throw new Error('Expression requires matching vector chunk boundaries');
      }
      const vector = shapes.length > 0;
      // A multi-component constant is a one-row vector, not a scalar.
      return {
        [props.output]:
          vector || !isGPUExpressionFormat(format)
            ? valueDescriptors.vector(format, vector ? {length, chunkLengths} : {length: 1})
            : valueDescriptors.scalar(format)
      };
    },
    values: [
      ...references.map(value => ({
        value,
        access: 'read' as const
      })),
      {value: props.output, access: 'write'}
    ]
  };
}
