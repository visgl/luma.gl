// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {getWebGLTestDevice} from '@luma.gl/core/test-utils';

const BAD_SHADER_SOURCE = `\
#define BAD_SHADERS
#define WILL_FAIL
vec4 goggledygook = 100;
#define AND_NEVER_GET_HERE
#define AND_NEVER_EVER_GET_HERE
`;

it('reports WebGL shader compilation errors immediately in debug mode', async () => {
  const device = await getWebGLTestDevice();
  expect(device.props.debug).toBe(true);
  expect(() => device.createShader({stage: 'vertex', source: BAD_SHADER_SOURCE})).toThrow();
});
