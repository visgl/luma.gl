// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {describe, expect, test} from 'vitest';
import type {Buffer} from '@luma.gl/core/api';
import {getWebGPUTestDevice} from '@luma.gl/core/test-utils';
import GPUSceneGraphAnimationLoopTemplate from '../../examples/experimental/gpu-scene-graph/app';
import {SCENE_GRAPH_CAPACITY} from '../../examples/experimental/gpu-scene-graph/scene-graph-data';

describe('GPU conventional scene graph explorer', () => {
  test('adapts a CPU hierarchy and preserves stable group controls and measured scene mutations', async () => {
    const device = await getWebGPUTestDevice();
    if (
      !device ||
      device.info.gpu === 'software' ||
      device.info.gpuType === 'cpu' ||
      device.info.fallback
    ) {
      return;
    }

    const host = document.createElement('div');
    host.id = 'example-panel-host';
    document.body.append(host);
    let explorer: GPUSceneGraphAnimationLoopTemplate | null = null;
    try {
      explorer = new GPUSceneGraphAnimationLoopTemplate({device});
      const state = explorer as unknown as {
        resources: {
          width: number;
          height: number;
          compiled: {stats: {nodeOrder: string[]}};
          scene: {
            activeCount: number;
            getRecordIndex: (id: number) => number | undefined;
          };
          commands: {capacity: number};
          visibleCount: Buffer;
          pickResult: Buffer;
        };
        pendingPick: [number, number];
        enabledGroups: number;
        selectedObjectId: number;
      };
      expect(state.resources.scene.activeCount).toBe(SCENE_GRAPH_CAPACITY);
      expect(state.resources.scene.getRecordIndex(10_003)).toBe(1);
      expect(state.resources.commands.capacity).toBe(SCENE_GRAPH_CAPACITY);
      expect(state.resources.compiled.stats.nodeOrder).toContain('scene-graph-visibility');
      expect(state.resources.compiled.stats.nodeOrder).toContain('scene-graph-picking');
      expect(state.resources.compiled.stats.nodeOrder).toContain(
        'scene-graph-resource-groups-classify'
      );

      const structures = host.querySelector<HTMLInputElement>('[data-group="1"]');
      expect(structures).not.toBeNull();
      structures!.checked = false;
      structures!.dispatchEvent(new Event('change', {bubbles: true}));
      expect(state.enabledGroups).toBe(0b101);

      // With the middle group hidden, compacted position 48 addresses scene slot 96.
      const readWord = async (buffer: Buffer) => {
        const bytes = await buffer.readAsync(0, 4);
        return new Uint32Array(bytes.buffer, bytes.byteOffset, 1)[0];
      };
      for (const groups of [0b101, 0, 0b101]) {
        state.enabledGroups = groups;
        state.pendingPick = [-0.92, -0.91 + 8 * 0.164];
        explorer.onRender({device});
        device.submit();
        expect(await readWord(state.resources.visibleCount)).toBe(groups ? 96 : 0);
        expect(await readWord(state.resources.pickResult)).toBe(groups ? 96 : 0xffffffff);
      }
      state.selectedObjectId = 10_003;
      host.querySelector<HTMLButtonElement>('[data-move]')!.click();
      expect(host.querySelector('[data-scene-graph-mutation]')?.textContent).toContain('bytes');
      host.querySelector<HTMLButtonElement>('[data-remove]')!.click();
      expect(state.resources.scene.activeCount).toBe(SCENE_GRAPH_CAPACITY - 1);
      expect(state.resources.scene.getRecordIndex(10_003)).toBeUndefined();
      const canvasContext = device.getDefaultCanvasContext();
      const size = canvasContext.getDrawingBufferSize();
      const {compiled, scene, commands} = state.resources;
      const order = compiled.stats.nodeOrder;
      expect(order.indexOf('scene-graph-render')).toBeGreaterThan(
        order.indexOf('scene-graph-visibility')
      );
      expect(order.at(-1)).toContain('scene-antialias');
      try {
        canvasContext.canvas.width = 0;
        explorer.onRender({device});
        expect(state.resources.compiled).toBe(compiled);
        canvasContext.setDrawingBufferSize(size[0] + 1, size[1] + 1);
        explorer.onRender({device});
        device.submit();
        expect(state.resources.compiled).not.toBe(compiled);
        // A host resize can supersede a deferred request during framebuffer acquisition.
        canvasContext.setDrawingBufferSize(size[0] + 2, size[1] + 2);
        canvasContext.canvas.width = size[0] + 3;
        canvasContext.canvas.height = size[1] + 3;
        explorer.onRender({device});
        device.submit();
        expect([state.resources.width, state.resources.height]).toEqual([size[0] + 3, size[1] + 3]);
        expect(state.resources.scene).toBe(scene);
        expect(state.resources.commands).toBe(commands);
        expect(scene.activeCount).toBe(SCENE_GRAPH_CAPACITY - 1);
        expect(explorer.graphInspector.getSnapshot().graphs).toHaveLength(1);
      } finally {
        canvasContext.setDrawingBufferSize(...size);
      }
    } finally {
      explorer?.onFinalize();
      host.remove();
    }
  });
});
