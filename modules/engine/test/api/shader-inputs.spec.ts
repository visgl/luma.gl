// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {expect, it} from 'vitest';
import {Texture} from '../../../core/src/index';
import {
  floatColors,
  lighting,
  phongMaterial,
  picking,
  ShaderModule
} from '../../../shaders/src/index';
import type {FloatColorsProps, LightingProps, PhongMaterialProps} from '../../../shaders/src/index';
import {ShaderInputs} from '../../src/api/shader-inputs';

it('ShaderInputs#picking', () => {
  const shaderInputsUntyped = new ShaderInputs({picking});
  // Add
  shaderInputsUntyped.setProps({picking: {highlightedObjectColor: [255, 255, 255]}});
  expect(Boolean(shaderInputsUntyped), 'untyped').toBe(true);

  // @ts-expect-error
  shaderInputsUntyped.setProps({picking: {invalidKey: 1}});

  const shaderInputs = new ShaderInputs<{picking: typeof picking.props}>({picking});
  shaderInputs.setProps({picking: {highlightedObjectColor: [255, 255, 255]}});
  expect(Boolean(shaderInputs), 'typed access').toBe(true);

  void 0;
});

it('ShaderInputs#picking', () => {
  const shaderInputsUntyped = new ShaderInputs({picking});
  shaderInputsUntyped.setProps({picking: {highlightedObjectColor: [255, 255, 255]}});
  expect(Boolean(shaderInputsUntyped), 'untyped').toBe(true);

  const shaderInputs = new ShaderInputs<{picking: typeof picking.props}>({picking});
  shaderInputs.setProps({picking: {highlightedObjectColor: [255, 255, 255]}});

  // @ts-expect-error - if this stops generating an error, we have should trigger a typescript error here
  shaderInputs.setProps({picking: {invalidKey: true}});

  expect(Boolean(shaderInputs), 'typed access').toBe(true);

  // t.comment(JSON.stringify(shaderInputs.getUniformBufferValues(), null, 2));

  void 0;
});

it('ShaderInputs#picking prop merge', () => {
  const shaderInputs = new ShaderInputs<{picking: typeof picking.props}>({picking});
  const expected = {...picking.defaultUniforms} as typeof picking.uniforms;
  expect(shaderInputs.moduleUniforms.picking, 'defaults set').toEqual(expected);

  shaderInputs.setProps({picking: {highlightColor: [255, 0, 255]}});
  expected.highlightColor = [1, 0, 1, 1]; // Color normalized and alpha added
  expect(shaderInputs.moduleUniforms.picking, 'Only highlight color updated').toEqual(expected);

  // Setting the highlighted object also enables highlight
  shaderInputs.setProps({picking: {highlightedObjectColor: [255, 255, 255]}});
  expected.highlightedObjectColor = [255, 255, 255];
  expected.isHighlightActive = true;
  expect(
    shaderInputs.moduleUniforms.picking,
    'Only highlight object and highlight active updated'
  ).toEqual(expected);

  void 0;
});

it('ShaderInputs#dependencies', () => {
  type CustomProps = {color: number[]};
  const custom: ShaderModule<CustomProps> = {
    name: 'custom',
    dependencies: [picking],
    uniformTypes: {color: 'vec3<f32>'},
    propTypes: {color: {value: [0, 0, 0]}}
  };

  const shaderInputs = new ShaderInputs<{
    custom: CustomProps;
    picking: typeof picking.props;
  }>({custom});
  expect(Object.keys(shaderInputs.modules), '').toEqual(['custom', 'picking']);

  shaderInputs.setProps({
    custom: {color: [255, 0, 0]},
    picking: {highlightedObjectColor: [1, 2, 3]}
  });
  expect(shaderInputs.moduleUniforms.custom['color'], 'custom color updated').toEqual([255, 0, 0]);
  expect(
    shaderInputs.moduleUniforms.picking['highlightedObjectColor'],
    'highlight object color updated'
  ).toEqual([1, 2, 3]);

  void 0;
});

it('ShaderInputs#addModules', () => {
  const dependency: ShaderModule = {name: 'dependency'};
  const module: ShaderModule = {name: 'module', dependencies: [dependency]};
  const shaderInputs = new ShaderInputs({});

  shaderInputs.addModules([module]);

  expect(
    Boolean(shaderInputs.getModules().some(shaderModule => shaderModule.name === module.name)),
    'added module participates in shader inputs'
  ).toBe(true);
  expect(
    Boolean(shaderInputs.getModules().some(shaderModule => shaderModule.name === dependency.name)),
    'added module dependencies participate in shader inputs'
  ).toBe(true);
  void 0;
});

