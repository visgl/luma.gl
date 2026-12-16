// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useEffect, useRef, useState} from 'react';
import {OrbitControls} from '@luma.gl/engine/api';
import {Matrix4} from '@math.gl/core/matrix';
import {bindInlineOrbitControls} from './inline-orbit-controls';
import {luma} from '@luma.gl/core/api';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {createAtlas} from '../../../../examples/api/buffer-atlas/app';

/** The bridge is twelve units in front of the original camera. */
const TARGET: [number, number, number] = [0, -2.4, -12];

/** Default view keeps the camera and bridge visible together. */
const INITIAL_VIEW = {yaw: 0.89, pitch: 0.52, distance: 26};

/** Camera position and four corners of a short section of the original view frustum. */
const CAPTURE = [
  [0, 0, 0],
  [-3.2, -2.44, -3.1],
  [3.2, -2.44, -3.1],
  [3.2, 1.56, -3.1],
  [-3.2, 1.56, -3.1]
];

/** Project the original camera and its field of view into canvas coordinates. */
function projectCamera(matrix: Matrix4): string[] {
  return CAPTURE.map(point => {
    const [x, y] = matrix.transformAsPoint(point);
    return 320 * (1 + x) + ',' + 200 * (1 - y);
  });
}

/** Trace the original view in a contrasting color over the reconstructed terrain. */
function CameraMarker({points}: {points: string[]}) {
  if (!points.length) return null;
  const [camera, ...corners] = points;
  const [x, y] = camera.split(',').map(Number);
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 640 400"
      style={{position: 'absolute', inset: 0, width: '100%', pointerEvents: 'none'}}
    >
      <g stroke="#62ebff" strokeWidth="1.5" fill="none">
        {corners.map((corner, index) => (
          <polyline key={index} points={camera + ' ' + corner} />
        ))}
        <polygon points={corners.join(' ')} fill="#62ebff" fillOpacity="0.14" />
        <circle cx={x} cy={y} r="5" fill="#062433" strokeWidth="3" />
      </g>
      <text
        x={x}
        y={y - 12}
        textAnchor="middle"
        fontSize="13"
        fill="#abf6ff"
        stroke="#07111d"
        strokeWidth="4"
        paintOrder="stroke"
      >
        Capture camera
      </text>
    </svg>
  );
}

