// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {valueDescriptors} from './graph/gpu-graph-value';

/** CPU and GPU data. */
export {GPUConstant, type GPUConstantProps} from './data/gpu-constant';
export {
  GPUData,
  type GPUDataChild,
  type GPUDataChildAt,
  type GPUDataFromBufferProps,
  type GPUDataReadbackMetadata
} from './data/gpu-data';
export {
  getBufferLayoutFromGPUDataStructFormat,
  isGPUDataStructFormat,
  type BufferLayoutFromGPUDataStructFormatOptions,
  type GPUDataFormat,
  type GPUDataStructField,
  type GPUDataStructFields,
  type GPUDataStructFormat,
  type GPUDataStructLayout
} from './data/gpu-data-format';
export {
  GPUDataView,
  makeGPUDataViewFromAttribute,
  type GPUDataViewBuffer,
  type GPUDataViewFromAttributeProps,
  type GPUDataViewProps
} from './data/gpu-data-view';
export {
  GPUVector,
  type GPUVectorBufferProps,
  type GPUVectorCreateProps,
  type GPUVectorDynamicBufferProps,
  type GPUVectorFromAppendableProps,
  type GPUVectorFromBufferProps,
  type GPUVectorFromDataProps,
  type GPUVectorFromInterleavedProps
} from './data/gpu-vector';
export {
  getGPUDataBuffersForLayout,
  getGPUDataByteOffsetsForLayout,
  getGPUVectorBuffer,
  getGPUVectorBuffersForLayout,
  getGPUVectorData,
  getRequiredGPUVector,
  type GPUVectorCollection
} from './data/gpu-vector-utils';
export {
  getGPUVectorElementFormat,
  getGPUVectorFormatInfo,
  isFixedSizeListGPUVectorFormat,
  isGPUVectorFormatCompatibleWithShaderType,
  isValueListGPUVectorFormat,
  isVertexListGPUVectorFormat,
  type FixedSizeList,
  type GPUVectorFormat,
  type GPUVectorFormatInfo,
  type ValueList,
  type VertexList
} from './data/gpu-vector-format';
export {
  getDataTypeByteLength,
  getDataTypeFromTypedArray,
  getTypedArrayFromDataType
} from '@luma.gl/core/api';
export {getGPUVectorChunks, type GPUVectorChunk} from './data/gpu-vector-chunks';
export type {GPUVectorLike, GPUVectorInput} from './data/gpu-vector-like';
export {CPUData, type CPUDataProps} from './data/cpu-data';
export {CPUVector, type CPUVectorProps} from './data/cpu-vector';
export {
  makeGPUVectorFromCPUVector,
  makeCPUVectorFromGPUVector
} from './data/cpu-gpu-vector-transfer';
export {
  getGPUVectorWGSLLayout,
  type GPUVectorWGSLFormat,
  type GPUVectorWGSLLayout,
  type GPUVectorWGSLScalarFormat
} from './data/gpu-vector-wgsl-layout';
export {convertCPUColors, resolveColorOutputFormat} from './data/color-conversion';
export type {ColorOutputFormat, ColorConversionOptions} from './data/color-conversion';

