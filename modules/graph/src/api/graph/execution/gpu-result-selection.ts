// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {
  compiledOperationContracts,
  type GPUGraphOperationContracts
} from '../compiler/gpu-graph-declarations';
import {assert} from '@luma.gl/core/api';
import type {CPUVector} from '../../data/cpu-vector';
import type {GPUVector} from '../../data/gpu-vector';
import {
  GPUGraphScalar,
  GPUGraphTexture,
  GPUGraphVector,
  type FormatOnly,
  type GPUGraphTextureDescriptor,
  type GPUGraphScalarDescriptor,
  type GPUGraphVectorDescriptor,
  type GPUGraphVectorFormat
} from '../gpu-graph-value';
import type {GPUGraphTextureBinding, GPUGraphOutputs} from '../compiler/gpu-texture-plan';
import type {GPUGraphOperationLowering} from '../compiler/gpu-graph-lowering';

/** Expected logical kind and storage format of each selected output. */
export type GPUGraphResultSelection = Readonly<
  Record<
    string,
    GPUGraphScalarDescriptor | GPUGraphVectorDescriptor | FormatOnly<GPUGraphTextureDescriptor>
  >
>;
/** Requested residency of a materialized numeric output. */
type Location = 'cpu' | 'gpu';
/** A CPU or GPU vector with the expected row format. */
type NumericResult<Format extends GPUGraphVectorFormat, Residency> = Residency extends 'cpu'
  ? CPUVector<Format>
  : GPUVector<Format>;
// Only the resolved result carries a proven length. A caller can supply an ordinary vector.
/** A checked shape refines the row count without changing the underlying storage format. */
type WithShape<Value, Descriptor> = Descriptor extends {
  readonly length: infer Length extends number;
}
  ? Value & {readonly length: Length}
  : Value;
/** Runtime handle for one logical value. */
type Result<Descriptor, Residency> = Descriptor extends {type: 'texture'}
  ? GPUGraphTextureBinding
  : Descriptor extends {format: infer Format extends GPUGraphVectorFormat}
    ? WithShape<NumericResult<Format, Residency>, Descriptor>
    : never;
/** Result handles inferred from checked outputs and their requested residency. */
export type GPUGraphSelectedResults<Selection extends GPUGraphResultSelection, Locations = {}> = {
  -readonly [Name in keyof Selection]: Result<
    Selection[Name],
    Name extends keyof Locations ? Locations[Name] : 'gpu'
  >;
};
/** Names, checked expectations, or implicit terminal outputs. */
export type OutputSelection = GPUGraphResultSelection | readonly string[] | undefined;
/** A tuple slot must designate one concrete key to promise that key in the result. */
type IsSingleOutputName<Name extends string, AllNames extends string = Name> = Name extends unknown
  ? [AllNames] extends [Name]
    ? {} extends Record<Name, unknown>
      ? false
      : true
    : false
  : never;

/** Dynamic arrays and tuples with a dynamic slot can select different keys on each call. */
type HasFixedOutputNames<Names extends readonly string[]> = number extends Names['length']
  ? false
  : {[Index in keyof Names]: IsSingleOutputName<Names[Index] & string>}[number] extends true
    ? true
    : false;

/** Exclude dynamic dictionaries, which cannot establish a particular result type. */
type FixedSchema<Schema> = string extends keyof Schema ? {} : Schema;
/** A selected input or state has a known declaration even in a mixed list of result names. */
type NamedResults<Outputs, Names extends keyof Outputs, Locations, Schema> = {
  [Name in Names]: Name extends keyof Schema
    ? Result<Schema[Name], Name extends keyof Locations ? Locations[Name] : 'gpu'>
    : Outputs[Name];
};
/** Infer descriptor handles or narrow an unchecked output map to the selected literal names. */
export type SelectedOutputs<
  Outputs extends GPUGraphOutputs,
  Selection,
  Locations,
  Inputs = {},
  State = {}
