// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

export {GPUEvaluationScope} from './gpu-evaluation-scope';
export {getGPUDataEvaluator, GPUDataEvaluator} from './gpu-data-evaluator';
export type {
  GPUDataEvaluatorEvaluateOptions,
  GPUDataEvaluatorFromGPUDataOptions,
  GPUDataEvaluatorFromGPUDataViewOptions,
  GPUDataEvaluatorInput,
  GPUDataEvaluatorProps,
  GPUDataEvaluatorTargetBuffer
} from './gpu-data-evaluator';
export {getGPUVectorEvaluator, GPUVectorEvaluator} from './gpu-vector-evaluator';
export type {
  GPUVectorEvaluatorEvaluateOptions,
  GPUVectorEvaluatorFromGPUDataEvaluatorsOptions,
  GPUVectorEvaluatorInput,
  GPUVectorEvaluatorMapGPUDataTransform,
  GPUVectorEvaluatorProps
} from './gpu-vector-evaluator';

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
} from './operations/arithmetic';
export {extent} from './operations/extent';
export {convertColorData} from './operations/convert-colors';
export type {
  ColorInputFormat,
  ColorOutputFormat,
  ConvertColorsInputs,
  ConvertColorsProps
} from './operations/convert-colors';
export {castData} from './operations/cast-data';
export type {CastDataInputs, CastDataProps} from './operations/cast-data';
export {dot} from './operations/dot';
export {equalAll} from './operations/equal-all';
export {interleave} from './operations/interleave';
export {fround} from './operations/fround';
export {gather} from './operations/gather';
export {length} from './operations/length';
export {segmentedMap} from './operations/segmented-map';
export {select} from './operations/select';
export {sequence} from './operations/sequence';
export {swizzle} from './operations/swizzle';

// Backends
export {backendRegistry} from './backend-registry';
export type {BackendModule} from './backend-registry';
export {Operation} from './operation';
export type {OperationHandler, OperationHandlerResult} from './operation';
export {cleanEvaluate} from './utils/clean-evaluate';
export {cleanEvaluateSync} from './utils/clean-evaluate';

export type {
  GPUEvaluatorInspection,
  GPUEvaluatorInspectionNode
} from './gpu-evaluator-inspection';

export {
  inspectEvaluators as getGPUDataEvaluatorInspection,
  getGPUDataEvaluatorFormat
} from './gpu-evaluator-inspection';
