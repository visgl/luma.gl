// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Buffer} from '@luma.gl/core/api';
import {
  AnimationLoopTemplate,
  type AnimationProps,
  BufferTransform,
  Model,
  Swap
} from '@luma.gl/engine/api';
import {createTutorialControls} from '../tutorial-controls';
import {TransformFeedbackInfoHtml} from './app-ui';

/** Each particle occupies one vec4 containing position and velocity. */
const PARTICLE_COUNT = 4096;

/** Spread the particles across the canvas before the first update. */
function createParticles(): Float32Array {
  const particles = new Float32Array(PARTICLE_COUNT * 4);
  for (let index = 0; index < PARTICLE_COUNT; index++) {
    particles[index * 4] = Math.random() * 2 - 1;
    particles[index * 4 + 1] = Math.random() * 2 - 1;
  }
  return particles;
}

/** Steer the particles through a moving current and wrap at the screen edges. */
const updateShader = /* glsl */ `#version 300 es
uniform flowUniforms {
  float wind;
  float time;
  float seconds;
} flow;

in vec4 particle;
out vec4 nextParticle;

void main() {
  vec2 position = particle.xy;
  vec2 velocity = particle.zw;
  float phase = position.x * 6.2831853 + flow.time;
  vec2 current = vec2(flow.wind + 0.24 * cos(position.y * 6.2831853), 0.32 * sin(phase));
  velocity = mix(velocity, current, 1.0 - exp(-4.0 * flow.seconds));
  position += velocity * flow.seconds;
  position = mod(position + 1.0, 2.0) - 1.0;
  nextParticle = vec4(position, velocity);
}
`;

/** Use the updated position for drawing and speed for color. */
const drawShader = /* glsl */ `#version 300 es
in vec4 particle;
out vec3 tint;
void main() {
  float speed = smoothstep(0.12, 0.72, length(particle.zw));
  tint = mix(vec3(0.16,0.74,0.98), vec3(1.0,0.72,0.20), speed);
  gl_Position = vec4(particle.xy, 0.0, 1.0);
  gl_PointSize = 3.0 + speed * 2.0;
}
`;

/** Round each point sprite. */
const fragmentShader = /* glsl */ `#version 300 es
precision highp float;
in vec3 tint;
out vec4 color;
void main() {
  if (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;
  color = vec4(tint, 1.0);
}
`;

/** Animate particles using two alternating WebGL 2 buffers. */
export default class ParticleAnimation extends AnimationLoopTemplate {
  /** Description for the example shell. */
  static info = TransformFeedbackInfoHtml;
  /** State read by this step and state written for the next step. */
  readonly particles: Swap<Buffer>;
  /** Captures the update shader's output. */
  readonly transform: BufferTransform;
  /** Draws one point per particle. */
  readonly model: Model;
  /** Horizontal speed in clip-space units per second. */
  private wind = 0.35;
  /** Pause automatic updates while inspecting a frame. */
  private paused = false;
  /** Manual steps queued while paused. */
  private steps = 0;
  /** Simulation time in seconds. */
  private elapsed = 0;
  /** Last animation timestamp in milliseconds. */
  private previousTime = 0;
  /** Controls belong to this instance only. */
  private controls?: HTMLFormElement;

  /** Bind one vec4 per particle for both passes. */
  constructor({device}: AnimationProps) {
    super();
    if (device.type !== 'webgl') throw new Error('Transform feedback requires WebGL 2.');
    const initial = createParticles();
    this.particles = new Swap({
      current: device.createBuffer(initial),
      next: device.createBuffer({byteLength: initial.byteLength})
    });
    this.transform = new BufferTransform(device, {
      vs: updateShader,
      modules: [{name: 'flow', uniformTypes: {wind: 'f32', time: 'f32', seconds: 'f32'}}],
      bufferLayout: [{name: 'particle', format: 'float32x4'}],
      outputs: ['nextParticle'],
      vertexCount: PARTICLE_COUNT
    });
    this.model = new Model(device, {
      vs: drawShader,
      fs: fragmentShader,
      topology: 'point-list',
      bufferLayout: [{name: 'particle', format: 'float32x4'}],
      vertexCount: PARTICLE_COUNT
    });
  }

  /** Attach controls to the same canvas in both the tutorial and the gallery. */
  override async onInitialize({canvas}: AnimationProps): Promise<void> {
    if (!(canvas instanceof HTMLCanvasElement) || !canvas.parentElement) return;
    const controls = createTutorialControls(
      'Particle motion',
      `
      <label>Wind <input name="wind" type="range" min="-0.8" max="0.8" step="0.05" value="0.35"></label>
      <button type="button" name="pause">Pause</button>
      <button type="button" name="step" disabled>Step</button>`,
      values => {
        this.wind = Number(values.get('wind'));
      }
    );
    const pause = controls.querySelector<HTMLButtonElement>('[name=pause]')!;
    const step = controls.querySelector<HTMLButtonElement>('[name=step]')!;
    pause.onclick = () => {
      this.paused = !this.paused;
      pause.textContent = this.paused ? 'Play' : 'Pause';
      step.disabled = !this.paused;
      this.steps = 0;
    };
    step.onclick = () => {
      this.steps++;
    };
    canvas.parentElement.append(controls);
    this.controls = controls;
  }

  /** Capture one update without reading the particle data back into JavaScript. */
  private updateParticles(seconds: number): void {
    this.elapsed += seconds;
    this.transform.model.shaderInputs.setProps({
      flow: {wind: this.wind, time: this.elapsed, seconds}
    });
    this.transform.run({
      inputBuffers: {particle: this.particles.current},
      outputBuffers: {nextParticle: this.particles.next}
    });
    this.particles.swap();
  }

  /** Draw from the most recently written buffer. */
  override onRender({device, time}: AnimationProps): void {
    const seconds = Math.max(0, Math.min((time - this.previousTime) / 1000, 1 / 30));
    this.previousTime = time;
    if (!this.paused) this.updateParticles(seconds);
    else if (this.steps > 0) {
      this.steps--;
      this.updateParticles(1 / 60);
    }
    const pass = device.beginRenderPass({clearColor: [0.025, 0.065, 0.13, 1]});
    this.model.setAttributes({particle: this.particles.current});
    this.model.draw(pass);
    pass.end();
  }

  /** Release both buffers, the transform, the draw model and the controls. */
  override onFinalize(): void {
    this.controls?.remove();
    this.transform.destroy();
    this.model.destroy();
    this.particles.destroy();
  }
}
