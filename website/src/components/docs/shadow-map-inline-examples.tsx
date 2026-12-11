// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React, {useMemo, useState} from 'react';
import type {NumberArray3} from '@math.gl/core/types';
import type {ShadowQuality} from '../../../../examples/experimental/shadow-map/shadow-scene';
import {
  InlineGPUExample,
  type InlineGPUExampleRenderer,
  type InlineGPUExampleRendererContext
} from './inline-gpu-example';

/** Selects the shadow concept and initial camera for a compact preview. */
type ShadowExample = 'softness' | 'cascades' | 'quality' | 'contact';
/** Values read by an inline shadow scene on every requested draw. */
type ShadowExampleSettings = {
  /** Concept demonstrated by this scene. */
  example: ShadowExample;
  /** Directional shadow map quality preset. */
  quality: ShadowQuality;
  /** Directional light radius in radians. */
  sourceAngularRadius: number;
};

/** Starting world-space eye positions tuned for each concept. */
const CAMERA_POSITIONS: Record<ShadowExample, NumberArray3> = {
  softness: [-13, 17, 29],
  cascades: [16, 13, 31],
  quality: [-12, 13, 14],
  contact: [-3, 3.6, 7]
};

/** Loads the shadow scene and constructs a renderer with orbit and, where appropriate, a comparison divider. */
async function loadShadowRenderer(): Promise<
  (context: InlineGPUExampleRendererContext<ShadowExampleSettings>) =>
    InlineGPUExampleRenderer<ShadowExampleSettings>
> {
  const [
    {DirectionalShadowScene, createShadowComparisonSplitter, CONTACT_SCENE_TARGET, SHADOW_SCENE_TARGET},
    {OrbitControls}
  ] = await Promise.all([
    import('../../../../examples/experimental/shadow-map/shadow-scene'),
    import('@luma.gl/engine/api')
  ]);

  return ({device, canvas, requestDraw, initialSettings}) => {
    const {example} = initialSettings;
    const compareContact = example === 'contact';
    const compareCascades = example === 'cascades';
    const scene = new DirectionalShadowScene(device, initialSettings.quality, compareContact);
    let currentQuality = initialSettings.quality;
    let comparisonSplit = 0.5;
    const [cameraX, cameraY, cameraZ] = CAMERA_POSITIONS[example];
    const target = compareContact ? CONTACT_SCENE_TARGET : SHADOW_SCENE_TARGET;
    const height = cameraY - target[1];
    const orbit = new OrbitControls(canvas, {
      target,
      distance: Math.hypot(cameraX, height, cameraZ),
      yaw: Math.atan2(cameraX, cameraZ),
      pitch: Math.atan2(height, Math.hypot(cameraX, cameraZ)),
      minDistance: compareContact ? 5 : 12,
      // Keep the sphere in view and the contact ground within the camera far plane.
      maxDistance: compareContact ? 14 : 80,
      minPitch: 0.08,
      maxPitch: 1.2,
      wheelZoomRequiresModifier: true
    });
    canvas.style.touchAction = 'pan-y';

    /** Redraws the example while a pointer is dragging the orbit camera. */
    const updateOrbit = (event: PointerEvent) => {
      if (event.buttons || event.pointerType === 'touch') {
        requestDraw();
      }
    };
    /** Redraws only when the orbit controls consume a modified scroll gesture. */
    const updateZoom = (event: WheelEvent) => {
      if (event.defaultPrevented) {
        requestDraw();
      }
    };
    /** Applies keyboard orbit movement and requests a frame. */
    const handleOrbitKey = (event: KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowLeft':
          orbit.setProps({yaw: orbit.yaw - 0.08});
          break;
        case 'ArrowRight':
          orbit.setProps({yaw: orbit.yaw + 0.08});
          break;
        case 'ArrowUp':
          orbit.setProps({pitch: orbit.pitch + 0.08});
          break;
        case 'ArrowDown':
          orbit.setProps({pitch: orbit.pitch - 0.08});
          break;
        default:
          return;
      }
      event.preventDefault();
      requestDraw();
    };
    canvas.addEventListener('pointermove', updateOrbit);
    canvas.addEventListener('keydown', handleOrbitKey);
    canvas.addEventListener('wheel', updateZoom, {passive: true});
    const splitter = compareCascades || compareContact
      ? createShadowComparisonSplitter(
          canvas,
          canvas.parentElement ?? undefined,
          value => {
            comparisonSplit = value;
            requestDraw();
          },
          example
        )
      : null;

    return {
      /** Applies changed settings and records the scene into the preview framebuffer. */
      draw(settings, framebuffer, aspect) {
        if (settings.quality !== currentQuality) {
          scene.setQuality(settings.quality);
          currentQuality = settings.quality;
        }
        splitter?.updateLayout();
        scene.draw({
          framebuffer,
          aspect,
          cascadeSplit: comparisonSplit,
          contactSplit: comparisonSplit,
          eye: orbit.getEyePosition(),
          debugView: compareCascades ? 'Cascade comparison' : 'Beauty',
          sourceAngularRadius: settings.sourceAngularRadius,
          sunTime: 0.7
        });
      },
      /** Detaches input handlers and releases the orbit, divider, and scene resources. */
      destroy() {
        canvas.removeEventListener('pointermove', updateOrbit);
        canvas.removeEventListener('keydown', handleOrbitKey);
        canvas.removeEventListener('wheel', updateZoom);
        splitter?.destroy();
        orbit.destroy();
        scene.destroy();
      }
    };
  };
}