it('ShaderInputs#floatColors dependency props', () => {
  const shaderInputs = new ShaderInputs<{
    phongMaterial: PhongMaterialProps;
    floatColors: FloatColorsProps;
  }>({phongMaterial, floatColors});

  shaderInputs.setProps({
    phongMaterial: {
      specularColor: [2, 1, 0.5]
    },
    floatColors: {useByteColors: false}
  });

  expect(
    shaderInputs.moduleUniforms.phongMaterial.specularColor,
    'phong material uniform updated without CPU normalization'
  ).toEqual([2, 1, 0.5]);
  expect(
    shaderInputs.moduleUniforms.floatColors.useByteColors,
    'useByteColors configured directly on floatColors dependency'
  ).toBe(false);

  void 0;
});

it('ShaderInputs#bindings', () => {
  [true, false].map(callback => {
    void 0;
    type CustomProps = {color: [number, number, number]; colorTexture: Texture};
    const custom: ShaderModule<CustomProps> = {
      name: 'custom',
      uniformTypes: {color: 'vec3<f32>'},
      propTypes: {color: {value: [0, 0, 0]}}
    };
    if (callback) {
      custom.getUniforms = ({color, colorTexture}) => {
        return {color, colorTexture};
      };
    }

    const shaderInputs = new ShaderInputs<{
      custom: CustomProps;
    }>({custom});

    const MOCK_TEXTURE = 'MOCK_TEXTURE' as unknown as Texture;
    shaderInputs.setProps({
      custom: {color: [255, 0, 0], colorTexture: MOCK_TEXTURE}
    });
    expect(shaderInputs.moduleUniforms.custom['color'], 'custom color updated').toEqual([
      255, 0, 0
    ]);
    expect(shaderInputs.moduleBindings.custom['colorTexture'], 'colorTexture updated').toBe(
      MOCK_TEXTURE
    );

    const uniformValues = shaderInputs.getUniformValues();
    const bindings = shaderInputs.getBindingValues();
    expect(uniformValues, 'uniformValues correct').toEqual({custom: {color: [255, 0, 0]}});
    expect(bindings, 'bindings correct').toEqual({colorTexture: 'MOCK_TEXTURE'});

    void 0;
  });
});

it('ShaderInputs#direct bindings', () => {
  const shaderInputs = new ShaderInputs({});
  const cameraTexture = 'CAMERA_TEXTURE' as unknown as Texture;
  const nextCameraTexture = 'NEXT_CAMERA_TEXTURE' as unknown as Texture;

  shaderInputs.setProps({bindings: {cameraTexture}});
  expect(shaderInputs.getBindingValues(), 'direct binding is available to the model').toEqual({
    cameraTexture: 'CAMERA_TEXTURE'
  });

  shaderInputs.setProps({bindings: {cameraTexture: nextCameraTexture}});
  expect(shaderInputs.getBindingValues(), 'direct binding can be updated').toEqual({
    cameraTexture: 'NEXT_CAMERA_TEXTURE'
  });

  void 0;
});

it('ShaderInputs#getModuleBindingValues', () => {
  type FirstModuleProps = {firstTexture: Texture};
  type SecondModuleProps = {secondTexture: Texture};

  const firstModule: ShaderModule<FirstModuleProps> = {
    name: 'firstModule'
  };
  const secondModule: ShaderModule<SecondModuleProps> = {
    name: 'secondModule'
  };

  const shaderInputs = new ShaderInputs<{
    firstModule: FirstModuleProps;
    secondModule: SecondModuleProps;
  }>({firstModule, secondModule});

  const firstTexture = 'FIRST_TEXTURE' as unknown as Texture;
  const secondTexture = 'SECOND_TEXTURE' as unknown as Texture;
  shaderInputs.setProps({
    firstModule: {firstTexture},
    secondModule: {secondTexture}
  });

  expect(
    shaderInputs.getModuleBindingValues('firstModule'),
    'returns only bindings for the requested module'
  ).toEqual({firstTexture});
  expect(
    shaderInputs.getModuleBindingValues('secondModule'),
    'returns bindings for a different module independently'
  ).toEqual({secondTexture});
  expect(
    shaderInputs.getModuleBindingValues('missingModule'),
    'returns an empty object for unknown modules'
  ).toEqual({});
  expect(shaderInputs.getBindingValues(), 'flattened binding lookup remains unchanged').toEqual({
    firstTexture,
    secondTexture
  });

  void 0;
});

