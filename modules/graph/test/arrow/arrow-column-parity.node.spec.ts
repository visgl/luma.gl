// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, test, vi} from 'vitest';
import type {BufferProps} from '@luma.gl/core/api';
import {NullDevice} from '@luma.gl/core/test-utils';
import {
  convertArrowColumnToGPUVector,
  type ArrowColumnGPUVectorOptions
} from '@luma.gl/graph/arrow';
import * as arrow from 'apache-arrow';
import {convertArrowColumnByRow} from './arrow-column-reference';

/** Conversion options without the source-dependent output format. */
type ParityOptions = Omit<ArrowColumnGPUVectorOptions, 'format'>;

const ROW_COUNT = 23;
const FLOAT_VALUES = [0, -0, 0.1, 1.00000001, -3.75, 300.5, 1e-7, 0.5, NaN, Infinity, -Infinity];
const INTEGER_VALUES = [0, 1, 2, 127, 64, 5, 99];
const LARGE_INTEGERS = [0n, 1n, 255n, 9007199254740993n, 123456789012345n];

const TYPES: [string, arrow.DataType, readonly (number | bigint)[]][] = [
  ['Float16', new arrow.Float16(), FLOAT_VALUES],
  ['Float32', new arrow.Float32(), FLOAT_VALUES],
  ['Float64', new arrow.Float64(), FLOAT_VALUES],
  ['Int8', new arrow.Int8(), [...INTEGER_VALUES, -128]],
  ['Uint8', new arrow.Uint8(), [...INTEGER_VALUES, 255]],
  ['Int16', new arrow.Int16(), [...INTEGER_VALUES, -32768]],
  ['Uint16', new arrow.Uint16(), [...INTEGER_VALUES, 65535]],
  ['Int32', new arrow.Int32(), [...INTEGER_VALUES, -2147483647]],
  ['Uint32', new arrow.Uint32(), [...INTEGER_VALUES, 4294967295]],
  ['Int64', new arrow.Int64(), [...LARGE_INTEGERS, -9007199254740993n]],
  ['Uint64', new arrow.Uint64(), [...LARGE_INTEGERS, 18446744073709551615n]]
];

const NUMERIC_OPTIONS: [string, Partial<ParityOptions>][] = [
  ['plain', {}],
  ['fp64', {fp64: true}],
  ['same width transform', {transform: value => value.map(component => component * 1.1)}],
  ['narrowing transform', {transform: value => value.slice(0, 1)}],
  ['mutating transform', {transform: value => value.reverse()}],
  ['nullish transform', {transform: value => value.map(() => null as unknown as number)}],
  ['oversized transform', {transform: value => [...value, 1, 2, 3, 4]}]
];

const COLOR_OPTIONS: [string, Partial<ParityOptions>][] = [
  ['plain', {}],
  ['fp64', {fp64: true}],
  ['transform', {transform: value => [value[0], value[1] * 2, value[2], 0.5]}],
  ['narrowing transform', {transform: value => value.slice(0, 2)}]
];

/** Builds a scalar or list column. Null patterns cover whole rows and individual list components. */
function makeColumn(
  type: arrow.DataType,
  samples: readonly (number | bigint)[],
  listSize: number,
  nulls: 'none' | 'rows' | 'components'
): arrow.Vector {
  const rows = Array.from({length: ROW_COUNT}, (_, row) => {
    // The last row is null so that builders leave the child values short.
    if (nulls === 'rows' && (row % 5 === 1 || row === ROW_COUNT - 1)) return null;
    const components = Array.from({length: listSize || 1}, (_unused, component) => {
      const index = row * (listSize || 1) + component;
      return nulls === 'components' && index % 7 === 3 ? null : samples[index % samples.length];
    });
    return listSize ? components : components[0];
  });
  const columnType = listSize
    ? new arrow.FixedSizeList(listSize, new arrow.Field('value', type, true))
    : type;
  return arrow.vectorFromArray(rows, columnType);
}

/** Returns whole, sliced, re-sliced, multi-chunk and empty views of a column. */
function getColumnViews(column: arrow.Vector): [string, arrow.Vector][] {
  return [
    ['whole', column],
    ['sliced', column.slice(3, 20)],
    ['re-sliced', column.slice(2, 21).slice(7, 16)],
    ['chunked', column.slice(0, 5).concat(column.slice(9, 10), column.slice(11))],
    ['empty', column.slice(4, 4)]
  ];
}