/** Tables and batch planning. */
export {
  GPU_TABLE_INDEX_COLUMN_NAME,
  isGPUTableIndexColumnName,
  type GPUField,
  type GPUSchema,
  type GPUTypeMap
} from './tables/gpu-schema';
export {
  GPURecordBatch,
  type GPUDataMap,
  type GPURecordBatchFromDataProps,
  type GPURecordBatchProps,
  type GPURecordBatchSourceInfo
} from './tables/gpu-record-batch';
export {
  GPUTable,
  type GPUColumn,
  type GPUColumnMap,
  type GPUTableDetachBatchesOptions,
  type GPUTableFromBatchesProps,
  type GPUTableFromColumnsProps,
  type GPUTableFromSchemaProps,
  type GPUTableFromVectorsProps,
  type GPUTablePackBatchesOptions,
  type GPUTableProps
} from './tables/gpu-table';
export {
  GPUTableBufferPlanner,
  type GPUTableBufferGroup,
  type GPUTableBufferGroupKind,
  type GPUTableBufferMapping,
  type GPUTableBufferPlan,
  type GPUTableBufferPlannerMode,
  type GPUTableBufferPlannerModelInfo,
  type GPUTableBufferPlannerProps,
  type GPUTableColumnDescriptor,
  type GPUTableColumnPriority,
  type GPUTablePlannedColumn
} from './tables/gpu-table-buffer-planner';
export {
  getGeneratedBufferBatchByteLimit,
  planGeneratedBufferBatches,
  type GeneratedBufferBatch,
  type GeneratedBufferBatchPlannerProps
} from './tables/generated-buffer-batches';

/** Shader bindings and table computation. */
export {GPURenderable} from './bindings/gpu-renderable';
export {
  GPUTableComputation,
  type GPUTableComputationBatch,
  type GPUTableComputationProps
} from './bindings/gpu-table-computation';
export {
  getGPUInputAttributeNames,
  validateGPUInputVectors,
  type GPUInputColumns,
  type GPUInputDeclaration,
  type GPUInputKind,
  type GPUInputSchema,
  type GPUInputVectors
} from './bindings/gpu-input-schema';
export {
  GPUTableShaderBindings,
  getGPUTableRowMultiplierFieldName,
  type GPUTableShaderBindingBatch,
  type GPUTableShaderBindingsProps
} from './bindings/gpu-table-shader-bindings';

/** Scenes, visibility and picking. */
export {
  makeGPUSceneFromCPUScene,
  makeGPUScenePartitionsFromGPUTable,
  type GPUSceneCPUAdapterContext,
  type GPUSceneCPUAdapterProps,
  type GPUSceneTableAdapterProps,
  type GPUSceneTableAdapterResult,
  type GPUSceneTableAdapterStats,
  type GPUSceneTableColumnNames,
  type GPUSceneTablePartition
} from './scene/gpu-scene-adapters';
export {
  GPUIndexPickingTarget,
  INDEX_PICKING_READBACK_BYTE_LENGTH,
  decodeGPUIndexPickInfo
} from './scene/gpu-index-picking-target';
export {GPUScene, GPU_SCENE_INVALID_REFERENCE} from './scene/gpu-scene';
export {GPUSceneDrawGeneration} from './scene/gpu-scene-draw-generation';
export type {GPUSceneRecord} from './scene/gpu-scene';
export {GPUSceneResourceGroups} from './scene/gpu-scene-resource-groups';
export {GPUVirtualGeometrySelection} from './scene/gpu-virtual-geometry-selection';
export {GPUVisibilityWorkflow} from './scene/gpu-visibility-workflow';
export type {GPUVisibilityWorkflowProps} from './scene/gpu-visibility-workflow';
export type {GPUVirtualGeometrySelectionProps} from './scene/gpu-virtual-geometry-selection';
export type {GPUSceneProps} from './scene/gpu-scene';
export type {GPUSceneDrawGenerationProps} from './scene/gpu-scene-draw-generation';
export type {GPUSceneResourceGroupsProps} from './scene/gpu-scene-resource-groups';
export type {GPUIndexPickingTargetProps} from './scene/gpu-index-picking-target';

/** Batch operations. */
export {GPUBatchHashIndex} from '../gpu-primitives/gpu-batch-hash-index';
export {GPUBatchSort} from '../gpu-primitives/gpu-batch-sort';
export type {GPUBatchSortProps} from '../gpu-primitives/gpu-batch-sort';
export type {GPUBatchHashIndexProps} from '../gpu-primitives/gpu-batch-hash-index';
export {GPUBatchHashJoin} from '../gpu-primitives/gpu-batch-hash-join';
export type {
  GPUBatchHashJoinProps,
  GPUBatchHashJoinStats
} from '../gpu-primitives/gpu-batch-hash-join';

