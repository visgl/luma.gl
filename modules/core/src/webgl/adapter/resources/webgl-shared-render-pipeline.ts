// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {GL} from '../../../webgl-constants/index';
import {SharedRenderPipeline, log, type SharedRenderPipelineProps} from '../../../api/index';

import {isGLSamplerType} from '../converters/webgl-shadertypes';
import type {WebGLDevice} from '../webgl-device';
import type {WEBGLShader} from './webgl-shader';

const LOG_PROGRAM_PERF_PRIORITY = 4;

export class WEBGLSharedRenderPipeline extends SharedRenderPipeline {
  readonly device: WebGLDevice;
  readonly handle: WebGLProgram;
  readonly vs: WEBGLShader;
  readonly fs: WEBGLShader;
  linkStatus: 'pending' | 'success' | 'error' = 'pending';

  constructor(
    device: WebGLDevice,
    props: SharedRenderPipelineProps & {
      handle?: WebGLProgram;
      vs: WEBGLShader;
      fs: WEBGLShader;
    }
  ) {
    super(device, props);
    this.device = device;
    this.handle = props.handle || this.device.gl.createProgram();
    this.vs = props.vs;
    this.fs = props.fs;

    if (props.varyings && props.varyings.length > 0) {
      this.device.gl.transformFeedbackVaryings(
        this.handle,
        props.varyings,
        props.bufferMode || GL.SEPARATE_ATTRIBS
      );
    }

    this._linkShaders();
  }

  protected override destroyHandle(): void {
    const {gl} = this.device;
    if (!this.device.isLost && gl.getParameter(GL.CURRENT_PROGRAM) === this.handle) {
      gl.useProgram(null);
    }
    this.device.gl.deleteProgram(this.handle);
    // @ts-expect-error
    this.handle.destroyed = true;
  }

  private _linkShaders(): void {
    const {gl} = this.device;
    gl.attachShader(this.handle, this.vs.handle);
    gl.attachShader(this.handle, this.fs.handle);
    log.time(LOG_PROGRAM_PERF_PRIORITY, `linkProgram for ${this.id}`)();
    gl.linkProgram(this.handle);
    log.timeEnd(LOG_PROGRAM_PERF_PRIORITY, `linkProgram for ${this.id}`)();
  }

  /** A synchronous caller sharing this program can finish linking while we yield. */
  async waitForLink(): Promise<void> {
    const {gl} = this.device;
    if (this.device.features.has('compilation-status-async-webgl')) {
      while (this.linkStatus === 'pending' && !this.destroyed && !this.device.isLost) {
        if (gl.getProgramParameter(this.handle, GL.COMPLETION_STATUS_KHR)) {
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 10));
      }
    }
    if (this.destroyed || this.device.isLost) {
      throw new Error('WebGL program unavailable');
    }
    if (this.linkStatus === 'pending') {
      // Sampler setup binds the new program. Another render pass may have run while we waited.
      const previousProgram = gl.getParameter(GL.CURRENT_PROGRAM);
      try {
        this.finishLink();
      } finally {
        gl.useProgram(previousProgram);
      }
    }
    if (this.linkError) {
      throw this.linkError;
    }
  }

  private linkError: Error | null = null;

  /** Finalize a shared program exactly once, before any wrapper reads its layout. */
  finishLink(): Error | null {
    if (this.linkStatus !== 'pending') {
      return this.linkError;
    }
    const {gl} = this.device;
    const linked = gl.getProgramParameter(this.handle, GL.LINK_STATUS);
    for (const shader of [this.vs, this.fs]) {
      if (shader && !shader.destroyed && shader.compilationStatus === 'pending') {
        // A successful link proves both shaders compiled, without more driver queries.
        shader.compilationStatus =
          linked || gl.getShaderParameter(shader.handle, GL.COMPILE_STATUS) ? 'success' : 'error';
        if (shader.compilationStatus === 'error') {
          shader.debugShader();
        }
      }
    }
    if (linked) {
      this._initializeSamplerUniforms();
      gl.validateProgram(this.handle);
      if (gl.getProgramParameter(this.handle, GL.VALIDATE_STATUS)) {
        this.linkStatus = 'success';
        return null;
      }
    }
    this.linkStatus = 'error';
    const reason = linked ? 'Validation error' : 'Link error';
    this.linkError = new Error(`${reason}: ${gl.getProgramInfoLog(this.handle)}`);
    return this.linkError;
  }

  _initializeSamplerUniforms(): void {
    const {gl} = this.device;
    gl.useProgram(this.handle);

    let textureUnit = 0;
    const uniformCount = gl.getProgramParameter(this.handle, GL.ACTIVE_UNIFORMS);
    for (let uniformIndex = 0; uniformIndex < uniformCount; uniformIndex++) {
      const activeInfo = gl.getActiveUniform(this.handle, uniformIndex);
      if (activeInfo && isGLSamplerType(activeInfo.type)) {
        const isArray = activeInfo.name.endsWith('[0]');
        const uniformName = isArray ? activeInfo.name.slice(0, -3) : activeInfo.name;
        const location = gl.getUniformLocation(this.handle, uniformName);

        if (location !== null) {
          textureUnit = this._assignSamplerUniform(location, activeInfo, isArray, textureUnit);
        }
      }
    }
  }

  _assignSamplerUniform(
    location: WebGLUniformLocation,
    activeInfo: WebGLActiveInfo,
    isArray: boolean,
    textureUnit: number
  ): number {
    const {gl} = this.device;

    if (isArray && activeInfo.size > 1) {
      const textureUnits = Int32Array.from(
        {length: activeInfo.size},
        (_, arrayIndex) => textureUnit + arrayIndex
      );
      gl.uniform1iv(location, textureUnits);
      return textureUnit + activeInfo.size;
    }

    gl.uniform1i(location, textureUnit);
    return textureUnit + 1;
  }
}