/** Accessible label for each compact preview. */
const LABELS: Record<ShadowExample, string> = {
  softness: 'Directional shadow softness',
  cascades: 'Directional shadow cascades',
  quality: 'Directional shadow quality',
  contact: 'Contact shadow refinement'
};

/** Pairs one shadow concept’s live canvas with its code and settings. */
export function ShadowMapInlineExample({example}: {example: ShadowExample}): React.JSX.Element {
  const [sourceAngularRadius, setSourceAngularRadius] = useState(0.012);
  const [quality, setQuality] = useState<ShadowQuality>('balanced');
  const settings = useMemo(
    () => ({example, sourceAngularRadius, quality}),
    [example, sourceAngularRadius, quality]
  );

  let code: string;
  let controls: React.JSX.Element | undefined;

  switch (example) {
    case 'softness':
      code = `const sun = {
  direction: sunDirection,
  sourceAngularRadius: ${sourceAngularRadius.toFixed(3)}
};

// Pass to renderer.render():
// directionalLights: [sun]`;
      controls = (
        <label>
          Sun radius
          <input
            type="range"
            min={0.001}
            max={0.03}
            step={0.001}
            value={sourceAngularRadius}
            onChange={event => setSourceAngularRadius(event.currentTarget.valueAsNumber)}
          />
          <output>{sourceAngularRadius.toFixed(3)} rad</output>
        </label>
      );
      break;
    case 'cascades':
      code = `let viewDepth = -viewPosition.z;
let cascade =
  shadow_getDirectionalCascadeIndex(
    viewDepth
  );

if (position.x >= dividerPixel) {
  return cascadeColors[cascade];
}`;
      break;
    case 'contact':
      code = `const renderer = new EffectRenderer(
  device,
  {effects: [{
    effect: contactShadows,
    options: {quality: 'cinematic'}
  }]}
);`;
      break;
    case 'quality':
      code = `const renderer = new ShadowMapRenderer(
  device,
  {quality: '${quality}'}
);`;
      controls = (
        <label>
          Quality
          <select value={quality} onChange={event => setQuality(event.currentTarget.value as ShadowQuality)}>
            <option value="low">Low</option>
            <option value="balanced">Balanced</option>
            <option value="cinematic">Cinematic</option>
          </select>
        </label>
      );
      break;
  }

  return (
    <InlineGPUExample
      label={LABELS[example]}
      canvasInstructions="Drag or use the arrow keys to orbit. Hold Command or Ctrl while scrolling to zoom."
      code={code}
      language={example === 'cascades' ? 'wgsl' : 'typescript'}
      controls={controls}
      settings={settings}
      loadRenderer={loadShadowRenderer}
    />
  );
}
