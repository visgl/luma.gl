// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Device} from '../device';
import type {Shader} from './shader';
import {RenderPipeline, type RenderPipelineProps} from './render-pipeline';
import {log} from '../../utils/log';

/**
 * A placeholder pipeline that a prewarm scope gives to a pipeline owner.
 *
 * Inside `PipelineFactory.beginPrewarm()`, the factory issues the native link of each shared
 * WebGL program and returns this pipeline in place of a linked one. It has an empty shader
 * layout and it never draws. Owners such as `Model` replace it with a real pipeline after the
 * scope ends. The real pipeline then finds the program in the shared program cache.
 */
export class PendingRenderPipeline extends RenderPipeline {
  override get [Symbol.toStringTag](): string {
    return 'PendingRenderPipeline';
  }

  readonly device: Device;
  readonly handle: null = null;
  readonly vs: Shader;
  readonly fs: Shader | null;

  constructor(device: Device, props: RenderPipelineProps) {
    super(device, {...props, shaderLayout: {attributes: [], bindings: []}});
    this.device = device;
    this.vs = props.vs!;
    this.fs = props.fs ?? null;
  }

  /** A pending pipeline is pending until its owner replaces it. */
  override get isPending(): boolean {
    return true;
  }

  draw(): boolean {
    log.once(1, `${this}: a prewarm pipeline does not draw`)();
    return false;
  }
}
