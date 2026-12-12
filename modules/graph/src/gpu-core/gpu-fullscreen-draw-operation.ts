// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {GPUShaderPassKernel} from './gpu-shader-pass-kernel';
import {gpuGraphOperationConfiguration} from './gpu-operation-definition';
import {GPUFullscreenDrawStep, type GPUDrawFullscreenProps} from './gpu-fullscreen-draw-step';
export * from './gpu-fullscreen-draw-step';

/** Configured occurrence retaining its shared operation definition. */
export class GPUFullscreenDrawOperation extends GPUFullscreenDrawStep {
  /** @internal The imported definition owns backend code. */
  get definition(): typeof gpuDrawFullscreen {
    return gpuDrawFullscreen;
  }
}

/** Describe a fullscreen shader pass over graph textures. */
export const gpuDrawFullscreen = {
  /** Backend-specific compiled kernel implementations. */
  lower: {webgpu: GPUShaderPassKernel},
  /** Stable operation discriminator. */
  type: 'fullscreen-draw',
  /** Capture the configuration for one occurrence. */
  [gpuGraphOperationConfiguration](props: GPUDrawFullscreenProps): GPUFullscreenDrawOperation {
    return new GPUFullscreenDrawOperation(props);
  }
} as const;
