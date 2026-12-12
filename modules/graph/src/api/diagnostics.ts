// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Inspection, capture, and execution tuning for GPU graphs. */
export {
  explainGPUGraph,
  traceGPUGraphOperation
} from '../gpu-core/diagnostics/gpu-graph-explanation';
export {inspectGPUGraphCompilation} from '../gpu-core/diagnostics/gpu-graph-inspector';

export type {GPUGraphCompilationSummary} from '../gpu-core/diagnostics/gpu-graph-inspector';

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
} from '../gpu-core/gpu-command-graph-autotuner';

export {
  type GPUCommandGraphExecutionBudgetControllerProps,
  type GPUCommandGraphExecutionBudgetObservation,
  GPUCommandGraphExecutionBudgetController
} from '../gpu-core/gpu-command-graph-budget-controller';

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
} from '../gpu-core/diagnostics/gpu-command-graph-inspector';

export {GPUBufferCapture} from '../gpu-core/diagnostics/gpu-buffer-capture';

export type {GPUBufferCaptureProps} from '../gpu-core/diagnostics/gpu-buffer-capture';

export {GPUCommandGraphSubmissionPacer} from '../gpu-core/gpu-command-graph-submission-pacer';

export type {GPUResourcePreview} from '../gpu-core/gpu-resource-preview';

export type {GPUCommandGraphSubmissionPacerProps} from '../gpu-core/gpu-command-graph-submission-pacer';
