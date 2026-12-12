// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

export {
  CompiledGPUCommandGraph,
  GPUCommandGraph,
  GPUCommandGraphEncoding,
  GPUCommandGraphExecution,
  getGPUCommandGraphExecutionPlan,
  GPUGraphBufferHandle,
  GPUGraphDataView,
  GPUGraphExternalTextureHandle,
  GPUGraphTextureHandle,
  GPUGraphTextureView,
  GPUGraphVectorView
} from './gpu-command-graph';
export type {
  GPUCommandGraphCapabilities,
  GPUCommandGraphCompileContext,
  GPUCommandGraphCPUCondition,
  GPUCommandGraphComputeExecutable,
  GPUCommandGraphComputeNode,
  GPUCommandGraphCopyExecutable,
  GPUCommandGraphCopyNode,
  GPUCommandGraphEncodeContext,
  GPUCommandGraphEncodeOptions,
  GPUCommandGraphEncodingStats,
  GPUCommandGraphGPUIndirectCondition,
  GPUCommandGraphExecutionBudget,
  GPUCommandGraphExecutionLatencyPriority,
  GPUCommandGraphExecutionOptions,
  GPUCommandGraphExecutionPlan,
  GPUCommandGraphExecutionPlanStep,
  GPUCommandGraphExecutionPublicationPolicy,
  GPUCommandGraphExecutionStep,
  GPUCommandGraphNode,
  GPUCommandGraphNodeCondition,
  GPUCommandGraphNodeConditionPreflight,
  GPUCommandGraphNodeEncodingStats,
  GPUCommandGraphNodeTiming,
  GPUCommandGraphNodeType,
  GPUCommandGraphNodePreflight,
  GPUCommandGraphCompileOptions,
  GPUCommandGraphKernelMetadata,
  GPUCommandGraphResourceSummary,
  GPUCommandGraphNodePublication,
  GPUCommandGraphNodeWorkloadEstimate,
  GPUCommandGraphPreflightReport,
  GPUCommandGraphRenderExecutable,
  GPUCommandGraphRenderNode,
  GPUCommandGraphStats,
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
  GPUGraphTextureViewProps
} from './gpu-command-graph';
export {GPUCommandGraphExecutionBudgetController} from './diagnostics/gpu-command-graph-budget-controller';
export type {
  GPUCommandGraphExecutionBudgetControllerProps,
  GPUCommandGraphExecutionBudgetObservation
} from './diagnostics/gpu-command-graph-budget-controller';
export {
  GPUCommandGraphAutotuner,
  getGPUCommandGraphAdapterIdentity
} from './diagnostics/gpu-command-graph-autotuner';
export type {
  GPUCommandGraphAdapterIdentity,
  GPUCommandGraphAutotunerProps,
  GPUCommandGraphAutotuningProfile,
  GPUCommandGraphKernelCalibration,
  GPUCommandGraphKernelCandidate,
  GPUCommandGraphKernelObservation,
  GPUCommandGraphKernelSelection,
  GPUCommandGraphKernelSelectionRequest
} from './diagnostics/gpu-command-graph-autotuner';
export {GPUGraphFrame, GPUGraphFrameHistory} from './gpu-graph-frame-history';
export type {
  GPUGraphFrameHistoryBindings,
  GPUGraphFrameHistoryTexture
} from './gpu-graph-frame-history';
export {GPUTextureHistory} from './gpu-texture-history';
export type {GPUTextureHistoryProps} from './gpu-texture-history';
export {GPUCommandGraphInspector} from './diagnostics/gpu-command-graph-inspector';
export type {
  GPUCommandGraphInspectorCounterSnapshot,
  GPUCommandGraphInspectorDurationSnapshot,
  GPUCommandGraphInspectorEncoding,
  GPUCommandGraphInspectorGraph,
  GPUCommandGraphInspectorGraphSnapshot,
  GPUCommandGraphInspectorNodeIdentity,
  GPUCommandGraphInspectorNodeSnapshot,
  GPUCommandGraphInspectorObservableGraph,
  GPUCommandGraphInspectorObservation,
  GPUCommandGraphInspectorProps,
  GPUCommandGraphInspectorSnapshot,
  GPUCommandGraphInspectorStatsSnapshot
} from './diagnostics/gpu-command-graph-inspector';
export {
  createTransientVectorView,
  createTransientView,
  type GPURowSelectionMask,
  doGraphDataViewsOverlap,
  getViewBinding,
  getViewBindingRange,
  getViewElementOffset,
  validateMatchingVectorTopology,
  validatePackedUint32View,
  validatePackedView
} from './graph-data-view-utils';
export type {
  GPUScalarFormat,
  GPUGraphDataViewBinding,
  GPUGraphDataViewBindingRange
} from './graph-data-view-utils';
export {
  getBoundedDispatchLayout,
  getBoundedInvocationIndexSource,
  type GPUBoundedDispatchLayout
} from './gpu-dispatch-utils';

