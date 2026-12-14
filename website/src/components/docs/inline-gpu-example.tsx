// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import CodeBlock from '@theme/CodeBlock';
import type {Device, Framebuffer, PresentationContext, TextureFormatDepthStencil} from '@luma.gl/core/api';
import React, {type ReactNode, useEffect, useRef, useState} from 'react';
import {
  canCreateDeviceType,
  createPresentationDevice
} from '../../react-luma/store/device-store';
import styles from './inline-gpu-example.module.css';

/** Records an inline example frame and owns its example-specific GPU resources. */
export type InlineGPUExampleRenderer<Settings> = {
  /** Records a frame into a borrowed framebuffer. The wrapper submits and presents it. */
  draw(settings: Settings, framebuffer: Framebuffer, aspect: number): void;
  /** Releases renderer resources and detaches renderer-owned interaction handlers. */
  destroy(): void;
};

/** Inputs available when an inline example mounts its renderer. */
export type InlineGPUExampleRendererContext<Settings> = {
  /** Shared WebGPU device. The renderer borrows it and must leave device ownership with the site. */
  device: Device;
  /** Canvas owned by the wrapper. The renderer may attach input handlers to it. */
  canvas: HTMLCanvasElement;
  /** Coalesces requests for a redraw on the next browser animation frame. */
  requestDraw: () => void;
  /** Most recent settings when renderer creation begins. */
  initialSettings: Settings;
};

/** Source code, controls, and renderer loader for a documentation preview. */
type InlineGPUExampleProps<Settings> = {
  /** Accessible name for the canvas and example group. */
  label: string;
  /** Copyable source snippet shown beside the canvas. */
  code: string;
  /** Syntax highlighting language used by the documentation code block. */
  language?: string;
  /** Optional controls rendered below the snippet. */
  controls?: ReactNode;
  /** Accessible interaction instructions appended to the canvas label. */
  canvasInstructions?: string;
  /** Overrides the device default for examples that demonstrate a specific depth format. */
  depthStencilFormat?: TextureFormatDepthStencil;
  /** Values passed to the renderer on its next draw. */
  settings: Settings;
  /** Stable loader for the renderer factory, called when the preview becomes visible. */
  loadRenderer: () => Promise<
    (context: InlineGPUExampleRendererContext<Settings>) => InlineGPUExampleRenderer<Settings>
  >;
};

/** Returns the cached core WebGPU device, when the browser supports it. */
async function getSharedWebGPUDevice(): Promise<Device | undefined> {
  // The shadow shader uses a cube-array texture, which requires core WebGPU.
  return (await canCreateDeviceType('webgpu-core'))
    ? createPresentationDevice('webgpu-core')
    : undefined;
}

