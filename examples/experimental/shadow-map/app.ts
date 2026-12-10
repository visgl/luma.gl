// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {AnimationLoopTemplate, OrbitControls, type AnimationProps} from '@luma.gl/engine/api';
import type {ComparisonSplitter} from '@luma.gl/engine/api';
import {type Panel, type SettingsSchema} from '@deck.gl-community/panels';
import {
  ExamplePanelManager,
  ExampleSettingsPanelManager,
  makeExamplePanelHostHtml,
  makeHtmlCustomPanel,
  makeExampleTabbedPanel
} from '../../example-panels';
import {PCSS_BACKGROUND_HTML} from './app-ui';

import {
  createShadowComparisonSplitter,
  DEBUG_VIEWS,
  DirectionalShadowScene,
  SHADOW_QUALITIES,
  SHADOW_SCENE_TARGET,
  type DebugView,
  type ShadowQuality
} from './shadow-scene';

type ShadowMapSettings = {
  quality: ShadowQuality;
  debugView: DebugView;
  sourceAngularRadius: number;
  animateSun: boolean;
  autoOrbitCamera: boolean;
};

const DEFAULT_SETTINGS: ShadowMapSettings = {
  quality: 'balanced',
  debugView: 'Cascade comparison',
  sourceAngularRadius: 0.012,
  animateSun: true,
  autoOrbitCamera: true
};

/** Study scene for directional shadow-map resolution, filtering, and cascades. */
export default class AppAnimationLoopTemplate extends AnimationLoopTemplate {
  static info = makeExamplePanelHostHtml();

  readonly scene: DirectionalShadowScene;
  readonly panels: ExamplePanelManager;
  readonly settingsPanel: ExampleSettingsPanelManager;
  orbitControls: OrbitControls | null = null;
  private cascadeSplitter: ComparisonSplitter | null = null;
  private cascadeSplit = 0.5;
  settings: ShadowMapSettings = {...DEFAULT_SETTINGS};

  constructor({device}: AnimationProps) {
    super();
    this.scene = new DirectionalShadowScene(device, this.settings.quality);
    this.settingsPanel = new ExampleSettingsPanelManager({
      id: 'shadow-map-quality-settings',
      schema: makeSettingsSchema(),
      settings: this.settings,
      onSettingsChange: this.handleSettingsChange
    });
    this.panels = new ExamplePanelManager({panel: this.makePanel()});
    this.panels.mount();
  }

  override async onInitialize({canvas}: AnimationProps): Promise<void> {
    if (canvas instanceof HTMLCanvasElement) {
      this.orbitControls = new OrbitControls(canvas, {
        target: SHADOW_SCENE_TARGET,
        distance: 40.2,
        yaw: 0.75,
        pitch: 0.41,
        minDistance: 20,
        maxDistance: 80,
        minPitch: 0.08,
        maxPitch: 1.2,
        wheelZoomRequiresModifier: true,
        autoRotate: this.settings.autoOrbitCamera,
        autoRotateSpeed: 0.08
      });
      const host = canvas.offsetParent;
      this.cascadeSplitter = createShadowComparisonSplitter(
        canvas,
        host instanceof HTMLElement && host !== canvas.ownerDocument.body ? host : undefined,
        value => {
          this.cascadeSplit = value;
        }
      );
    }
  }

  onRender({device, aspect, tick, time}: AnimationProps): void {
    if (!device.getDefaultCanvasContext().isVisible) {
      return;
    }
    this.orbitControls?.update(time);
    this.cascadeSplitter?.updateLayout();
    this.scene.draw({
      aspect,
      cascadeSplit: this.cascadeSplit,
      debugView: this.settings.debugView,
      eye: this.orbitControls?.getEyePosition() || [25, 18, 27],
      sourceAngularRadius: this.settings.sourceAngularRadius,
      sunTime: this.settings.animateSun ? tick / 1000 : 0.7
    });
  }

  onFinalize(): void {
    this.settingsPanel.finalize();
    this.panels.finalize();
    this.orbitControls?.destroy();
    this.cascadeSplitter?.destroy();
    this.scene.destroy();
  }

  private makePanel(): Panel {
    return makeExampleTabbedPanel({
      id: 'shadow-map-quality-tabs',
      title: 'Effects: Shadow Map',
      sourcePaths: ['experimental/shadow-map/app.ts', 'experimental/shadow-map/shadow-scene.ts'],
      panels: [
        this.settingsPanel.makePanel(),
        makeHtmlCustomPanel({
          id: 'shadow-map-quality-description',
          title: 'Overview',
          html: `<p>Drag the scene to orbit or drag the divider to reveal cascade colors. Hold Command or Ctrl while scrolling to zoom. Compare map resolution and filtering on the thin fence and the long shadows.</p>${PCSS_BACKGROUND_HTML}`
        })
      ]
    });
  }

  private readonly handleSettingsChange = (nextSettings: Record<string, unknown>): void => {
    this.settings = {...this.settings, ...(nextSettings as ShadowMapSettings)};
    this.scene.setQuality(this.settings.quality);
    this.orbitControls?.setAutoRotate(this.settings.autoOrbitCamera);
    this.cascadeSplitter?.setVisible(this.settings.debugView === 'Cascade comparison');
  };
}

function makeSettingsSchema(): SettingsSchema {
  return {
    title: 'Settings',
    sections: [
      {
        id: 'quality',
        name: 'Quality',
        initiallyCollapsed: false,
        settings: [
          {
            name: 'quality',
            label: 'Preset',
            type: 'select',
            persist: 'none',
            options: [...SHADOW_QUALITIES]
          },
          {
            name: 'sourceAngularRadius',
            label: 'Sun Angular Radius',
            type: 'number',
            persist: 'none',
            min: 0.001,
            max: 0.03,
            step: 0.001
          },
          {
            name: 'debugView',
            label: 'View',
            type: 'select',
            persist: 'none',
            options: [...DEBUG_VIEWS]
          },
          {
            name: 'animateSun',
            label: 'Animate Sun',
            type: 'boolean',
            persist: 'none'
          },
          {
            name: 'autoOrbitCamera',
            label: 'Auto Orbit',
            type: 'boolean',
            persist: 'none'
          }
        ]
      }
    ]
  };
}