/** Returns a value or the message of the error it throws. */
function captureResult<T>(callback: () => T): T | string {
  try {
    return callback();
  } catch (error) {
    return (error as Error).message;
  }
}

/** Compares uploaded bytes, chunk lengths and errors with row-at-a-time conversion. */
function expectParity(label: string, vector: arrow.Vector, options: ArrowColumnGPUVectorOptions) {
  const device = new NullDevice({});
  const createBuffer = vi.spyOn(device, 'createBuffer');
  const expected = captureResult(() => convertArrowColumnByRow(vector, options));
  const actual = captureResult(() => convertArrowColumnToGPUVector(device, vector, options));
  if (typeof expected === 'string' || typeof actual === 'string') {
    expect(actual, label).toBe(expected);
    for (const {value: buffer} of createBuffer.mock.results) {
      expect(buffer.destroyed, label).toBe(true);
    }
  } else {
    const payloads = createBuffer.mock.calls.map(
      ([props]) => (props as BufferProps).data as Uint8Array
    );
    const expectedPayloads = expected.flatMap(({values, low, valid}) =>
      [values, low, valid].filter(payload => payload !== undefined)
    );
    expect(payloads.length, label).toBe(expectedPayloads.length);
    expectedPayloads.forEach((payload, index) => {
      const bytes = payloads[index].slice();
      const PayloadType = payload.constructor as Float32ArrayConstructor;
      // Object.is semantics distinguish negative zero and match NaN.
      expect(new PayloadType(bytes.buffer), `${label}, buffer ${index}`).toEqual(payload);
    });
    const lengths = vector.data.map(data => data.length);
    expect(
      actual.vector.data.map(data => data.length),
      label
    ).toEqual(lengths);
    expect(
      actual.residualVector?.data.map(data => data.length),
      label
    ).toEqual(expected[0].low && lengths);
    expect(
      actual.validityVector?.data.map(data => data.length),
      label
    ).toEqual(expected[0].valid && lengths);
    actual.destroy();
  }
  device.destroy();
}

for (const [typeName, type, samples] of TYPES) {
  test(`Arrow ${typeName} columns match row-at-a-time conversion`, () => {
    for (const listSize of [0, 1, 2, 3, 4]) {
      for (const nulls of ['none', 'rows', 'components'] as const) {
        const column = makeColumn(type, samples, listSize, nulls);
        for (const [viewName, view] of getColumnViews(column)) {
          for (const preserveNulls of [false, true]) {
            const label = `${typeName}[${listSize}] ${nulls} ${viewName} preserve=${preserveNulls}`;
            for (const [optionName, options] of NUMERIC_OPTIONS) {
              for (let width = listSize || 1; width <= 4; width++) {
                const format = (width === 1 ? 'float32' : `float32x${width}`) as 'float32';
                expectParity(`${label} ${optionName} ${format}`, view, {
                  color: false,
                  preserveNulls,
                  ...options,
                  format
                });
              }
            }
            if (listSize >= 3) {
              for (const [optionName, options] of COLOR_OPTIONS) {
                expectParity(`${label} color ${optionName}`, view, {
                  color: true,
                  preserveNulls,
                  ...options,
                  format: 'unorm8x4'
                });
              }
              // Only a transform may narrow rows, so null rows still report a width error.
              expectParity(`${label} narrowed`, view, {
                color: false,
                preserveNulls,
                format: 'float32x2',
                transform: value => value.slice(0, 2)
              });
            }
          }
        }
      }
    }
  });
}

test('Arrow column conversion honors validity bitmaps with an initial offset', () => {
  // Bits 3 to 7 are in range; only bit 4 is null.
  const data = arrow.makeData({
    type: new arrow.Float32(),
    offset: 3,
    length: 5,
    nullCount: -1,
    data: new Float32Array([1, 2, 3, 4, 5]),
    nullBitmap: new Uint8Array([0b11101000])
  });
  expectParity('offset bitmap', new arrow.Vector([data]), {
    format: 'float32',
    color: false,
    preserveNulls: true
  });
});

test('Arrow transforms receive a new array for each valid row, in order', () => {
  const device = new NullDevice({});
  const received: number[][] = [];
  const source = arrow.vectorFromArray([1n, null, 3n], new arrow.Int64());
  const result = convertArrowColumnToGPUVector(device, source, {
    format: 'float32',
    color: false,
    preserveNulls: true,
    transform: value => {
      received.push(value);
      return value;
    }
  });
  expect(received).toEqual([[1], [3]]);
  result.destroy();
  device.destroy();
});
