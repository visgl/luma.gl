// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import React from 'react';
import {LumaExample, type LumaExampleProps} from '../../react-luma/components/luma-example';

/** Loads the full shadow scene only when the website needs to render it. */
const loadShadowMapApp = () => import('../../../../examples/experimental/shadow-map/app');

/** Renders the full scene inline or as a standalone website example using the shared controls. */
export function ShadowMapExample(props: Omit<LumaExampleProps, 'config'>): React.JSX.Element {
  return (
    <LumaExample
      id="shadow-map"
      title="Effects: Shadow Map"
      directory="experimental"
      loadTemplate={loadShadowMapApp}
      sourceFiles={['app.ts', 'shadow-scene.ts', 'shadow-glsl.ts', 'contact-refinement.ts', 'index.html', 'package.json']}
      config={{}}
      devices={['webgpu-core-max', 'webgpu-core', 'webgl2']}
      {...props}
    />
  );
}