it('ShaderInputs#composite uniforms', () => {
  type CompositeUniforms = {
    light: {
      transform: {
        position: [number, number, number];
        range: number;
      };
      intensity: number;
    };
  };

  type CompositeProps = {
    light?: {
      transform?: {
        position?: [number, number, number];
        range?: number;
      };
      intensity?: number;
    };
    lightTexture?: Texture;
  };

  type CompositeBindings = {
    lightTexture: Texture;
  };

  const composite: ShaderModule<CompositeProps, CompositeUniforms, CompositeBindings> = {
    name: 'composite',
    uniformTypes: {
      light: {
        transform: {
          position: 'vec3<f32>',
          range: 'f32'
        },
        intensity: 'f32'
      }
    },
    defaultUniforms: {
      light: {
        transform: {
          position: [0, 0, 0],
          range: 1
        },
        intensity: 0.5
      }
    },
    getUniforms: props => props as Partial<CompositeUniforms & CompositeBindings>
  };

  const shaderInputs = new ShaderInputs<{
    composite: CompositeProps;
  }>({composite});

  shaderInputs.setProps({
    composite: {
      light: {
        transform: {
          position: [1, 2, 3],
          range: 10
        }
      }
    }
  });

  const MOCK_TEXTURE = 'MOCK_TEXTURE' as unknown as Texture;
  shaderInputs.setProps({
    composite: {
      light: {
        intensity: 0.8
      },
      lightTexture: MOCK_TEXTURE
    }
  });

  expect(
    shaderInputs.moduleUniforms.composite['light'],
    'nested uniforms are merged by schema'
  ).toEqual({
    transform: {
      position: [1, 2, 3],
      range: 10
    },
    intensity: 0.8
  });
  expect(
    shaderInputs.moduleBindings.composite['lightTexture'],
    'bindings still split from composite uniforms'
  ).toBe(MOCK_TEXTURE);
  expect(shaderInputs.getUniformValues(), 'getUniformValues keeps nested shape').toEqual({
    composite: {
      light: {
        transform: {
          position: [1, 2, 3],
          range: 10
        },
        intensity: 0.8
      }
    }
  });

  void 0;
});

it('ShaderInputs#lighting array-of-struct uniforms', () => {
  const shaderInputs = new ShaderInputs<{lighting: LightingProps}>({lighting});

  shaderInputs.setProps({
    lighting: {
      lights: [
        {type: 'ambient', color: [0, 0, 255]},
        {
          type: 'point',
          color: [255, 0, 0],
          position: [1, 2, 3],
          attenuation: [1, 0.25, 0.125]
        },
        {
          type: 'spot',
          color: [255, 255, 0],
          position: [0, 3, 2],
          direction: [0, -1, 0],
          innerConeAngle: 0.25,
          outerConeAngle: 0.75
        },
        {
          type: 'directional',
          color: [0, 255, 0],
          direction: [0, 1, 0]
        }
      ]
    }
  });

  expect(
    shaderInputs.moduleUniforms.lighting['pointLightCount'],
    'point light count preserved'
  ).toBe(1);
  expect(shaderInputs.moduleUniforms.lighting['spotLightCount'], 'spot light count preserved').toBe(
    1
  );
  expect(
    shaderInputs.moduleUniforms.lighting['directionalLightCount'],
    'directional light count preserved'
  ).toBe(1);
  expect(
    shaderInputs.moduleUniforms.lighting['lights'],
    'lighting module keeps nested light structs'
  ).toEqual([
    {
      color: [1, 0, 0],
      position: [1, 2, 3],
      direction: [1, 1, 1],
      attenuation: [1, 0.25, 0.125],
      coneCos: [1, 0]
    },
    {
      color: [1, 1, 0],
      position: [0, 3, 2],
      direction: [0, -1, 0],
      attenuation: [1, 0, 0],
      coneCos: [Math.cos(0.25), Math.cos(0.75)]
    },
    {
      color: [0, 1, 0],
      position: [1, 1, 2],
      direction: [0, 1, 0],
      attenuation: [1, 0, 0],
      coneCos: [1, 0]
    },
    {
      color: [1, 1, 1],
      position: [1, 1, 2],
      direction: [1, 1, 1],
      attenuation: [1, 0, 0],
      coneCos: [1, 0]
    },
    {
      color: [1, 1, 1],
      position: [1, 1, 2],
      direction: [1, 1, 1],
      attenuation: [1, 0, 0],
      coneCos: [1, 0]
    }
  ]);
  expect(shaderInputs.moduleBindings.lighting, 'lighting module does not emit bindings').toEqual(
    {}
  );
  expect(
    shaderInputs.getUniformValues(),
    'uniform values remain nested for composite arrays'
  ).toEqual({lighting: shaderInputs.moduleUniforms.lighting});

  void 0;
});

it('ShaderInputs reuses equal values and sees changes to the same input', () => {
  const inputs = new ShaderInputs<{test: {point: number[]}}>({
    test: {name: 'test', uniformTypes: {point: 'vec2<f32>'}}
  });
  const props = {test: {point: [1, 2]}};
  inputs.setProps(props);
  const first = inputs.getUniformValues().test;
  inputs.setProps({test: {point: [1, 2]}});
  expect(inputs.getUniformValues().test).toBe(first);
  props.test.point[0] = 3;
  inputs.setProps(props);
  expect(first?.['point']).toEqual([1, 2]);
  expect(inputs.getUniformValues().test?.['point']).toEqual([3, 2]);
});