/** GPU graph authoring and command execution. */
export {
  GPUCommandGraph,
  CompiledGPUCommandGraph,
  GPUCommandGraphEncoding,
  GPUCommandGraphExecution,
  getGPUCommandGraphExecutionPlan,
  GPUGraphBufferHandle,
  GPUGraphDataView,
  GPUGraphExternalTextureHandle,
  GPUGraphTextureHandle,
  GPUGraphTextureView,
  GPUGraphVectorView
} from './graph/gpu-command-graph';
export type {
  GPUCommandGraphCompileContext,
  GPUCommandGraphCapabilities,
  GPUCommandGraphCPUCondition,
  GPUCommandGraphComputeExecutable,
  GPUCommandGraphComputeNode,
  GPUCommandGraphCopyExecutable,
  GPUCommandGraphCopyNode,
  GPUCommandGraphEncodeContext,
  GPUCommandGraphEncodeOptions,
  GPUCommandGraphGPUIndirectCondition,
  GPUCommandGraphNode,
  GPUCommandGraphNodeCondition,
  GPUCommandGraphNodeConditionPreflight,
  GPUCommandGraphNodeEncodingStats,
  GPUCommandGraphNodePreflight,
  GPUCommandGraphCompileOptions,
  GPUCommandGraphKernelMetadata,
  GPUCommandGraphResourceSummary,
  GPUCommandGraphNodePublication,
  GPUCommandGraphNodeTiming,
  GPUCommandGraphNodeType,
  GPUCommandGraphNodeWorkloadEstimate,
  GPUCommandGraphPreflightReport,
  GPUCommandGraphRenderExecutable,
  GPUCommandGraphRenderNode,
  GPUCommandGraphResourceLifetime,
  GPUCommandGraphStats,
  GPUCommandGraphEncodingStats,
  GPUCommandGraphTimingReport,
  GPUGraphBufferDescriptor,
  GPUGraphBufferUsage,
  GPUGraphBufferUse,
  GPUGraphExternalTextureBinding,
  GPUGraphExternalTextureDescriptor,
  GPUGraphExternalTextureUse,
  GPUGraphFrameTextureBinding,
  GPUGraphImportedBuffer,
  GPUGraphImportedTexture,
  GPUGraphRenderPassAttachments,
  GPUGraphResourceUse,
  GPUGraphTextureAspect,
  GPUGraphTextureAllocationDescriptor,
  GPUGraphTextureDimension,
  GPUGraphTextureUsage,
  GPUGraphTextureUse,
  GPUGraphTextureViewProps,
  GPUCommandGraphExecutionBudget,
  GPUCommandGraphExecutionLatencyPriority,
  GPUCommandGraphExecutionPublicationPolicy,
  GPUCommandGraphExecutionOptions,
  GPUCommandGraphExecutionPlanStep,
  GPUCommandGraphExecutionPlan,
  GPUCommandGraphExecutionStep,
  GPUCommandGraphBuilder
} from './graph/gpu-command-graph';

export {GPUGraph} from './graph/gpu-graph';
export {
  GPUGraphScalar,
  GPUGraphVector,
  GPUGraphTexture,
  GPUGraphTextureViewRef
} from './graph/gpu-graph-value';
export type {
  GPUGraphScalarFormat,
  GPUGraphVectorFormat,
  GPUGraphTextureProps
} from './graph/gpu-graph-value';
export {GPUGraphCompiler} from './graph/compiler/gpu-graph-compiler';
export type {
  GPUGraphBindings,
  GPUGraphCompilation,
  GPUGraphLoweredNode,
  GPUGraphLoweringReport
} from './graph/compiler/gpu-graph-compiler';
export type {GPUGraphOperationLowering} from './graph/compiler/gpu-graph-lowering';
export type {
  GPUGraphOperationLowerer,
  GPUGraphOperationLoweringContext,
  GPUGraphOperationLoweringDecision,
  GPUGraphBackendCapabilities
} from './graph/compiler/gpu-graph-lowering';
export {validateGPUGraph} from './graph/compiler/gpu-graph-validation';
export type {
  GPUGraphValidationIssue,
  GPUGraphValidationReport
} from './graph/compiler/gpu-graph-validation';

