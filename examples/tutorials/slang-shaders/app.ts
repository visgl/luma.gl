// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {createTutorialControls} from '../tutorial-controls';
import {Buffer} from '@luma.gl/core/api';
import {packSlangUniforms, type SlangTypeLayout} from '@luma.gl/slang/api';
import {AnimationLoopTemplate, type AnimationProps, Model} from '@luma.gl/engine/api';
import {GLSLShaderAssembler, WGSLShaderAssembler} from '@luma.gl/shaders/api';
import {createSlangTranspiler} from './slang-transpiler';
import {WGSL_EXAMPLES} from './wgsl-examples';
import {createShaderViewer} from './shader-viewer';
import {filmGrain} from './film-grain';
import shaderSource from './shader.slang?raw';
import paletteSource from './palette.slang?raw';
import geometrySource from './geometry.slang?raw';

export default class SlangShadersExample extends AnimationLoopTemplate {
  static info = `    <h3>Slang: Orbital sculpture</h3>
    <p>Orbit an animated ray-marched sculpture, change its material and twist, or pause to inspect it.</p>
    <p>One Slang shader contains both render entry points and uses reusable Slang distance-field and material modules. The application supplies compiler registration and uniform packing on both backends.</p>
    <p>Select <strong>Shaders</strong> to compare the main source and reusable modules with the generated WGSL or GLSL ES 300 code used by the active renderer. Choose a <strong>WGSL</strong> source sample to run it through the lightweight WGSL-to-GLSL compiler in a WebGL 2 preview. <strong>Native grain</strong> controls a direct call into the existing <code>valueNoise</code> shader module. Native code calls an explicitly exported Slang helper through a typed contract.</p>`;

  readonly model: Model;
  readonly uniformBuffer: Buffer;
  private readonly sceneLayout: SlangTypeLayout;
  private controls: HTMLFormElement | null = null;
  private shaderViewer: ReturnType<typeof createShaderViewer> | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private previousTime = 0;
  private elapsedTime = 0;
  private paused = false;
  private twist = 0.35;
  private palette = 0;
  private exposure = 1.3;
  private grain = 0.035;
  private yaw = 0.45;
  private pitch = 0.28;
  private pointerPosition: [number, number] | null = null;

  constructor({device}: AnimationProps) {
    super();
    const shaderAssembler =
      device.info.shadingLanguage === 'wgsl'
        ? new WGSLShaderAssembler()
        : new GLSLShaderAssembler();
    // The application imports and registers its compiler on its own assembler.
    const slangTranspiler = createSlangTranspiler({
      modules: {geometry: geometrySource, palette: paletteSource, filmGrain},
      exports: {getGrainOffset: 'scaleGrain'}
    });
    shaderAssembler.addShaderTranspiler(slangTranspiler);
    this.model = new Model(device, {
      id: 'slang-orbital-sculpture',
      shaderAssembler,
      sourceLanguage: 'slang',
      source: shaderSource,
      vs: shaderSource,
      fs: shaderSource,
      vertexEntryPoint: 'vertexMain',
      fragmentEntryPoint: 'fragmentMain',
      topology: 'triangle-list',
      vertexCount: 3
    });
    // Shader assembly populated reflection, including the buffer's exact host layout.
    const scene = slangTranspiler.uniformBufferLayouts.scene;
    this.sceneLayout = scene.layout;
    this.uniformBuffer = device.createBuffer({
      id: 'slang-scene-uniforms',
      usage: Buffer.UNIFORM | Buffer.COPY_DST,
      byteLength: scene.byteLength
    });
    this.model.setBindings({[scene.name]: this.uniformBuffer});
    this.updateScene(0, 1);
  }

