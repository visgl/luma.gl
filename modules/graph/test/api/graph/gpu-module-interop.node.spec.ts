// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {readFileSync} from 'node:fs';
import {expect, test} from 'vitest';
import {renderCompatibilityMatrix} from './gpu-module-interop-cases';

test('the documented compatibility table matches the browser case registry', () => {
  const path = new URL(
    '../../../../../dev-docs/roadmaps/gpugraph-compatibility.md',
    import.meta.url
  );
  const table = readFileSync(path, 'utf8').split('<!-- compatibility -->')[1]?.trim();
  expect(table).toBe(renderCompatibilityMatrix());
});