export type {
  GPUGraphOperationContract,
  GPUGraphOperationValueReference,
  GPUGraphOperationValueUse,
  GPUGraphOperationVectorShape
} from './graph/gpu-operation-contract';
export {gpuCommandGraphContribution} from './graph/gpu-command-node';
export type {
  GPUCommandGraphContribution,
  GPUCommandGraphContributor,
  GPUCommandGraphEntry
} from './graph/gpu-command-node';
export type {
  GPUGraphEntry,
  GPUGraphStep,
  GPUGraphCommandProducer
} from './graph/gpu-operation';

export type {
  GPUGraphScalarDescriptor,
  GPUGraphVectorDescriptor,
  GPUGraphValueDescriptor,
  GPUGraphValueRole
} from './graph/gpu-graph-value';
export type {GPUGraphExecutionBindings} from './graph/compiler/gpu-expression-plan';
export type {
  GPUGraphOperationOutputDeclarations,
  GPUGraphOperationContractContext
} from './graph/gpu-operation-contract';

export type {
  GPUGraphFusionDecision,
  GPUGraphExecutionPlan,
  GPUGraphInvocationPlan,
  GPUGraphExecutionReport,
  GPUGraphTransfer
} from './graph/diagnostics/gpu-execution-report';
export {
  type GPUGraphBindingsFor,
  CompiledGPUGraph,
  GPUGraphInvocation
} from './graph/compiled-gpu-graph';

export {cpuCallback} from './graph/gpu-cpu-operation';
export type {GPUCPUArray, GPUCPUVector, GPUCPUResult} from './graph/gpu-cpu-operation';

export {gpuGroupAggregate, gpuReduce} from './graph/gpu-semantic-aggregation-operation';

export type {GPUGraphFullscreenDrawNode} from './graph/gpu-fullscreen-command';
export {GPURenderInputs} from './graph/gpu-render-inputs';
export type {GPURenderInputsProps} from './graph/gpu-render-inputs';

export type {
  GPUGraphResultSelection,
  GPUGraphCompileOptions,
  GPUGraphSelectedResults
} from './graph/gpu-result-selection';

export type {
  GPUGraphOperation,
  GPUGraphOperationBindings
} from './graph/gpu-operation-definition';

export {gpuExpression} from './graph/gpu-expression-operation';

export type {GPUExpressionProps, GPUExpressionAST} from './graph/gpu-expression-operation';

export type {
  GPUGraphRunBindings,
  GPUGraphRunOptions
} from './graph/compiler/gpu-expression-plan';

export {gpuUpload, gpuCopy} from './graph/gpu-transfer-operation';

export {gpuDrawFullscreen} from './graph/gpu-fullscreen-draw-operation';

export type {GPUDrawFullscreenProps} from './graph/gpu-fullscreen-draw-operation';

export type {GPUUploadProps, GPUCopyProps} from './graph/gpu-transfer-operation';

export {gpuCompact} from './graph/gpu-compaction-operation';

export type {GPUCompactProps} from './graph/gpu-compaction-operation';

export {GPUGraphState} from './graph/gpu-graph-state';

export type {GPUGraphStateBindings, GPUGraphStateOptions} from './graph/gpu-graph-state';

export type {GPUGraphTextureDescriptor, GPUGraphTextureExtent} from './graph/gpu-graph-value';

export type {
  GPUGraphTextureBinding,
  GPUGraphOutput,
  GPUGraphOutputs
} from './graph/compiler/gpu-texture-plan';

