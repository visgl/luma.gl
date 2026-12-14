// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {AnimationProps} from '@luma.gl/engine/api';
import {AnimationLoopTemplate} from '@luma.gl/engine/api';
import {ArrowTemporalStarfieldRenderer} from './arrow-temporal-starfield-renderer';
import {ArrowTemporalStarfieldDataSource} from './arrow-temporal-starfield-data-source';
import {makeArrowExamplePanelHostHtml} from '../arrow-example-panels';

export const title = 'Time: Blinking Stars';
export const description =
  'Scalar Arrow Timestamp and Duration columns normalized to relative Float32 GPU rows for blinking star instances.';

export default class ArrowTemporalStarfieldAnimationLoopTemplate extends AnimationLoopTemplate {
  static info = makeArrowExamplePanelHostHtml();
  /** Surface asynchronous stream failures on the next render. */
  private streamError?: Error;
  readonly layer: ArrowTemporalStarfieldRenderer;
  readonly dataSource: ArrowTemporalStarfieldDataSource;

  constructor({device}: AnimationProps) {
    super();
    this.layer = new ArrowTemporalStarfieldRenderer(device);
    this.dataSource = new ArrowTemporalStarfieldDataSource({
      device,
      onDataUpdated: props =>
        this.layer.setProps({
          ...props,
          onDataError: error => {
            this.streamError = error instanceof Error ? error : new Error(String(error));
          }
        }),
      onRendererPropsUpdated: props => this.layer.setProps(props)
    });
  }

  override async onInitialize(): Promise<void> {
    this.dataSource.initialize();
  }

  override onRender({device, time}: AnimationProps): void {
    if (this.streamError) throw this.streamError;
    const framebuffer = device.getDefaultCanvasContext().getCurrentFramebuffer();
    if (!framebuffer) return;
    const renderPass = device.beginRenderPass({framebuffer, clearColor: [0.005, 0.008, 0.024, 1]});
    this.layer.draw(renderPass, {time});
    renderPass.end();
    this.dataSource.updateLabels(this.layer);
  }

  override onFinalize(): void {
    this.dataSource.finalize();
    this.layer.destroy();
  }
}