/** Mounts the selected buffer example and manages its canvas device. */
export function BufferAtlas({kind}: {kind: 'river' | 'canyon'}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [camera, setCamera] = useState<string[]>([]);
  const [original, setOriginal] = useState(false);
  const originalRef = useRef(false);
  const orbitRef = useRef<OrbitControls | null>(null);
  const requestRedraw = useRef<(() => void) | null>(null);
  const atlasRef = useRef<ReturnType<typeof createAtlas> | null>(null);
  const [value, setValue] = useState(0);
  const [error, setError] = useState('');
  const [selection, setSelection] = useState(0);
  const [backend, setBackend] = useState<'best-available' | 'webgpu' | 'webgl'>('best-available');
  useEffect(() => {
    const canvas = canvasRef.current!;
    let disposed = false;
    let frame = 0;
    let cleanup = () => {};
    setError('');
    luma
      .createDevice({
        type: backend,
        adapters: [webgpuAdapter, webgl2Adapter],
        createCanvasContext: {canvas, autoResize: false, useDevicePixels: false},
        webgl: {stencil: true, antialias: false}
      })
      .then(device => {
        if (disposed) {
          device.destroy();
          return;
        }
        cleanup = () => device.destroy();
        const atlas = createAtlas(device, kind);
        atlasRef.current = atlas;
        setSelection(0);
        setValue(kind === 'river' ? atlas.lenses[0][0] : 0);
        let release: (() => void) | undefined;
        cleanup = () => {
          release?.();
          atlas.destroy();
          device.destroy();
        };
        const orbit =
          kind === 'canyon'
            ? new OrbitControls(canvas, {
                target: TARGET,
                ...INITIAL_VIEW,
                minDistance: 15,
                maxDistance: 46,
                minPitch: 0.08,
                maxPitch: 1.4,
                wheelZoomRequiresModifier: true
              })
            : null;
        orbitRef.current = orbit;
        if (orbit)
          release = bindInlineOrbitControls(canvas, orbit, () => {
            originalRef.current = false;
            setOriginal(false);
            requestRedraw.current?.();
          });
        /** Render the capture or its mesh on demand. */
        const draw = (time: number) => {
          try {
            if (orbit && !originalRef.current) {
              const matrix = new Matrix4()
                .perspective({fovy: 0.88, aspect: 1.6, near: 0.1, far: 160})
                .multiplyRight(
                  new Matrix4().lookAt({
                    eye: orbit.getEyePosition(),
                    center: TARGET,
                    up: orbit.getUpDirection()
                  })
                );
              atlas.setViewProjection(new Float32Array(matrix));
              setCamera(projectCamera(matrix));
            } else if (orbit) {
              atlas.setViewProjection(null);
            }
            const drawn = atlas.render(time / 1000);
            if (kind === 'river' || !drawn) frame = requestAnimationFrame(draw);
          } catch (reason) {
            setError(String(reason));
          }
        };
        requestRedraw.current = () => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(draw);
        };
        draw(0);
      })
      .catch(reason => {
        if (!disposed) setError(String(reason));
      });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      orbitRef.current = null;
      atlasRef.current = null;
      requestRedraw.current = null;
      cleanup();
    };
  }, [kind, backend]);
  return (
    <figure>
      <label>
        Backend{' '}
        <select
          value={backend}
          onChange={event => setBackend(event.target.value as typeof backend)}
        >
          <option value="best-available">Automatic</option>
          <option value="webgpu">WebGPU</option>
          <option value="webgl">WebGL2</option>
        </select>
      </label>
      {kind === 'canyon' && (
        <>
          {' '}
          <button
            aria-pressed={original}
            onClick={() => {
              originalRef.current = !original;
              setOriginal(!original);
              requestRedraw.current?.();
            }}
          >
            {original ? 'Orbit surface' : 'Original image'}
          </button>{' '}
          <button
            onClick={() => {
              originalRef.current = false;
              setOriginal(false);
              orbitRef.current?.setProps(INITIAL_VIEW);
              requestRedraw.current?.();
            }}
          >
            Reset view
          </button>
        </>
      )}
      <div style={{position: 'relative', marginTop: '0.5rem'}}>
        <canvas
          tabIndex={kind === 'canyon' ? 0 : undefined}
          key={backend}
          ref={canvasRef}
          width={640}
          height={400}
          aria-label={
            kind === 'river' ? 'River and culvert survey lenses' : 'Captured canyon depth relief'
          }
          style={{
            display: 'block',
            width: '100%',
            height: 'auto',
            touchAction: kind === 'river' ? 'none' : 'pan-y'
          }}
          onPointerDown={event => {
            if (kind !== 'river') return;
            const canvas = event.currentTarget;
            canvas.setPointerCapture(event.pointerId);
            if (atlasRef.current) {
              const bounds = canvas.getBoundingClientRect();
              const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 1.6;
              const y = 0.5 - (event.clientY - bounds.top) / bounds.height;
              const distance = atlasRef.current.lenses.map(lens =>
                Math.hypot(lens[0] - x, lens[1] - y)
              );
              const index = distance[0] <= distance[1] ? 0 : 1;
              setSelection(index);
              setValue(atlasRef.current.lenses[index][0]);
            }
          }}
          onPointerMove={event => {
            if (kind !== 'river' || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
            const bounds = event.currentTarget.getBoundingClientRect();
            const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
            if (atlasRef.current) {
              const lens = atlasRef.current.lenses[selection];
              lens[0] = horizontal * 1.6;
              lens[1] = 0.5 - (event.clientY - bounds.top) / bounds.height;
              setValue(lens[0]);
            }
          }}
        />
        {kind === 'canyon' && !original && <CameraMarker points={camera} />}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <figcaption>
          {kind === 'river' ? (
            <>
              <label>
                Survey lens{' '}
                <select
                  value={selection}
                  onChange={event => {
                    const index = Number(event.target.value);
                    setSelection(index);
                    setValue(atlasRef.current?.lenses[index][0] ?? 0);
                  }}
                >
                  <option value="0">Historical river</option>
                  <option value="1">Modern culverts</option>
                </select>
              </label>
              <label>
                {' '}
                Lens position
                <input
                  type="range"
                  min={-0.8}
                  max={0.8}
                  step=".01"
                  value={value}
                  onChange={event => {
                    const position = event.currentTarget.valueAsNumber;
                    setValue(position);
                    if (atlasRef.current) atlasRef.current.lenses[selection][0] = position;
                  }}
                />
              </label>
            </>
          ) : (
            'Drag or use arrow keys to orbit. Hold Command or Ctrl while scrolling to zoom.'
          )}
        </figcaption>
      )}
    </figure>
  );
}
