// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {ScatterplotLayer} from '@deck.gl/layers';
import {
  GeoArrowLayer,
  ArrowPathLayer,
  ArrowPolygonLayer,
  ArrowTextLayer
} from '@deck.gl-community/arrow-layers';
import {makeGPUVectorFromArrow} from '@luma.gl/graph/arrow';
import type {Model} from '@luma.gl/engine/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import * as arrow from 'apache-arrow';
import {
  convertArrowLayerColorVector,
  readArrowLayerGPUVector
} from '../../src/layers/arrow-layer-input';

it('resolves GeoArrow point columns for the standard scatterplot layer', () => {
  const pointType = new arrow.FixedSizeList(2, new arrow.Field('value', new arrow.Float32()));
  const positions = arrow.vectorFromArray([[1, 2]], pointType);
  const radii = arrow.vectorFromArray([5], new arrow.Float32());
  const table = new arrow.Table({positions, radii});
  for (const data of [table, table.batches[0]!]) {
    const points = new GeoArrowLayer({
      data,
      geometryType: 'geoarrow.point',
      getGeometry: 'positions',
      getRadius: 'radii',
      getFillColor: [255, 128, 64, 255]
    }).renderLayers();
    expect(points).toBeInstanceOf(ScatterplotLayer);
    expect(points.props).toMatchObject({radiusUnits: 'pixels', getFillColor: [255, 128, 64, 255]});
    if (points instanceof ScatterplotLayer) {
      expect(points.props.getPosition.data).toEqual(positions.data);
      expect(points.props.getRadius.data).toEqual(radii.data);
    }
  }
});

it('Arrow deck layers do not use AttributeManager for Arrow GPU vectors', () => {
  const layers = [
    new ArrowPathLayer({id: 'path'}),
    new ArrowPolygonLayer({id: 'polygon'}),
    new ArrowTextLayer({id: 'text'})
  ];

  for (const layer of layers) {
    expect(layer.getAttributeManager(), `${layer.id} does not mirror Arrow columns`).toBe(null);
  }
  void 0;
});

it('Arrow deck layers expose their active draw models to Deck', () => {
  const pathLayer = new ArrowPathLayer({id: 'path'});
  const polygonLayer = new ArrowPolygonLayer({id: 'polygon'});
  const textLayer = new ArrowTextLayer({id: 'text'});
  const pathModel = {id: 'path-model'} as Model;
  const polygonModel = {id: 'polygon-model'} as Model;
  const polygonPickingModel = {id: 'polygon-picking-model'} as Model;
  const textModel = {id: 'text-model'} as Model;

  expect(pathLayer.getModels(), 'path layer has no model before initialization').toEqual([]);
  expect(polygonLayer.getModels(), 'polygon layer has no model before initialization').toEqual([]);
  expect(textLayer.getModels(), 'text layer has no model before initialization').toEqual([]);

  pathLayer.state = {
    batches: [
      {
        model: pathModel,
        prepared: null,
        batchIndex: 0,
        rowIndexOffset: 0,
        rowCount: 1
      }
    ],
    loadVersion: 0
  } as never;
  polygonLayer.state = {
    renderer: {model: polygonModel, pickingModel: polygonPickingModel}
  } as never;
  textLayer.state = {renderer: {model: textModel}, loadVersion: 0} as never;

  expect(pathLayer.getModels(), 'path layer exposes its draw model').toEqual([pathModel]);
  expect(polygonLayer.getModels(), 'polygon layer exposes only its draw model').toEqual([
    polygonModel
  ]);
  expect(textLayer.getModels(), 'text layer exposes its draw model').toEqual([textModel]);
  void 0;
});

it('Arrow deck layers preserve alpha blending defaults', () => {
  const pathLayer = new ArrowPathLayer({id: 'path'});
  const polygonLayer = new ArrowPolygonLayer({id: 'polygon'});
  const textLayer = new ArrowTextLayer({id: 'text'});

  for (const layer of [pathLayer, polygonLayer, textLayer]) {
    expect(layer.props.parameters.blend, `${layer.id} enables alpha blending`).toBe(true);
    expect(layer.props.parameters.depthWriteEnabled, `${layer.id} disables depth writes`).toBe(
      false
    );
    expect(layer.props.parameters.blendColorSrcFactor, `${layer.id} uses source alpha`).toBe(
      'src-alpha'
    );
  }
  void 0;
});

it('Arrow layer conversion preserves nested per-vertex color vectors', async () => {
  const device = new NullDevice({});
  const rowColorType = new arrow.FixedSizeList(
    4,
    new arrow.Field('channel', new arrow.Uint8(), false)
  );
  const vertexColorType = new arrow.List(new arrow.Field('color', rowColorType, false));
  const colors = arrow.vectorFromArray(
    [
      [
        [255, 0, 0, 255],
        [0, 255, 0, 255]
      ]
    ],
    vertexColorType
  );

  const converted = await convertArrowLayerColorVector(device, colors, 'nested-colors');

  expect(converted, 'specialized nested colors bypass fixed-width row normalization').toBe(colors);
  device.destroy();
  void 0;
});

it('Arrow path scalar GPU width vectors bypass color normalization', async () => {
  const device = new NullDevice({});
  const widths = makeGPUVectorFromArrow(
    device,
    arrow.vectorFromArray(new Float32Array([1, 2]), new arrow.Float32()),
    {name: 'widths', format: 'float32'}
  );

  const roundTrip = await readArrowLayerGPUVector(device, widths, 'widths', false);

  expect(Array.from(roundTrip.toArray()), 'reads scalar widths without color conversion').toEqual([
    1, 2
  ]);
  widths.destroy();
  device.destroy();
  void 0;
});
