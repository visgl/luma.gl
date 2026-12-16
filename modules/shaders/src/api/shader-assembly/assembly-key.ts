// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

/** Keep large shader strings out of JSON escaping while preserving their exact contents. */
export function getAssemblyKey(inputs: unknown[]): string {
  let cacheable = true;
  let sources = '';
  const key = JSON.stringify(inputs, (_name, value) => {
    // JSON maps non-finite numbers to null. Do not reuse those inputs.
    if (typeof value === 'number' && !Number.isFinite(value)) cacheable = false;
    // Encode the marker itself too. Length prefixes delimit adjacent raw strings.
    if (typeof value === 'string' && (value.length > 128 || value === '@raw')) {
      sources += value.length + ':' + value;
      return '@raw';
    }
    return value;
  });
  return cacheable ? key + sources : '';
}
