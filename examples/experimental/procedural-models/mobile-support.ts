// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {ExampleSupportDefinition} from '../../example-support';

/** The responsive example uses the same scene controls on both backends. */
const exampleSupport = {
  id: 'experimental/procedural-models',
  mobileMode: 'full',
  mobileProfile: 'standard',
  requirements: {backends: ['webgl2', 'webgpu']}
} satisfies ExampleSupportDefinition;

export default exampleSupport;
