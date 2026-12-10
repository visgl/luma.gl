// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import CodeBlock from '@theme/CodeBlock';
import type {Device, Framebuffer, PresentationContext} from '@luma.gl/core/api';
import React, {type ReactNode, useEffect, useRef, useState} from 'react';
import {
  canCreateDeviceType,
  createPresentationDevice
} from '../../react-luma/store/device-store';
import styles from './inline-gpu-example.module.css';

export type InlineGPUExampleRenderer<Settings> = {
  draw(settings: Settings, framebuffer: Framebuffer, aspect: number): void;
  destroy(): void;
};

export type InlineGPUExampleRendererContext<Settings> = {
  device: Device;
  canvas: HTMLCanvasElement;
  requestDraw: () => void;
  initialSettings: Settings;
};

type InlineGPUExampleProps<Settings> = {
  label: string;
  code: string;
  language?: string;
  controls?: ReactNode;
  canvasInstructions?: string;
  settings: Settings;
  loadRenderer: () => Promise<
    (context: InlineGPUExampleRendererContext<Settings>) => InlineGPUExampleRenderer<Settings>
  >;
};

async function getSharedWebGPUDevice(): Promise<Device | undefined> {
  // The shadow shader uses a cube-array texture, which requires core WebGPU.
  return (await canCreateDeviceType('webgpu-core'))
    ? createPresentationDevice('webgpu-core')
    : undefined;
}

export function InlineGPUExample<Settings>({
  label,
  code,
  language = 'typescript',
  controls,
  canvasInstructions,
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

    function fail(error: unknown): void {
      releaseResources();
      setStatus('failed');
      console.error('Inline GPU example failed', error);
    }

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

        presentationContext = device.createPresentationContext({
          canvas,
          autoResize: false,
          useDevicePixels: false,
          alphaMode: 'opaque'
        });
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
                depthStencilFormat: device.preferredDepthFormat
              });
              renderer.draw(settingsRef.current, framebuffer, width / height);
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
  }, [loadRenderer]);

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