> = Selection extends GPUGraphResultSelection
  ? GPUGraphSelectedResults<Selection, Locations>
  : Selection extends readonly string[]
    ? HasFixedOutputNames<Selection> extends true
      ? NamedResults<
          Outputs,
          Selection[number],
          Locations,
          FixedSchema<Inputs> & FixedSchema<State>
        >
      : Outputs
    : Outputs;

/** Select escaping values, their residency, and optional operation lowerings. */
export type GPUGraphCompileOptions<
  Selection extends OutputSelection = OutputSelection,
  Locations extends Readonly<Record<string, Location>> = Readonly<Record<string, Location>>
> = {
  /** Resolved operation contracts carried between compiler phases. @internal */
  [compiledOperationContracts]?: GPUGraphOperationContracts;
  /** Inline compatible single-use float32 expressions. Defaults to false. */
  fuseExpressions?: boolean;
  /** Number of idle shape specializations retained per GPU stage. Zero disables reuse. Defaults to one. */
  maxCachedExecutables?: number;
  /** Maximum combined estimated scratch bytes in each GPU stage's idle cache. Unlimited by default. */
  maxCachedTransientBytes?: number;
  /** Additional backend lowerers registered for custom operation discriminators. */
  lowerings?: readonly GPUGraphOperationLowering[];
  /** Names or checked value descriptors selecting results exposed to callers. */
  outputs?: Selection;
  /** Requested CPU or GPU residency for selected results. Textures are GPU resident. */
  outputLocations?: Locations & {
    [Name in keyof Locations]: Selection extends GPUGraphResultSelection
      ? Name extends keyof Selection
        ? Selection[Name] extends {type: 'texture'}
          ? 'gpu'
          : Location
        : never
      : Selection extends readonly string[]
        ? Name extends Selection[number]
          ? Location
          : never
        : Location;
  };
};

/** Validate checked descriptors against the resolved program and return ordered output names. */
export function selectGraphOutputs(
  selection: readonly string[] | GPUGraphResultSelection | undefined,
  declarations: ReadonlyMap<string, GPUGraphScalar | GPUGraphVector | GPUGraphTexture>,
  locations: Readonly<Record<string, Location>> = {}
): readonly string[] | undefined {
  if (!selection || Array.isArray(selection)) return selection as readonly string[] | undefined;
  for (const name of Object.keys(locations)) {
    // Each requested residency must belong to a selected result.
    assert(Object.hasOwn(selection, name), name);
  }
  for (const [name, descriptor] of Object.entries(selection as GPUGraphResultSelection)) {
    const declaration = declarations.get(name);
    // Output expectations describe the kind and format of an existing declaration.
    assert(declaration, name);
    assert(
      Object.keys(descriptor).every(
        key =>
          key === 'type' ||
          key === 'format' ||
          (descriptor.type === 'vector' && (key === 'length' || key === 'chunkLengths'))
      ),
      name
    );
    const kind =
      declaration instanceof GPUGraphTexture
        ? 'texture'
        : declaration instanceof GPUGraphScalar
          ? 'scalar'
          : 'vector';
    // Validate the caller's expected handle before compiling any backend resources.
    assert(descriptor.type === kind && descriptor.format === declaration.format, name);
    if (descriptor.type === 'vector' && declaration instanceof GPUGraphVector) {
      if (descriptor.length !== undefined && declaration.length !== descriptor.length)
        throw new Error('Unproven result length for ' + name);
      const chunks = descriptor.chunkLengths;
      if (
        chunks &&
        (!declaration.chunkLengths ||
          chunks.length !== declaration.chunkLengths.length ||
          chunks.some((size, index) => size !== declaration.chunkLengths?.[index]))
      )
        throw new Error('Unproven result chunks for ' + name);
    }
    // CPU readback is supported only for numeric outputs.
    assert(kind !== 'texture' || locations[name] !== 'cpu', name);
  }
  return Object.keys(selection);
}
