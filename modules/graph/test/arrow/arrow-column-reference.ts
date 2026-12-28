// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {ArrowColumnGPUVectorOptions} from '@luma.gl/graph/arrow';
import * as arrow from 'apache-arrow';

/** CPU payloads for one source chunk, in upload order. */
export type ReferenceArrowColumnChunk = {
  /** Converted values. */
  values: Float32Array | Uint8Array;
  /** Low Float32 components, when generated. */
  low?: Float32Array;
  /** Row validity, when nulls are preserved. */
  valid?: Uint32Array;
};

/**
 * Row-at-a-time conversion through the public Arrow accessors. This is the original implementation
 * of `convertArrowColumnToGPUVector`, kept as the expected behavior of its typed array reads.
 */
export function convertArrowColumnByRow(
  vector: arrow.Vector,
  options: ArrowColumnGPUVectorOptions
): ReferenceArrowColumnChunk[] {
  const {format, color, preserveNulls} = options;
  const width = format === 'float32' ? 1 : Number(/x([234])$/.exec(format)?.[1]);
  const list = arrow.DataType.isFixedSizeList(vector.type);
  const sourceWidth = list ? vector.type.listSize : 1;
  const type = list ? vector.type.children[0].type : vector.type;
  const chunks: ReferenceArrowColumnChunk[] = [];
  for (const data of vector.data) {
    const chunk = new arrow.Vector([data]);
    const values =
      format === 'unorm8x4'
        ? new Uint8Array(chunk.length * width)
        : new Float32Array(chunk.length * width);
    const low =
      (options.fp64 || options.transform || type instanceof arrow.Float64) && !color
        ? new Float32Array(values.length)
        : undefined;
    const valid = preserveNulls ? new Uint32Array(chunk.length) : undefined;
    for (let row = 0; row < chunk.length; row++) {
      const value = chunk.get(row);
      const source = Array.from({length: sourceWidth}, (_, component) =>
        list ? value?.get(component) : value
      );
      let rowValid =
        value !== null && source.every(component => component !== null && component !== undefined);
      const transformed =
        options.transform && rowValid ? options.transform(source.map(Number)) : source;
      if (transformed.length > width) {
        throw new Error('Arrow transformed width does not match the requested output format');
      }
      for (let component = 0; component < width; component++) {
        const input = component < transformed.length ? transformed[component] : color ? 255 : 0;
        rowValid &&= input !== null && input !== undefined;
        let number = Number(input ?? 0);
        // Floating point colors use [0, 1]; integer colors use [0, 255].
        if (color && arrow.DataType.isFloat(type) && component < transformed.length) number *= 255;
        const offset = row * width + component;
        values[offset] = color ? Math.round(Math.max(0, Math.min(255, number))) : number;
        if (low) low[offset] = number - values[offset];
      }
      if (!rowValid && !preserveNulls) throw new Error('Arrow column contains null rows');
      if (valid) valid[row] = Number(rowValid);
    }
    chunks.push({values, low, valid});
  }
  return chunks;
}