it('ShaderInputs compares arrays up to 16 values and copies longer arrays', () => {
  const inputs = new ShaderInputs<{test: {matrix: number[]; values: number[]}}>({
    test: {name: 'test', uniformTypes: {matrix: 'mat4x4<f32>', values: ['f32', 17] as any}}
  });
  const matrix = Array.from({length: 16}, (_, index) => index);
  const values = Array.from({length: 17}, (_, index) => index);
  inputs.setProps({test: {matrix, values}});
  const first = inputs.getUniformValues().test;
  // An equal mat4 is reused. An equal array above the limit is copied without a scan.
  inputs.setProps({test: {matrix: [...matrix]}});
  expect(inputs.getUniformValues().test).toBe(first);
  inputs.setProps({test: {values: [...values]}});
  const second = inputs.getUniformValues().test;
  expect(second).not.toBe(first);
  expect(second?.['matrix']).toBe(first?.['matrix']);
  // A change after the limit is still applied.
  values[16] = 99;
  inputs.setProps({test: {values}});
  expect(inputs.getUniformValues().test?.['values']).toEqual(values);
  expect(second?.['values']).toEqual(Array.from({length: 17}, (_, index) => index));
});

it('ShaderInputs calls a module that changes its input on every update', () => {
  type Props = {point: number[]};
  const test: ShaderModule<Props> = {
    name: 'test',
    uniformTypes: {point: 'vec2<f32>'},
    getUniforms: props => {
      if (props.point) props.point[0]++;
      return props;
    }
  };
  const inputs = new ShaderInputs<{test: Props}>({test});
  const props = {test: {point: [0, 1]}};
  inputs.setProps(props);
  inputs.setProps(props);
  expect(inputs.getUniformValues().test?.['point']).toEqual([2, 1]);
});

it('ShaderInputs keeps nested uniform values that did not change', () => {
  const shaderInputs = new ShaderInputs<{lighting: LightingProps}>({lighting});
  const getProps = (pointColor: [number, number, number]): {lighting: LightingProps} => ({
    lighting: {
      lights: [
        {type: 'point', color: pointColor, position: [1, 2, 3]},
        {type: 'directional', color: [0, 255, 0], direction: [0, 1, 0]}
      ]
    }
  });
  const seen: Record<string, number> = {};
  shaderInputs.setProps(getProps([255, 0, 0]));
  expect(Object.keys(shaderInputs.getChangedUniformValues(seen))).toEqual(['lighting']);
  const first = shaderInputs.moduleUniforms.lighting;

  shaderInputs.setProps(getProps([255, 0, 0]));
  expect(shaderInputs.moduleUniforms.lighting, 'equal lights keep the values').toBe(first);
  expect(shaderInputs.getChangedUniformValues(seen), 'equal lights are not uploaded').toEqual({});

  shaderInputs.setProps(getProps([0, 0, 255]));
  const {lights, ...others} = shaderInputs.getChangedUniformValues(seen).lighting as any;
  const {lights: firstLights, ...firstOthers} = first as any;
  expect(lights[0].color, 'the changed light is uploaded').toEqual([0, 0, 1]);
  expect(firstLights[0].color, 'the earlier values stay as they were').toEqual([1, 0, 0]);
  expect(lights[0].position).toBe(firstLights[0].position);
  expect(lights[1]).toBe(firstLights[1]);
  expect(others).toEqual(firstOthers);
});

it('ShaderInputs merges declared values as uniforms and other values as bindings', () => {
  const inputs = new ShaderInputs<{test: any}>({
    test: {name: 'test', uniformTypes: {light: {position: 'vec3<f32>', range: 'f32'}}}
  });
  const texture = {texture: true};
  inputs.setProps({test: {light: {position: [1, 2, 3], range: 10}, scale: 2, texture}});
  expect(inputs.moduleUniforms.test).toEqual({light: {position: [1, 2, 3], range: 10}, scale: 2});
  expect(inputs.moduleBindings.test).toEqual({texture});

  const uniforms = inputs.moduleUniforms.test;
  const bindings = inputs.moduleBindings.test;
  inputs.setProps({test: {light: undefined, texture}});
  expect(inputs.moduleUniforms.test).toBe(uniforms);
  expect(inputs.moduleBindings.test).toBe(bindings);

  // A partial struct keeps the other fields. An explicit `undefined` clears a binding.
  inputs.setProps({test: {light: {range: 20}, texture: undefined}});
  expect(inputs.moduleUniforms.test).toEqual({light: {position: [1, 2, 3], range: 20}, scale: 2});
  expect(inputs.moduleBindings.test).toEqual({texture: undefined});
});