export type {CPUCallbackProps} from './graph/gpu-cpu-operation';

export type {
  GPUGroupAggregateProps,
  GPUReduceProps
} from './graph/gpu-semantic-aggregation-operation';

export {gpuCommand} from './graph/gpu-command-operation';

export type {
  GPUCommandOperation,
  GPUCommandProps,
  GPUCommandContext
} from './graph/gpu-command-operation';

export type {GPUCommandGraphNodeProducer} from './graph/gpu-command-node';

export {GPUGraphFrame, GPUGraphFrameHistory} from './graph/gpu-graph-frame-history';

export type {GPUGraphFrameHistoryTexture} from './graph/gpu-graph-frame-history';

export {gpuDotProduct, gpuMultiplyAdd} from './graph/gpu-semantic-vector-operation';

export type {GPUIncrementalBatch} from './graph/gpu-incremental-execution';

export {GPUIncrementalExecution} from './graph/gpu-incremental-execution';

export {GPUIterationBatch} from './graph/gpu-iteration-batch';

export type {
  GPURenderOperation,
  GPURenderOperationResources
} from './graph/gpu-render-operation';

export {GPUTextureHistory} from './graph/gpu-texture-history';

export {addGPUCommandNodes} from './graph/gpu-command-node';

export {
  createTransientView,
  getViewBinding,
  getViewBindingRange,
  getViewElementOffset
} from './graph/graph-data-view-utils';

export type {GPUGraphPredicate} from './graph/gpu-control-flow-operation';
export {gpuScalarLiteral} from './graph/gpu-semantic-state-operation';
export type {GPUScalarLiteralProps} from './graph/gpu-semantic-state-operation';
export {gpuScalarArithmetic, gpuScalarCompare} from './graph/gpu-semantic-scalar-operation';
export type {
  GPUScalarArithmeticProps,
  GPUScalarCompareProps
} from './graph/gpu-semantic-scalar-operation';
export type {
  GPUDotProductProps,
  GPUMultiplyAddProps
} from './graph/gpu-semantic-vector-operation';
export {GPUGraphCSRMatrix, gpuSparseMatVec} from './graph/gpu-semantic-spmv';
export type {GPUSparseMatVecProps} from './graph/gpu-semantic-spmv';
export {gpuRender} from './graph/gpu-render-operation';
export type {GPURenderProps} from './graph/gpu-render-operation';

export type {GPUTextureHistoryProps} from './graph/gpu-texture-history';

export type {GPUIncrementalExecutionProps} from './graph/gpu-incremental-execution';

export type {
  GPUIterationBatchProps,
  GPUIterationBatchResult
} from './graph/gpu-iteration-batch';

export type {
  KernelProps,
  KernelDispatchOptions,
  KernelDispatchIndirectOptions
} from '../execution/compute/kernel';

export {Kernel} from '../execution/compute/kernel';

export {RenderKernel} from '../execution/compute/render-kernel';

export type {
  RenderKernelProps,
  RenderKernelDrawOptions,
  RenderKernelIndirectDrawOptions
} from '../execution/compute/render-kernel';

export {getPlatformInfo} from '../execution/utils/get-platform-info';

export {DispatchCommandBuffer} from './graph/dispatch-command-buffer';

export {DrawCommandBuffer} from './graph/draw-command-buffer';

export type {DrawCommandBufferView} from './graph/draw-command-buffer';

export {GPUReadbackRing, GPUReadbackTicket} from './graph/gpu-readback-ring';

export type {GPUReadbackRingProps} from './graph/gpu-readback-ring';

export type {DrawCommandBufferProps} from './graph/draw-command-buffer';

export type {DispatchCommandBufferProps} from './graph/dispatch-command-buffer';

export type {
  GPUGraphCopyRowsNode,
  GPUGraphCopyTextureNode,
  GPUGraphDispatchNode,
  GPUGraphWriteBufferNode
} from './graph/gpu-declarative-command';