export {
  runGPUWorkgroupScanBenchmark,
  summarizeGPUWorkgroupScanBenchmarkSamples
} from './gpu-workgroup-scan-benchmark';
export type {
  GPUWorkgroupScanBenchmarkDistribution,
  GPUWorkgroupScanBenchmarkPathReport,
  GPUWorkgroupScanBenchmarkProps,
  GPUWorkgroupScanBenchmarkReport,
  GPUWorkgroupScanBenchmarkStrategy
} from './gpu-workgroup-scan-benchmark';
export {runGPUWorkgroupReductionBenchmark} from './gpu-workgroup-reduction-benchmark';
export type {
  GPUWorkgroupReductionBenchmarkPathReport,
  GPUWorkgroupReductionBenchmarkProps,
  GPUWorkgroupReductionBenchmarkReport,
  GPUWorkgroupReductionBenchmarkStrategy
} from './gpu-workgroup-reduction-benchmark';

export {runGPUTransposeBenchmark} from './gpu-transpose-benchmark';
export type {
  GPUTransposeBenchmarkPathReport,
  GPUTransposeBenchmarkProps,
  GPUTransposeBenchmarkReport,
  GPUTransposeBenchmarkStrategy
} from './gpu-transpose-benchmark';

export {runGPUFFT1DBenchmark} from './gpu-fft1d-benchmark';
export type {
  GPUFFT1DBenchmarkPathReport,
  GPUFFT1DBenchmarkProps,
  GPUFFT1DBenchmarkReport,
  GPUFFT1DBenchmarkStrategy
} from './gpu-fft1d-benchmark';

export {runGPUConvolutionBenchmark} from './gpu-convolution-benchmark';
export type {
  GPUConvolutionBenchmarkCase,
  GPUConvolutionBenchmarkCaseReport,
  GPUConvolutionBenchmarkPathReport,
  GPUConvolutionBenchmarkProps,
  GPUConvolutionBenchmarkReport,
  GPUConvolutionBenchmarkStrategy
} from './gpu-convolution-benchmark';

export {GPUReadbackRing, GPUReadbackTicket} from './gpu-readback-ring';
export type {GPUReadbackRingProps} from './gpu-readback-ring';

export {DrawCommandBuffer} from './draw-command-buffer';
export type {
  DrawCommand,
  DrawCommandBufferProps,
  DrawCommandBufferView,
  DrawIndexedCommand
} from './draw-command-buffer';

export {DispatchCommandBuffer} from './dispatch-command-buffer';
export type {DispatchCommand, DispatchCommandBufferProps} from './dispatch-command-buffer';

