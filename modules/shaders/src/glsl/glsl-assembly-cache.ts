// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {AssemblyCache} from '../api/shader-assembly/assembly-cache';

/** Only source strings can outlive the request. */
type SourcePair = {
  /** Assembled vertex source. */
  vs: string;
  /** Assembled fragment source. */
  fs: string;
};

/** GLSL source pairs. Drops the uniform getter and returns a new pair on each hit. */
export class GLSLAssemblyCache extends AssemblyCache<SourcePair> {
  constructor(byteLimit?: number) {
    super({
      copy: ({vs, fs}) => ({vs, fs}),
      getSize: ({vs, fs}) => vs.length + fs.length,
      byteLimit
    });
  }
}