// Deprecated Deck alpha.3 compatibility exports. Keep on the 10.0 patch line.
/** @deprecated Pass scalar, vector or texture descriptors directly to the graph. */
export const gpuGraph = {...valueDescriptors};

/** @deprecated Use `graph.add(gpuGroupAggregate, props)`. */
export {GPUGraphGroupAggregation} from './graph/gpu-semantic-aggregation-operation';

export {GPUGraphScope} from './graph/gpu-graph-scope';
export type {
  GPUGraphIfOptions,
  GPUGraphLoopOptions,
  GPUGraphScopeOptions,
  GPUSubgraph
} from './graph/gpu-graph-scope';

export {
  DynamicBuffer,
  type DynamicBufferProps,
  DynamicTexture,
  type DynamicTextureProps
} from './dynamic-resources/index';

export {
  GPUGraphExecutable,
  type GPUGraphExecutableStats,
  type GPUGraphParameterUpdates,
  type GPUGraphResourceUpdates
} from './graph/gpu-graph-executable';

/** Inspection, capture, and execution tuning for GPU graphs. */
export {
  explainGPUGraph,
  traceGPUGraphOperation
} from './graph/diagnostics/gpu-graph-explanation';
export {inspectGPUGraphCompilation} from './graph/diagnostics/gpu-graph-inspector';

export type {GPUGraphCompilationSummary} from './graph/diagnostics/gpu-graph-inspector';

export {
  getGPUCommandGraphAdapterIdentity,
  type GPUCommandGraphAdapterIdentity,
  type GPUCommandGraphKernelCandidate,
  type GPUCommandGraphKernelCalibration,
  type GPUCommandGraphAutotuningProfile,
  type GPUCommandGraphAutotunerProps,
  type GPUCommandGraphKernelSelectionRequest,
  type GPUCommandGraphKernelSelection,
  type GPUCommandGraphKernelObservation,
  GPUCommandGraphAutotuner
} from './graph/diagnostics/gpu-command-graph-autotuner';

export {
  type GPUCommandGraphExecutionBudgetControllerProps,
  type GPUCommandGraphExecutionBudgetObservation,
  GPUCommandGraphExecutionBudgetController
} from './graph/diagnostics/gpu-command-graph-budget-controller';

export {
  type GPUCommandGraphInspectorGraph,
  type GPUCommandGraphInspectorEncoding,
  type GPUCommandGraphInspectorObservableGraph,
  type GPUCommandGraphInspectorObservation,
  type GPUCommandGraphInspectorNodeIdentity,
  type GPUCommandGraphInspectorProps,
  type GPUCommandGraphInspectorDurationSnapshot,
  type GPUCommandGraphInspectorCounterSnapshot,
  type GPUCommandGraphInspectorNodeSnapshot,
  type GPUCommandGraphInspectorStatsSnapshot,
  type GPUCommandGraphInspectorGraphSnapshot,
  type GPUCommandGraphInspectorSnapshot,
  GPUCommandGraphInspector
} from './graph/diagnostics/gpu-command-graph-inspector';

export {GPUBufferCapture} from './graph/diagnostics/gpu-buffer-capture';

export type {GPUBufferCaptureProps} from './graph/diagnostics/gpu-buffer-capture';

export {GPUCommandGraphSubmissionPacer} from './graph/diagnostics/gpu-command-graph-submission-pacer';

export type {GPUResourcePreview} from './graph/diagnostics/gpu-resource-preview';

export type {GPUCommandGraphSubmissionPacerProps} from './graph/diagnostics/gpu-command-graph-submission-pacer';

export {
  inspectGPUValueArena,
  formatGPUValueArenaLayout,
  type GPUValueArenaInfo,
  type GPUValueArenaSlotInfo
} from './graph/diagnostics/gpu-value-arena-inspector';
export {readGPUResourcePreview} from './graph/diagnostics/gpu-resource-preview';