export {
  addGPUCommandNode,
  addGPUCommandNodes,
  createGPUComputeCommandNode,
  createGPUCopyCommandNode,
  createGPURenderCommandNode,
  gpuCommandGraphContribution
} from './gpu-command-node';
export type {
  GPUCommandGraphEntry,
  GPUCommandGraphContribution,
  GPUCommandGraphContributor,
  GPUCommandGraphNodeProducer
} from './gpu-command-node';
export {
  getGPUOperationTree,
  isGPUGraphCommandProducer,
  isGPUGraphStep
} from './gpu-operation';
export type {
  GPUGraphStep,
  GPUGraphOperationConstraints,
  GPUGraphOperationLike,
  GPUGraphOperationMetadata,
  GPUGraphOperationResource,
  GPUGraphOperationTree,
  GPUGraphOperationWorkload,
  GPUGraphEntry,
  GPUGraphCommandProducer
} from './gpu-operation';
export {isGPUControlFlowOperation} from './gpu-control-flow-operation';
export type {GPUGraphPredicate} from './gpu-control-flow-operation';
export {GPUGraph} from './gpu-graph';
export {
  GPUGraphScalar,
  GPUGraphVector,
  GPUGraphTexture,
  GPUGraphTextureViewRef
} from './gpu-graph-value';
export type {
  GPUGraphScalarFormat,
  GPUGraphVectorFormat,
  GPUGraphTextureProps
} from './gpu-graph-value';
export {GPUGraphCompiler} from './compiler/gpu-graph-compiler';
export type {
  GPUGraphBindings,
  GPUGraphCompilation,
  GPUGraphLoweredNode,
  GPUGraphLoweringReport
} from './compiler/gpu-graph-compiler';
export type {GPUGraphOperationLowering} from './compiler/gpu-graph-lowering';
export type {
  GPUGraphOperationLowerer,
  GPUGraphOperationLoweringContext,
  GPUGraphOperationLoweringDecision,
  GPUGraphBackendCapabilities
} from './compiler/gpu-graph-lowering';
export {inspectGPUGraphCompilation} from './diagnostics/gpu-graph-inspector';
export type {GPUGraphCompilationSummary} from './diagnostics/gpu-graph-inspector';
export {validateGPUGraph} from './compiler/gpu-graph-validation';
export type {
  GPUGraphValidationIssue,
  GPUGraphValidationReport
} from './compiler/gpu-graph-validation';
export {gpuScalarLiteral} from './gpu-semantic-state-operation';
export type {GPUScalarLiteralProps} from './gpu-semantic-state-operation';
export {gpuScalarArithmetic, gpuScalarCompare} from './gpu-semantic-scalar-operation';
export type {
  GPUScalarArithmeticProps,
  GPUScalarCompareProps
} from './gpu-semantic-scalar-operation';
export {gpuDotProduct, gpuMultiplyAdd} from './gpu-semantic-vector-operation';
export type {GPUDotProductProps, GPUMultiplyAddProps} from './gpu-semantic-vector-operation';
export {GPUGraphCSRMatrix, gpuSparseMatVec} from './gpu-semantic-spmv';
export type {GPUSparseMatVecProps} from './gpu-semantic-spmv';

export {GPUIncrementalExecution} from './gpu-incremental-execution';
export type {
  GPUIncrementalBatch,
  GPUIncrementalContext,
  GPUIncrementalExecutionProps,
  GPUIncrementalExecutionStats
} from './gpu-incremental-execution';

export type {GPUResourcePreview} from './diagnostics/gpu-resource-preview';

export {gpuRender} from './gpu-render-operation';
export type {GPURenderProps} from './gpu-render-operation';
export type {GPURenderOperationResources} from './gpu-render-operation';

export {gpuExpression} from './gpu-expression-operation';
export type {GPUExpressionProps, GPUExpressionAST} from './gpu-expression-operation';
export {CompiledGPUGraph, GPUGraphInvocation} from './compiled-gpu-graph';
export type {GPUGraphRunBindings, GPUGraphRunOptions} from './compiler/gpu-expression-plan';

