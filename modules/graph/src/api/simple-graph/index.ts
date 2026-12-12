// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

export {GPUSimpleGraph, CompiledGPUSimpleGraph} from './gpu-simple-graph';
export type {
  GPUSimpleGraphCompileOptions,
  GPUSimpleGraphRunOptions,
  GPUSimpleGraphNode
} from './gpu-simple-graph';

export {GPUSimpleGraphOperation} from './gpu-simple-graph-operation';
export type {GPUSimpleGraphEvaluator} from './gpu-simple-graph-operation';

export {
  GPUSimpleGraphUploadOperation,
  GPUSimpleGraphCopyOperation
} from './gpu-simple-graph-transfer';
export type {GPUSimpleGraphUploadProps} from './gpu-simple-graph-transfer';

export {
  GPUSimpleGraphValue,
  GPUSimpleGraphValueOperation,
  simpleGraphOperations
} from './gpu-simple-graph-value';
export type {GPUSimpleGraphOperations} from './gpu-simple-graph-value';

export {GPUEvaluationScope} from '../gpgpu/gpu-evaluation-scope';
export {getGPUDataEvaluator, GPUDataEvaluator} from '../gpgpu/gpu-data-evaluator';
export type {
  GPUDataEvaluatorEvaluateOptions,
  GPUDataEvaluatorFromGPUDataOptions,
  GPUDataEvaluatorFromGPUDataViewOptions,
  GPUDataEvaluatorInput,
  GPUDataEvaluatorProps,
  GPUDataEvaluatorTargetBuffer
} from '../gpgpu/gpu-data-evaluator';
export {getGPUVectorEvaluator, GPUVectorEvaluator} from '../gpgpu/gpu-vector-evaluator';
export type {
  GPUVectorEvaluatorEvaluateOptions,
  GPUVectorEvaluatorFromGPUDataEvaluatorsOptions,
  GPUVectorEvaluatorInput,
  GPUVectorEvaluatorMapGPUDataTransform,
  GPUVectorEvaluatorProps
} from '../gpgpu/gpu-vector-evaluator';

// Operations
export {
  abs,
  add,
  cos,
  divide,
  exp,
  log,
  multiply,
  pow,
  sin,
  sqrt,
  subtract,
  tan
} from '../gpgpu/operations/arithmetic';
export {extent} from '../gpgpu/operations/extent';
export {convertColorData} from '../gpgpu/operations/convert-colors';
export type {
  ColorInputFormat,
  ColorOutputFormat,
  ConvertColorsInputs,
  ConvertColorsProps
} from '../gpgpu/operations/convert-colors';
export {castData} from '../gpgpu/operations/cast-data';
export type {CastDataInputs, CastDataProps} from '../gpgpu/operations/cast-data';
export {dot} from '../gpgpu/operations/dot';
export {equalAll} from '../gpgpu/operations/equal-all';
export {interleave} from '../gpgpu/operations/interleave';
export {fround} from '../gpgpu/operations/fround';
export {gather} from '../gpgpu/operations/gather';
export {length} from '../gpgpu/operations/length';
export {segmentedMap} from '../gpgpu/operations/segmented-map';
export {select} from '../gpgpu/operations/select';
export {sequence} from '../gpgpu/operations/sequence';
export {swizzle} from '../gpgpu/operations/swizzle';

// Backends
export {backendRegistry} from '../gpgpu/backend-registry';
export type {BackendModule} from '../gpgpu/backend-registry';
export {Operation} from '../gpgpu/operation';
export type {OperationHandler, OperationHandlerResult} from '../gpgpu/operation';
export {cleanEvaluate} from '../gpgpu/utils/clean-evaluate';
export {cleanEvaluateSync} from '../gpgpu/utils/clean-evaluate';

export type {
  GPUEvaluatorInspection,
  GPUEvaluatorInspectionNode
} from '../gpgpu/gpu-evaluator-inspection';

export {
  inspectEvaluators as getGPUDataEvaluatorInspection,
  getGPUDataEvaluatorFormat
} from '../gpgpu/gpu-evaluator-inspection';

export {CompiledGPUSimpleExpressionGraph} from './compiled-gpu-expression-graph';

export type {
  GPUGraphScalarDescriptor,
  GPUGraphVectorDescriptor,
  GPUGraphValueDescriptor,
  GPUGraphValueRole
} from '../graph/gpu-graph-value';
export type {GPUGraphExecutionBindings} from '../graph/compiler/gpu-expression-plan';
