import React, {type ReactNode} from 'react';
import {DocsPageTabs} from './docs-page-tabs';

type ShaderModuleDocsTab = {
  id: ShaderModuleDocsTabId;
  label: string;
  href: string;
};

/** Built-in shader module documentation tab identifiers. */
export type ShaderModuleDocsTabId =
  | 'fp32'
  | 'precision-guide'
  | 'fp64'
  | 'fp64-arithmetic'
  | 'fp64-example'
  | 'lighting'
  | 'dirlight'
  | 'unlit-material'
  | 'lambert-material'
  | 'gouraud-material'
  | 'phong-material'
  | 'pbr-material';

/** Built-in shader module documentation tab group identifiers. */
export type ShaderModuleDocsTabGroupId = 'precision' | 'lighting';

const SHADER_MODULE_DOCS_TABS: Record<ShaderModuleDocsTabGroupId, ShaderModuleDocsTab[]> = {
  precision: [
    {
      id: 'precision-guide',
      label: 'Precision Guide',
      href: '/docs/api-guide/shaders/gpu-floating-point-precision'
    },
    {id: 'fp32', label: 'fp32', href: '/docs/packages/shaders/modules/fp32'},
    {id: 'fp64', label: 'fp64', href: '/docs/packages/shaders/modules/fp64'},
    {
      id: 'fp64-arithmetic',
      label: 'fp64arithmetic',
      href: '/docs/packages/shaders/modules/fp64-arithmetic'
    },
    {
      id: 'fp64-example',
      label: 'Mandelbrot',
      href: '/examples/experimental/fp64'
    }
  ],
  lighting: [
    {id: 'lighting', label: 'lighting', href: '/docs/packages/shaders/modules/lighting'},
    {id: 'dirlight', label: 'dirlight', href: '/docs/packages/shaders/modules/dirlight'},
    {id: 'unlit-material', label: 'unlitMaterial', href: '/docs/packages/shaders/modules/unlit-material'},
    {
      id: 'lambert-material',
      label: 'lambertMaterial',
      href: '/docs/packages/shaders/modules/lambert-material'
    },
    {
      id: 'gouraud-material',
      label: 'gouraudMaterial',
      href: '/docs/packages/shaders/modules/gouraud-material'
    },
    {
      id: 'phong-material',
      label: 'phongMaterial',
      href: '/docs/packages/shaders/modules/phong-material'
    },
    {
      id: 'pbr-material',
      label: 'pbrMaterial',
      href: '/docs/packages/shaders/modules/pbr-material'
    }
  ]
};

/** Renders page links with the same visual treatment as tabs for built-in shader modules. */
export function ShaderModuleDocsTabs({
  group,
  active
}: {
  group: ShaderModuleDocsTabGroupId;
  active: ShaderModuleDocsTabId;
}): ReactNode {
  const ariaLabel =
    group === 'precision'
      ? 'GPU floating-point precision documentation sections'
      : 'Built-in shader module documentation sections';

  return (
    <DocsPageTabs
      active={active}
      group={{label: ariaLabel, tabs: SHADER_MODULE_DOCS_TABS[group]}}
    />
  );
}