export type {
  GPUGraphOperationContract,
  GPUGraphOperationValueReference,
  GPUGraphOperationValueUse,
  GPUGraphOperationVectorShape
} from './gpu-operation-contract';

export type {
  GPUGraphScalarDescriptor,
  GPUGraphVectorDescriptor,
  GPUGraphValueDescriptor,
  GPUGraphValueRole
} from './gpu-graph-value';
export type {GPUGraphExecutionBindings} from './compiler/gpu-expression-plan';
export type {
  GPUGraphOperationOutputDeclarations,
  GPUGraphOperationContractContext
} from './gpu-operation-contract';

export {gpuUpload, gpuCopy} from './gpu-transfer-operation';
export {gpuDrawFullscreen} from './gpu-fullscreen-draw-operation';
export type {GPUDrawFullscreenProps} from './gpu-fullscreen-draw-operation';
export type {GPUUploadProps, GPUCopyProps} from './gpu-transfer-operation';
export {gpuCompact} from './gpu-compaction-operation';
export type {GPUCompactProps} from './gpu-compaction-operation';

export {GPUGraphState} from './gpu-graph-state';
export type {GPUGraphStateBindings, GPUGraphStateOptions} from './gpu-graph-state';

export type {GPUGraphTextureDescriptor, GPUGraphTextureExtent} from './gpu-graph-value';
export type {
  GPUGraphTextureBinding,
  GPUGraphOutput,
  GPUGraphOutputs
} from './compiler/gpu-texture-plan';

export {cpuCallback} from './gpu-cpu-operation';
export type {CPUCallbackProps, GPUCPUArray, GPUCPUVector, GPUCPUResult} from './gpu-cpu-operation';

export {gpuGroupAggregate, gpuReduce} from './gpu-semantic-aggregation-operation';
export type {GPUGroupAggregateProps, GPUReduceProps} from './gpu-semantic-aggregation-operation';

export {GPUCommandGraphSubmissionPacer} from './diagnostics/gpu-command-graph-submission-pacer';
export type {GPUCommandGraphSubmissionPacerProps} from './diagnostics/gpu-command-graph-submission-pacer';

export type {GPUGraphFullscreenDrawNode} from './gpu-fullscreen-command';
export {GPURenderInputs} from './gpu-render-inputs';
export type {GPURenderInputsProps} from './gpu-render-inputs';

export {gpuCommand} from './gpu-command-operation';
export type {GPUCommandProps, GPUCommandContext} from './gpu-command-operation';
export {GPUBufferCapture} from './diagnostics/gpu-buffer-capture';
export type {GPUBufferCaptureProps} from './diagnostics/gpu-buffer-capture';

export {GPUIterationBatch} from './gpu-iteration-batch';
export type {GPUIterationBatchProps, GPUIterationBatchResult} from './gpu-iteration-batch';

export {setGPUComputeDispatchWorkgroups} from './gpu-command-dispatch-metadata';
export type {GPUComputeDispatchWorkgroups} from './gpu-command-dispatch-metadata';

export type {
  GPUGraphResultSelection,
  GPUGraphCompileOptions,
  GPUGraphSelectedResults
} from './gpu-result-selection';

export type {
  GPUGraphOperation,
  GPUGraphOperationBindings
} from './gpu-operation-definition';

export type {
  GPUGraphCopyRowsNode,
  GPUGraphCopyTextureNode,
  GPUGraphDispatchNode,
  GPUGraphWriteBufferNode
} from './gpu-declarative-command';

export {GPUGraphScope} from './gpu-graph-scope';
export type {GPUGraphIfOptions, GPUGraphLoopOptions, GPUGraphScopeOptions} from './gpu-graph-scope';

export {
  GPUGraphExecutable,
  type GPUGraphExecutableStats,
  type GPUGraphParameterUpdates,
  type GPUGraphResourceUpdates
} from './gpu-graph-executable';
