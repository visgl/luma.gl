// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {createPBRMaterial} from '@luma.gl/engine/materials';
import {webgpuAdapter} from '@luma.gl/core/webgpu';
import {webgl2Adapter} from '@luma.gl/core/webgl';
import {Matrix4} from '@math.gl/core/matrix';
import {
  Scenegraph,
  createScenegraphAssetFromGeometry,
  type GeometryAssetOptions,
  type GroupNode
} from '@luma.gl/engine/scenegraph';
import {paints, vessel} from './vessel';

/** Studio lamps. The factory reads them at each draw. */
const shaderInputs = {
  lighting: {
    enabled: true,
    lights: [
      {type: 'ambient', color: [255, 255, 255], intensity: 0.35},
      {type: 'directional', color: [255, 255, 255], intensity: 2.6, direction: [0.45, -0.8, -0.5]},
      {type: 'directional', color: [214, 232, 255], intensity: 1.1, direction: [-0.6, -0.7, 0.4]}
    ]
  },
  pbrScene: {toneMapMode: 0, outputEncoding: 1}
};

/** Display any device or scene error in the page. */
function fail(error: unknown) {
  document.body.dataset.ready = 'error';
  document.querySelector('#status')!.textContent = String(error);
}

/** A new document gives the selected backend its own canvas and device. */
async function start() {
  const canvas = document.querySelector('canvas')!;
  const backend = document.querySelector<HTMLSelectElement>('#backend')!;
  const url = new URL(location.href);
  const gpu = url.searchParams.get('backend') === 'webgpu';
  backend.value = gpu ? 'webgpu' : 'webgl';
  const count = document.querySelector<HTMLSelectElement>('#count')!;
  const pitch = document.querySelector<HTMLInputElement>('#pitch')!;
  const detail = document.querySelector<HTMLSelectElement>('#detail')!;
  const paint = document.querySelector<HTMLSelectElement>('#paint')!;
  const strategy = document.querySelector<HTMLSelectElement>('#strategy')!;
  const explode = document.querySelector<HTMLInputElement>('#explode')!;

  const scanner = document.querySelector<HTMLSelectElement>('#scanner')!;
  const bearing = document.querySelector<HTMLInputElement>('#bearing')!;
  const controls = {count, pitch, detail, paint, strategy, explode, scanner, bearing};
  for (const [key, control] of Object.entries(controls)) {
    const value = url.searchParams.get(key);
    if (
      value !== null &&
      (control instanceof HTMLInputElement ||
        Array.from(control.options).some(option => option.value === value))
    )
      control.value = value;
  }
  let yaw = Number(url.searchParams.get('yaw') ?? -0.58);
  if (!Number.isFinite(yaw)) yaw = -0.58;
  let zoom = Math.max(0.5, Math.min(2.5, Number(url.searchParams.get('zoom')) || 1));
  backend.onchange = () => {
    url.searchParams.set('backend', backend.value);
    for (const [key, control] of Object.entries(controls)) url.searchParams.set(key, control.value);
    url.searchParams.set('zoom', String(zoom));
    url.searchParams.set('yaw', String(yaw));
    location.replace(url.href);
  };
  const context = gpu
    ? null
    : canvas.getContext('webgl2', {
        antialias: true,
        depth: true,
        preserveDrawingBuffer: true
      });
  if (!gpu && !context) throw Error('WebGL 2 is unavailable');
  if (gpu && !('gpu' in navigator)) throw Error('WebGPU is unavailable. Select WebGL 2.');
  const options = {createCanvasContext: {canvas, autoResize: false}, onError: fail};
  const device = context
    ? await webgl2Adapter.attach(context, options)
    : await webgpuAdapter.create(options);
  document.body.dataset.backend = device.type;
  void device.lost.then(info => {
    if (info.reason !== 'destroyed') fail(Error('Device lost. ' + info.message));
  });
  const materials = new Map(
    Object.entries(paints).map(([name, {color, metallic, roughness}]) => [
      name,
      createPBRMaterial(device, {
        id: name,
        uniforms: {
          baseColorFactor: [...color, 1],
          metallicRoughnessValues: [metallic, roughness]
        }
      })
    ])
  );
  const placements: GroupNode[] = [];
  let graph = new Scenegraph();
  let asset: ReturnType<typeof createScenegraphAssetFromGeometry> | undefined;
  const scanners: GroupNode[] = [];
  let scannerAsset: typeof asset;
  let scannerPivot: [number, number, number] = [0, 0, 0];
  let frame = 0,
    retries = 0,
    dirty = true;

  /** Swap assets after snapshotting the whole hierarchy. */
  function rebuild() {
    const {
      root,
      finishes,
      scanner: scannerRoot,
      scannerPivot: pivot
    } = vessel(
      Number(detail.value),
      Number(explode.value) / 100,
      paint.value,
      strategy.value === 'parts',
      scanner.value === 'movable'
    );
    try {
      const options: GeometryAssetOptions = {
        capacity: 128,
        strategy: strategy.value === 'merge-static' ? 'merge-static' : 'instance',
        getMaterial: node => {
          const material = materials.get(finishes.get(node) ?? '');
          return material && {material};
        },
        getShaderInputs: () => shaderInputs
      };
      const next = createScenegraphAssetFromGeometry(device, root, options);
      let nextScanner: typeof asset;
      try {
        if (scannerRoot)
          nextScanner = createScenegraphAssetFromGeometry(device, scannerRoot, options);
      } catch (error) {
        next.destroy();
        throw error;
      }
      graph.destroy();
      scannerAsset?.destroy();
      asset?.destroy();
      scannerAsset = nextScanner;
      scannerPivot = pivot;
      scanners.length = 0;
      bearing.disabled = !scannerAsset;
      graph = new Scenegraph();
      asset = next;
      placements.length = 0;
      document.querySelector('#parts')!.textContent = String(finishes.size);
      const groups = [...asset.groups, ...(scannerAsset?.groups ?? [])];
      const bytes = groups.reduce((total, group) => total + group.geometryBytes, 0);
      document.body.dataset.meshBytes = String(bytes);
      const reserved = groups.reduce((n, g) => n + g.instanceBytes, 0);
      document.body.dataset.instanceBytes = String(reserved);
      document.querySelector('#reserved')!.textContent = (reserved / 1024).toFixed(1) + ' KiB';
      document.querySelector('#bytes')!.textContent = (bytes / 1024).toFixed(1) + ' KiB';
    } finally {
      scannerRoot?.destroy();
      root.destroy();
    }
  }

  /** Position each placement in its own cell in camera space. */
  function draw() {
    frame = 0;
    try {
      if (dirty) {
        rebuild();
        dirty = false;
      }
      if (!asset) return;
      const total = Number(count.value);
      while (placements.length < total) placements.push(graph.instantiate(asset));
      while (placements.length > total) placements.pop()!.destroy();
      if (scannerAsset) {
        while (scanners.length < total) scanners.push(graph.instantiate(scannerAsset));
        while (scanners.length > total) scanners.pop()!.destroy();
      }
      document.querySelector('#degrees')!.textContent = scannerAsset
        ? bearing.value + '°'
        : 'Fixed';
      const ratio = Math.min(2, window.devicePixelRatio);
      const width = Math.max(1, Math.round(canvas.clientWidth * ratio)),
        height = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const aspect = width / height;
      const columns = Math.min(total, Math.max(1, Math.round(Math.sqrt((total * aspect) / 1.55))));
      const rows = Math.ceil(total / columns);
      const scale =
        zoom * Math.min(aspect / columns / 3.96, 1 / rows / (3.04 + Number(explode.value) * 0.009));
      placements.forEach((node, i) => {
        const column = i % columns,
          row = Math.floor(i / columns);
        const center = (Math.min(columns, total - row * columns) - 1) / 2;
        const matrix = new Matrix4()
          .translate([(2 * aspect * (column - center)) / columns, 1 - (2 * row + 1) / rows, 0])
          .scale([scale, scale, scale])
          .rotateX((Number(pitch.value) * Math.PI) / 180)
          .rotateY(yaw)
          .translate([0, -1.02 - Number(explode.value) * 0.004, 0]);
        node.setMatrix(matrix);
        // The rigid hull and its scanner are siblings. Compose the parent transform explicitly.
        if (scanners[i]) {
          const angle = i === 0 ? (Number(bearing.value) * Math.PI) / 180 : 0;
          scanners[i].setMatrix(new Matrix4(matrix).translate(scannerPivot).rotateY(angle));
        }
      });
      const pass = device.beginRenderPass({clearColor: [0.886, 0.929, 0.945, 1], clearDepth: 1});
      let draws = 0;
      try {
        // WebGPU clips depth to [0, 1]. WebGL clips to [-1, 1].
        const viewProjectionMatrix = new Matrix4();
        if (gpu) viewProjectionMatrix.translate([0, 0, 0.5]).scale([1, 1, 0.5]);
        viewProjectionMatrix.scale([1 / aspect, 1, -0.22]);
        draws = graph.draw(pass, {
          viewProjectionMatrix,
          cameraPosition: [0, 0, 5]
        });
      } finally {
        pass.end();
        device.submit();
      }
      if (context && (context.getError() || context.isContextLost()))
        throw Error('WebGL draw failed');
      const groups = [...asset.groups, ...(scannerAsset?.groups ?? [])];
      if (draws !== groups.length) {
        if (++retries > 180) throw Error('Pipelines did not become ready');
        frame = requestAnimationFrame(draw);
        return;
      }
      const triangles = total * groups.reduce((sum, g) => sum + g.triangles, 0);
      document.querySelector('#draws')!.textContent = String(draws);
      document.querySelector('#triangles')!.textContent = triangles.toLocaleString('en-US');
      document.body.dataset.ready = 'true';
    } catch (error) {
      fail(error);
    }
  }

  /** Coalesce slider and pointer updates. */
  function schedule() {
    retries = 0;
    document.body.dataset.ready = 'false';
    if (!frame) frame = requestAnimationFrame(draw);
  }
  for (const control of [paint, strategy, detail, explode, scanner])
    control.oninput = () => {
      dirty = true;
      schedule();
    };
  count.oninput = pitch.oninput = bearing.oninput = schedule;
  canvas.onpointerdown = event => canvas.setPointerCapture(event.pointerId);
  canvas.onpointermove = event => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    yaw += event.movementX * 0.01;
    pitch.value = String(Number(pitch.value) + event.movementY * 0.5);
    schedule();
  };
  canvas.onwheel = event => {
    event.preventDefault();
    zoom = Math.max(0.5, Math.min(2.5, zoom * Math.exp(-event.deltaY * 0.001)));
    schedule();
  };
  document.querySelector('button')!.onclick = () => {
    yaw = -0.58;
    zoom = 1;
    pitch.value = '22';
    schedule();
  };
  const resize = new ResizeObserver(schedule);
  resize.observe(canvas);
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    resize.disconnect();
    cancelAnimationFrame(frame);
    graph.destroy();
    scannerAsset?.destroy();
    asset?.destroy();
    for (const material of materials.values()) material.destroy();
    device.destroy();
  });
  schedule();
}
start().catch(fail);
