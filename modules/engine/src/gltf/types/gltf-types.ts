// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/// <reference lib="es2025.float16" preserve="true" />

import type {GLTF, GLTFAccessor} from './gltf-json-schema';
import type {ExternalImage, TextureFormat, TypedArray} from '@luma.gl/core/api';

/** Numeric storage accepted by resolved glTF accessors, including loader extensions. */
export type GLTFTypedArray =
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float16Array
  | Float32Array
  | Float64Array
  | BigInt64Array
  | BigUint64Array;

/** Resolved byte range; offsets are relative to the supplied ArrayBuffer. */
export type GLTFExternalBuffer = {
  /** Array buffer. */
  arrayBuffer: ArrayBuffer;
  /** Byte offset from the start of the containing buffer or view. */
  byteOffset: number;
  /** Length of the covered byte range. */
  byteLength: number;
};

/** One mip level as produced by loaders.gl compressed texture parsers */
export type CompressedMipLevel = {
  /** Data. */
  data: TypedArray;
  /** Width of the resource or region. */
  width: number;
  /** Height of the resource or region. */
  height: number;
  /** Texture format when supplied. */
  textureFormat?: TextureFormat;
};

/**
 * Compressed image from current loaders.gl releases.
 * - `mipmaps` is a boolean (true), NOT an array
 * - `data` is an Array of TextureLevel-like objects
 * - Per-level `textureFormat` is already a luma.gl TextureFormat
 * - Top-level `width`/`height` may be undefined
 */
export type CompressedImageDataArray = {
  /** Compressed. */
  compressed: true;
  /** Whether mipmaps applies. */
  mipmaps?: boolean;
  /** Width of the resource or region. */
  width?: number;
  /** Height of the resource or region. */
  height?: number;
  /** Data. */
  data: CompressedMipLevel[];
};

/**
 * Hypothetical future format where `mipmaps` is an actual array.
 * Kept for forward compatibility.
 */
export type CompressedImageMipmapArray = {
  /** Compressed. */
  compressed: true;
  /** Width of the resource or region. */
  width?: number;
  /** Height of the resource or region. */
  height?: number;
  /** Mipmaps. */
  mipmaps: CompressedMipLevel[];
};

/** Union of all known loaders.gl compressed image shapes */
export type CompressedImage = CompressedImageDataArray | CompressedImageMipmapArray;

/** Borrowed native images or decoded pixel/compressed image data. */
export type GLTFImageData =
  | ExternalImage
  | CompressedImage
  | {
      /** Data. */
      data: ArrayBufferView;
      /** Whether compressed applies. */
      compressed?: boolean;
      /** Whether mipmaps applies. */
      mipmaps?: boolean;
      /** Height of the resource or region. */
      height?: number;
      /** Width of the resource or region. */
      width?: number;
      /** Components when supplied. */
      components?: number;
      /** Media type of the encoded payload. */
      mimeType?: string;
    };

/** Standard glTF JSON with resources supplied by the caller or an optional loader.
 * Compression and transcoding must be resolved before postprocessing.
 * Resources are borrowed; postprocessing does not fetch or destroy them.
 */
export type GLTFWithBuffers = {
  /** JSON. */
  json: GLTF & {
    /** Optional materialized accessor storage supplied by a decoder. */
    accessors?: (GLTFAccessor & {
      /** Value associated with this entry. */
      value?: GLTFTypedArray;
    })[];
  };
  /** Buffers. */
  buffers: GLTFExternalBuffer[];
  /** Images when supplied. */
  images?: (GLTFImageData | null)[];
  /** Binary when supplied. */
  binary?: ArrayBuffer;
  /** Base URI when supplied. */
  baseUri?: string;
  /** Decoded glTF 2.1 dependencies, indexed by the source externalAssets array. */
  externalAssets?: Array<GLTFWithBuffers | null>;
  /** Gaussian primitive descriptors supplied by the loader. */
  gaussianSplatPrimitives?: GLTFGaussianSplatDescriptor[];
};

/** Loader-supplied Gaussian primitive identity and optional decoded payload. */
export type GLTFGaussianSplatDescriptor = {
  /** Index of the source mesh. */
  meshIndex: number;
  /** Index of the source primitive within its mesh. */
  primitiveIndex: number;
  /** Source accessor indices for the primitive's Gaussian and feature attributes. */
  attributes?: Readonly<Record<string, number>>;
  /** Original Gaussian extension declaration, including its compression metadata. */
  extension?: Readonly<Record<string, unknown>>;
  /** Source buffer view containing the compressed payload. */
  compressedBufferView?: number;
  /** Decoder-specific result, such as a loaders.gl Mesh Arrow table. */
  decoded?: unknown;
  /** Copied compressed bytes retained by the loader, when available. */
  compressedBytes?: Uint8Array;
};

/** Loader-derived index runs for KHR_mesh_primitive_restart. */
export type GLTFPrimitiveRestartData = {
  /** Index of the restart. */
  readonly restartIndex: number;
  /** Ranges. */
  readonly ranges: readonly {
    /** Offset. */
    readonly offset: number;
    /** Count. */
    readonly count: number;
  }[];
};
