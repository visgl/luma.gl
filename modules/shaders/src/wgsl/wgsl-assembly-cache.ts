// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {AssemblyCache} from '../api/shader-assembly/assembly-cache';
import type {WGSLBindingAssignment} from '../api/shader-assembly/shader-assembly-types';
import type {ShaderBindingDebugRow} from './wgsl-binding-debug';
import type {ShaderLayout} from '../types/index';

/** Assembly data that can be reused without retaining a model or its uniform callbacks. */
type AssemblyOutput = {
  /** Fully preprocessed WGSL. */
  source: string;
  /** Module declarations in allocation order. */
  bindingAssignments: WGSLBindingAssignment[];
  /** Debug rows for the assigned slots. */
  bindingTable: ShaderBindingDebugRow[];
  /** Interface scanned from the final source. */
  shaderLayout: ShaderLayout | null;
};

/** WGSL results. Clones mutable metadata on each read and write. */
export class WGSLAssemblyCache extends AssemblyCache<AssemblyOutput> {
  constructor(byteLimit?: number) {
    super({
      copy: output => structuredClone(output),
      // The cached source is a raw string. Only estimate the metadata with JSON.
      getSize: output => output.source.length + JSON.stringify({...output, source: ''}).length,
      byteLimit
    });
  }
}