/** Hosts a demand-driven GPU canvas alongside source and controls without taking ownership of the device. */
export function InlineGPUExample<Settings>({
  label,
  code,
  language = 'typescript',
  controls,
  canvasInstructions,
  depthStencilFormat,
  settings,
  loadRenderer
}: InlineGPUExampleProps<Settings>): React.JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const settingsRef = useRef(settings);
  const scheduleDrawRef = useRef<(() => void) | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unsupported' | 'failed'>('loading');

  useEffect(() => {
    settingsRef.current = settings;
    scheduleDrawRef.current?.();
  }, [settings]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    let disposed = false;
    let frameRequest: number | undefined;
    let renderer: InlineGPUExampleRenderer<Settings> | undefined;
    let presentationContext: PresentationContext | undefined;
    let resizeObserver: ResizeObserver | undefined;

    /** Cancels queued work and releases the renderer before destroying its presentation context. */
    function releaseResources(): void {
      resizeObserver?.disconnect();
      scheduleDrawRef.current = null;
      if (frameRequest !== undefined) {
        window.cancelAnimationFrame(frameRequest);
        frameRequest = undefined;
      }
      const currentRenderer = renderer;
      const currentContext = presentationContext;
      renderer = undefined;
      presentationContext = undefined;
      try {
        currentRenderer?.destroy();
      } finally {
        currentContext?.destroy();
      }
    }

    /** Disposes a failed preview and exposes its fallback status. */
    function fail(error: unknown): void {
      releaseResources();
      setStatus('failed');
      console.error('Inline GPU example failed', error);
    }

    /** Lazily creates the presentation context and scene after checking browser support. */
    async function initialize(): Promise<void> {
      try {
        const device = await getSharedWebGPUDevice();
        if (disposed) {
          return;
        }
        if (!device) {
          setStatus('unsupported');
          return;
        }
        const createRenderer = await loadRenderer();
        if (disposed) {
          return;
        }

        const depthFormat = depthStencilFormat ?? device.preferredDepthFormat;
        presentationContext = device.createPresentationContext({
          canvas,
          autoResize: false,
          useDevicePixels: false,
          alphaMode: 'opaque'
        });
        /** Requests a single frame that uses the current canvas size and settings. */
        const scheduleDraw = () => {
          if (disposed || frameRequest !== undefined) {
            return;
          }
          frameRequest = window.requestAnimationFrame(() => {
            frameRequest = undefined;
            if (!presentationContext || !renderer || !canvas.clientWidth || !canvas.clientHeight) {
              return;
            }
            try {
              if (device.isLost) {
                throw new Error('The shared WebGPU device was lost.');
              }
              const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
              const width = Math.round(canvas.clientWidth * pixelRatio);
              const height = Math.round(canvas.clientHeight * pixelRatio);
              presentationContext.setDrawingBufferSize(width, height);
              const framebuffer = presentationContext.getCurrentFramebuffer({
                depthStencilFormat: depthFormat === 'depth16' ? 'depth16unorm' : depthFormat
              });
if (!framebuffer) return;
              renderer.draw(settingsRef.current, framebuffer, framebuffer.width / framebuffer.height);
              presentationContext.present();
              setStatus('ready');
            } catch (error) {
              fail(error);
            }
          });
        };
        renderer = createRenderer({
          device,
          canvas,
          requestDraw: scheduleDraw,
          initialSettings: settingsRef.current
        });
        scheduleDrawRef.current = scheduleDraw;
        resizeObserver = new ResizeObserver(scheduleDraw);
        resizeObserver.observe(canvas);
        scheduleDraw();
      } catch (error) {
        if (!disposed) {
          fail(error);
        }
      }
    }

    const intersectionObserver = new IntersectionObserver(
      entries => {
        if (!disposed && entries.some(entry => entry.isIntersecting)) {
          intersectionObserver.disconnect();
          void initialize();
        }
      },
      {rootMargin: '200px'}
    );
    intersectionObserver.observe(canvas);

    return () => {
      disposed = true;
      intersectionObserver.disconnect();
      releaseResources();
    };
  }, [depthStencilFormat, loadRenderer]);

  const statusMessage =
    status === 'loading'
      ? 'Loading WebGPU preview…'
      : status === 'unsupported'
        ? 'This live preview requires WebGPU.'
        : 'Could not render the WebGPU preview.';

  return (
    <div className={styles.example} role="group" aria-label={label}>
      <div className={styles.preview}>
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={canvasInstructions ? `${label}. ${canvasInstructions}` : label}
            aria-hidden={status !== 'ready'}
            tabIndex={canvasInstructions && status === 'ready' ? 0 : undefined}
          />
          {status !== 'ready' && (
            <div className={styles.status} role="status">
              {statusMessage}
            </div>
          )}
      </div>
      <div className={styles.code}>
        <CodeBlock language={language}>{code}</CodeBlock>
        {controls && (
          <fieldset className={styles.controls} disabled={status === 'unsupported' || status === 'failed'}>
            {controls}
          </fieldset>
        )}
      </div>
    </div>
  );
}