  override async onInitialize({device}: AnimationProps): Promise<void> {
    const canvas = device.getDefaultCanvasContext().canvas;
    if (!(canvas instanceof HTMLCanvasElement)) return;
    this.canvas = canvas;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerUp);
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    const host = canvas.parentElement;
    if (!host) return;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const infoBoxShaders = canvas
      .closest('[data-luma-example-page]')
      ?.querySelector<HTMLElement>('[data-luma-example-extra-tab="shaders"]');
    this.controls = createTutorialControls(
      'Orbital sculpture',
      `
      <label>Material <select name="palette"><option value="0">Prismatic</option>
        <option value="1">Ember</option><option value="2">Glacier</option></select></label>
      <label>Twist <input name="twist" type="range" min="0" max="0.75" step="0.01" value="0.35"></label>
      <label>Exposure <input name="exposure" type="range" min="0.5" max="2.5" step="0.05" value="1.3"></label>
      <label>Native grain <input name="grain" type="range" min="0" max="0.15" step="0.005" value="0.035"></label>
      <button type="button" aria-expanded="false" data-action="shaders">Show shaders</button>
        <button type="button" data-action="pause">Pause</button>
        <button type="reset">Reset</button>`,
      values => {
        this.palette = Number(values.get('palette'));
        this.twist = Number(values.get('twist'));
        this.exposure = Number(values.get('exposure'));
        this.grain = Number(values.get('grain'));
      }
    );
    const pauseButton = this.controls.querySelector<HTMLButtonElement>('[data-action="pause"]')!;
    pauseButton.onclick = () => {
      this.paused = !this.paused;
      pauseButton.textContent = this.paused ? 'Play' : 'Pause';
    };
    if (infoBoxShaders)
      this.controls.querySelector<HTMLElement>('[data-action="shaders"]')!.hidden = true;
    this.controls.onreset = () => {
      this.yaw = 0.45;
      this.pitch = 0.28;
    };
    host.append(this.controls);
    this.shaderViewer = createShaderViewer(
      infoBoxShaders || host,
      [
        {name: 'shader.slang', code: shaderSource},
        ...WGSL_EXAMPLES,
        {name: 'geometry.slang', code: geometrySource},
        {name: 'palette.slang', code: paletteSource},
        {name: 'filmGrain · Slang declarations', code: filmGrain.declarations},
        {name: 'filmGrain · Slang imports', code: filmGrain.imports},
        {
          name: 'filmGrain · native implementation',
          code: device.info.shadingLanguage === 'wgsl' ? filmGrain.wgsl : filmGrain.glsl
        }
      ],
      device.info.shadingLanguage === 'wgsl'
        ? [{name: 'WGSL · sculpture and native grain', code: this.model.source}]
        : [
            {name: 'GLSL ES 300 · vertex', code: this.model.vs},
            {name: 'GLSL ES 300 · fragment', code: this.model.fs}
          ],
      Boolean(infoBoxShaders)
    );
    const showShaders = this.controls.querySelector<HTMLButtonElement>('[data-action="shaders"]')!;
    showShaders.addEventListener('click', () => this.shaderViewer?.open(showShaders));
  }

  /** Pack named values using compiler reflection instead of handwritten offsets. */
  updateScene(time: number, aspect: number, grain = this.grain): void {
    this.uniformBuffer.write(
      packSlangUniforms(this.sceneLayout, {
        animation: [time, aspect, this.twist, this.palette],
        camera: [this.yaw, this.pitch, this.exposure, grain]
      })
    );
  }

  override onRender({device, time, aspect}: AnimationProps): void {
    if (!this.paused) this.elapsedTime += Math.min(time - this.previousTime, 100) / 1000;
    this.previousTime = time;
    this.updateScene(this.elapsedTime, aspect);
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0.01, 0.02, 0.04, 1]});
    this.model.draw(renderPass);
    renderPass.end();
  }

  override onFinalize(): void {
    this.canvas?.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas?.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas?.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas?.removeEventListener('pointercancel', this.handlePointerUp);
    this.shaderViewer?.destroy();
    this.controls?.remove();
    this.model.destroy();
    this.uniformBuffer.destroy();
  }

  private readonly handlePointerDown = (event: PointerEvent): void => {
    this.pointerPosition = [event.clientX, event.clientY];
    this.canvas?.setPointerCapture(event.pointerId);
    if (this.canvas) this.canvas.style.cursor = 'grabbing';
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (!this.pointerPosition) return;
    this.yaw -= (event.clientX - this.pointerPosition[0]) * 0.008;
    this.pitch = Math.max(
      -0.1,
      Math.min(1.1, this.pitch + (event.clientY - this.pointerPosition[1]) * 0.006)
    );
    this.pointerPosition = [event.clientX, event.clientY];
  };

  private readonly handlePointerUp = (): void => {
    this.pointerPosition = null;
    if (this.canvas) this.canvas.style.cursor = 'grab';
  };
}
