// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {Shader, ShaderProps, CompilerMessage, log} from '../../../api/index';
import {GL} from '../../../webgl-constants/index';
import {parseShaderCompilerLog} from '../helpers/parse-shader-compiler-log';
import {WebGLDevice} from '../webgl-device';

/**
 * An immutable compiled shader program that execute portions of the GPU Pipeline
 */
export class WEBGLShader extends Shader {
  readonly device: WebGLDevice;
  readonly handle: WebGLShader;

  private _compilationInfoLog = '';

  constructor(device: WebGLDevice, props: ShaderProps) {
    super(device, props);
    this.device = device;
    const suppliedHandle = this.props.handle as WebGLShader | undefined;
    switch (this.props.stage) {
      case 'vertex':
        this.handle = suppliedHandle || this.device.gl.createShader(GL.VERTEX_SHADER)!;
        break;
      case 'fragment':
        this.handle = suppliedHandle || this.device.gl.createShader(GL.FRAGMENT_SHADER)!;
        break;
      default:
        throw new Error(this.props.stage);
    }

    // default framebuffer handle is null, so we can't set spector metadata...
    device._setWebGLDebugMetadata(this.handle, this, {spector: this.props});

    const compilationStatus = this._compile(this.source);
    if (compilationStatus && typeof compilationStatus.catch === 'function') {
      compilationStatus.catch(() => {
        // Ensure any async compile status errors are consumed.
        this.compilationStatus = 'error';
      });
    }
  }

  protected override destroyHandle(): void {
    if (this.handle && this.ownsHandle) {
      this.device.gl.deleteShader(this.handle);
    }
  }

  get asyncCompilationStatus(): Promise<'pending' | 'success' | 'error'> {
    return this._waitForCompilationComplete().then(() => {
      if (this.compilationStatus === 'pending') {
        this._getCompilationStatus();
      }
      return this.compilationStatus;
    });
  }

  override async getCompilationInfo(): Promise<readonly CompilerMessage[]> {
    await this.asyncCompilationStatus;
    return this.destroyed || this.device.isLost ? [] : this.getCompilationInfoSync();
  }

  override getCompilationInfoSync(): readonly CompilerMessage[] {
    const shaderLog = this._getCompilationInfoLog();
    return shaderLog ? parseShaderCompilerLog(shaderLog) : [];
  }

  override getTranslatedSource(): string | null {
    const extensions = this.device.getExtension('WEBGL_debug_shaders');
    const ext = extensions.WEBGL_debug_shaders;
    return ext?.getTranslatedShaderSource(this.handle) || null;
  }

  // PRIVATE METHODS

  /** Compile a shader and get compilation status */
  protected _compile(source: string): void | Promise<void> {
    source = source.startsWith('#version ') ? source : `#version 300 es\n${source}`;

    const {gl} = this.device;
    gl.shaderSource(this.handle, source);
    gl.compileShader(this.handle);

    // For performance reasons, avoid checking shader compilation errors on production
    if (!this.device.props.debug) {
      this.compilationStatus = 'pending';
      return;
    }

    // Sync case - slower, but advantage is that it throws in the constructor, making break on error more useful
    if (!this.device.features.has('compilation-status-async-webgl')) {
      this._getCompilationStatus();
      // The `Shader` base class will determine if debug window should be opened based on this.compilationStatus
      this.debugShader();
      if (this.compilationStatus === 'error') {
        throw new Error(this._getCompilationErrorMessage(source));
      }
      return;
    }

    // async case
    log.once(1, 'Shader compilation is asynchronous')();
    return this.asyncCompilationStatus.then(() => {
      if (!this.destroyed && !this.device.isLost) {
        this.debugShader();
      }
    });
  }

  /** Linking may settle the status while an explicit shader query is waiting. */
  protected async _waitForCompilationComplete(): Promise<void> {
    const {gl} = this.device;
    while (
      this.compilationStatus === 'pending' &&
      !this.destroyed &&
      !this.device.isLost &&
      this.device.features.has('compilation-status-async-webgl') &&
      !gl.getShaderParameter(this.handle, GL.COMPLETION_STATUS_KHR)
    ) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
  }

  /**
   * Get the shader compilation status
   * TODO - Load log even when no error reported, to catch warnings?
   * https://gamedev.stackexchange.com/questions/30429/how-to-detect-glsl-warnings
   */
  protected _getCompilationStatus() {
    if (this.destroyed || this.device.isLost) {
      this.compilationStatus = 'error';
      return;
    }
    this.compilationStatus = this.device.gl.getShaderParameter(this.handle, GL.COMPILE_STATUS)
      ? 'success'
      : 'error';
    if (this.compilationStatus === 'error') {
      this._getCompilationInfoLog();
    }
  }

  protected _getCompilationErrorMessage(source: string): string {
    const shaderDescription = `${this.props.stage} shader ${this.props.id}`;
    const firstShaderLogLine = getFirstCompilerLogLine(this._getCompilationInfoLog());
    const compilerMessages = this.getCompilationInfoSync();
    const firstMessage =
      compilerMessages.find(message => message.type === 'error' && message.message.trim()) ||
      compilerMessages.find(message => message.message.trim()) ||
      compilerMessages.find(message => message.type === 'error') ||
      compilerMessages[0];

    if (!firstMessage) {
      return firstShaderLogLine
        ? `GLSL compilation errors in ${shaderDescription}: ${firstShaderLogLine}`
        : `GLSL compilation errors in ${shaderDescription}: WebGL did not provide a shader compiler log`;
    }

    const sourceLine = firstMessage.lineNum
      ? source.split(/\r?\n/)[firstMessage.lineNum - 1]?.trim()
      : undefined;
    const location = firstMessage.lineNum ? ` line ${firstMessage.lineNum}` : '';
    const sourceSnippet = sourceLine ? `\nSource: ${sourceLine}` : '';
    const message =
      firstMessage.message.trim() ||
      firstShaderLogLine ||
      'WebGL did not provide a shader compiler log';
    return `GLSL compilation errors in ${shaderDescription}:${location}: ${message}${sourceSnippet}`;
  }

  private _getCompilationInfoLog(): string {
    const shaderLog = this.device.gl.getShaderInfoLog(this.handle)?.trim();
    if (shaderLog) {
      this._compilationInfoLog = shaderLog;
    }
    return this._compilationInfoLog;
  }
}

function getFirstCompilerLogLine(shaderLog: string): string | undefined {
  return shaderLog
    .split(/\r?\n/)
    .find(line => line.trim())
    ?.trim();
}

// TODO - Original code from luma.gl v8 - keep until new debug functionality has matured
// if (!compilationSuccess) {
//   const parsedLog = shaderLog ? parseShaderCompilerLog(shaderLog) : [];
//   const messages = parsedLog.filter(message => message.type === 'error');
//   const formattedLog = formatCompilerLog(messages, source, {showSourceCode: 'all', html: true});
//   const shaderDescription = `${this.stage} shader ${shaderName}`;
//   log.error(`GLSL compilation errors in ${shaderDescription}\n${formattedLog}`)();
//   displayShaderLog(parsedLog, source, shaderName);
// }
