// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import type {Binding, CompositeShaderType} from '@luma.gl/core/api';
import {log} from '@luma.gl/core/api';
// import type {VariableShaderType, UniformValue, UniformFormat, UniformInfoDevice, Texture, Sampler} from '@luma.gl/core/api';
import {
  getShaderModuleDependencies,
  ShaderModule,
  ShaderModuleUniformValue
} from '@luma.gl/shaders';
import {isUniformValue} from './model/split-uniforms-and-bindings';
import type {_TextureBindingSource as TextureBindingSource} from '@luma.gl/graph/api';

/** Shader binding accepted by ShaderInputs, including deferred texture binding sources. */
export type ShaderInputBinding = Binding | TextureBindingSource;

export type ShaderInputsOptions = {
  disableWarnings?: boolean;
};

export type ShaderInputsProps<
  ShaderPropsT extends Partial<Record<string, Record<string, unknown>>>
> = Partial<{[P in keyof ShaderPropsT]?: Partial<ShaderPropsT[P]>}> & {
  /** Shader resource bindings that are not owned by a shader module. */
  bindings?: Record<string, ShaderInputBinding>;
};

type ShaderInputsModule = Pick<
  ShaderModule<any, any, any>,
  'bindingLayout' | 'defaultUniforms' | 'dependencies' | 'getUniforms' | 'name' | 'uniformTypes'
>;

/**
 * ShaderInputs holds uniform and binding values for one or more shader modules,
 * - It can generate binary data for any uniform buffer
 * - It can manage a uniform buffer for each block
 * - It can update managed uniform buffers with a single call
 * - It performs some book keeping on what has changed to minimize unnecessary writes to uniform buffers.
 */
export class ShaderInputs<
  ShaderPropsT extends Partial<Record<string, Record<string, unknown>>> = Partial<
    Record<string, Record<string, unknown>>
  >
> {
  options: Required<ShaderInputsOptions> = {
    disableWarnings: false
  };

  /** Registered shader modules, including resolved dependencies. */
  // @ts-ignore Fix typings
  modules: Readonly<{[P in keyof ShaderPropsT]: ShaderInputsModule}>;

  /** Stores the uniform values for each module */
  moduleUniforms: Record<keyof ShaderPropsT, Record<string, ShaderModuleUniformValue>>;
  /** Stores resource bindings for each module. */
  moduleBindings: Record<keyof ShaderPropsT, Record<string, ShaderInputBinding>>;
  /** Stores shader resource bindings that are not owned by a shader module. */
  directBindings: Record<string, ShaderInputBinding> = {};
  /** Incremented each time a module's uniform values are replaced, so uploads can skip unchanged modules. */
  moduleUniformVersions: Record<string, number> = {};
  /** Tracks if uniforms have changed */
  // moduleUniformsChanged: Record<keyof ShaderPropsT, false | string>;

  /**
   * Creates shader input storage for one or more shader modules.
   * @param modules Initial shader modules keyed by module name.
   * @param options Shader input behavior options.
   */
  constructor(
    // @ts-ignore Fix typings
    modules: {[P in keyof ShaderPropsT]?: ShaderInputsModule},
    options?: ShaderInputsOptions
  ) {
    Object.assign(this.options, options);

    // Extract modules with dependencies
    const resolvedModules = getShaderModuleDependencies(
      Object.values(modules).filter(isShaderInputsModuleWithDependencies)
    );
    for (const resolvedModule of resolvedModules) {
      // @ts-ignore
      modules[resolvedModule.name] = resolvedModule;
    }

    log.log(1, 'Creating ShaderInputs with modules', Object.keys(modules))();

    // Store the module definitions and create storage for uniform values and binding values, per module
    // @ts-ignore Fix typings
    this.modules = modules as {[P in keyof ShaderPropsT]: ShaderInputsModule};
    this.moduleUniforms = {} as Record<
      keyof ShaderPropsT,
      Record<string, ShaderModuleUniformValue>
    >;
    this.moduleBindings = {} as Record<keyof ShaderPropsT, Record<string, ShaderInputBinding>>;

    // Initialize the modules
    for (const [name, module] of Object.entries(modules)) {
      if (module) {
        this._addModule(module);
        if (module.name && name !== module.name && !this.options.disableWarnings) {
          log.warn(`Module name: ${name} vs ${module.name}`)();
        }
      }
    }
  }

  /** Destroy */
  destroy(): void {}

  /**
   * Set module props
   */
  setProps(props: ShaderInputsProps<ShaderPropsT>): void {
    if (props.bindings) {
      Object.assign(this.directBindings, props.bindings);
    }

    for (const name of Object.keys(props)) {
      if (name === 'bindings') {
        continue;
      }

      const moduleName = name as keyof ShaderPropsT;
      const moduleProps = props[moduleName] || {};
      const module = this.modules[moduleName];
      if (!module) {
        // Ignore props for unregistered modules
        if (!this.options.disableWarnings) {
          log.warn(`Module ${name} not found`)();
        }
      } else {
        const oldUniforms = this.moduleUniforms[moduleName];
        const values = module.getUniforms?.(moduleProps, oldUniforms) || (moduleProps as any);
        this._mergeModuleValues(
          moduleName,
          values,
          module.uniformTypes as Readonly<Record<string, CompositeShaderType>>
        );
      }

      // console.log(`setProps(${String(moduleName)}`, moduleName, this.moduleUniforms[moduleName])
    }
  }

  /** Returns registered shader modules, including resolved dependencies. */
  getModules(): ShaderModule[] {
    return Object.values(this.modules) as ShaderModule[];
  }

  /**
   * Adds shader modules that should participate in subsequent uniform and binding updates.
   * Module dependencies are resolved before new module state is initialized.
   * @param modules Shader modules to register after construction.
   */
  addModules(modules: ShaderInputsModule[]): void {
    const modulesToAdd = getShaderModuleDependencies(modules);

    for (const module of modulesToAdd) {
      const moduleName = module.name as keyof ShaderPropsT;
      if (!this.modules[moduleName]) {
        // @ts-ignore The ShaderInputs module registry is intentionally extended at runtime.
        this.modules[moduleName] = module;
        this._addModule(module);
      }
    }
  }

  /**
   * Returns the uniform values of the modules whose values were replaced since the versions
   * recorded in `seen`, and records the current versions there. A caller that uploads uniforms
   * every draw passes its own `seen` map and re-packs only what changed.
   */
  getChangedUniformValues(
    seen: Record<string, number>
  ): Partial<Record<keyof ShaderPropsT, Record<string, ShaderModuleUniformValue>>> {
    const changed: Partial<Record<keyof ShaderPropsT, Record<string, ShaderModuleUniformValue>>> =
      {};
    for (const moduleName in this.moduleUniformVersions) {
      const version = this.moduleUniformVersions[moduleName];
      if (seen[moduleName] !== version) {
        changed[moduleName as keyof ShaderPropsT] =
          this.moduleUniforms[moduleName as keyof ShaderPropsT];
        seen[moduleName] = version;
      }
    }
    return changed;
  }

  /**
   * Get all uniform values for all modules.
   *
   * Returns the live objects, which an application may change in place. Every module counts as
   * changed from here on, so the next `updateShaderInputs()` compares and uploads all of them.
   * Code that only reads a value should read `moduleUniforms` instead.
   */
  getUniformValues(): Partial<
    Record<keyof ShaderPropsT, Record<string, ShaderModuleUniformValue>>
  > {
    for (const moduleName in this.moduleUniformVersions) {
      this._bumpUniformVersion(moduleName);
    }
    return this.moduleUniforms;
  }

  /** Merges concrete and deferred bindings for the shader from the registered modules. */
  getBindingValues(): Record<string, ShaderInputBinding> {
    const bindings = {} as Record<string, ShaderInputBinding>;
    for (const moduleBindings of Object.values(this.moduleBindings)) {
      Object.assign(bindings, moduleBindings);
    }
    Object.assign(bindings, this.directBindings);
    return bindings;
  }

  /**
   * Gets binding values for a single shader module without flattening them into the full shader map.
   *
   * This is used by systems such as {@link FullscreenEffectExecutor} that execute one shader module at a
   * time and need the defaults for just that module.
   */
  getModuleBindingValues(
    moduleName: keyof ShaderPropsT | string
  ): Record<string, ShaderInputBinding> {
    const moduleBindings = this.moduleBindings[moduleName as keyof ShaderPropsT];
    return moduleBindings ? {...moduleBindings} : {};
  }

  // INTERNAL

  /** Return a debug table that can be used for console.table() or log.table() */
  getDebugTable(): Record<string, Record<string, unknown>> {
    const table: Record<string, Record<string, unknown>> = {};
    for (const [moduleName, module] of Object.entries(this.moduleUniforms)) {
      for (const [key, value] of Object.entries(module)) {
        table[`${moduleName}.${key}`] = {
          type: this.modules[moduleName].uniformTypes?.[key as keyof ShaderPropsT],
          value: String(value)
        };
      }
    }
    return table;
  }

  _addModule(module: ShaderInputsModule): void {
    const moduleName = module.name as keyof ShaderPropsT;
    // Get default uniforms from module
    this.moduleUniforms[moduleName] = mergeModuleUniformValue(
      {},
      (module.defaultUniforms || {}) as ShaderModuleUniformValue,
      (module.uniformTypes || {}) as CompositeShaderType
    ) as Record<string, ShaderModuleUniformValue>;
    this.moduleBindings[moduleName] = {};
    this._bumpUniformVersion(moduleName as string);
  }

  /** Routes module values to uniforms and bindings. Keeps the current objects when nothing changed. */
  private _mergeModuleValues(
    moduleName: keyof ShaderPropsT,
    values: Record<string, ShaderInputBinding | ShaderModuleUniformValue>,
    uniformTypes: Readonly<Record<string, CompositeShaderType>> = {}
  ): void {
    const currentUniforms = this.moduleUniforms[moduleName] as Record<
      string,
      ShaderModuleUniformValue
    >;
    const currentBindings: Record<string, ShaderInputBinding> = this.moduleBindings[moduleName];
    let uniforms = currentUniforms;
    let bindings = currentBindings;
    for (const key in values) {
      if (!Object.hasOwn(values, key)) continue;
      const value = values[key];
      if (Object.hasOwn(uniformTypes, key) || isUniformValue(value)) {
        if (value === undefined) continue;
        const merged = mergeModuleUniformValue(
          currentUniforms[key],
          value as ShaderModuleUniformValue,
          uniformTypes[key]
        );
        if (!Object.is(merged, currentUniforms[key])) {
          if (uniforms === currentUniforms) uniforms = {...currentUniforms};
          uniforms[key] = merged;
        }
      } else if (currentBindings[key] !== value || !(key in currentBindings)) {
        if (bindings === currentBindings) bindings = {...currentBindings};
        bindings[key] = value as ShaderInputBinding;
      }
    }
    if (uniforms !== currentUniforms) {
      this.moduleUniforms[moduleName] = uniforms;
      this._bumpUniformVersion(moduleName as string);
    }
    this.moduleBindings[moduleName] = bindings;
  }

  private _bumpUniformVersion(moduleName: string): void {
    this.moduleUniformVersions[moduleName] = (this.moduleUniformVersions[moduleName] || 0) + 1;
  }
}

/** Arrays up to `mat4` are compared by value. Longer arrays are copied, as in core's `arrayEqual`. */
const MAX_MATCH_LENGTH = 16;

/** Compare callback results by value. Structs and sparse arrays require a schema merge. */
function matchesModuleValue(current: unknown, next: unknown): boolean {
  if (typeof next !== 'object') return Object.is(current, next);
  if (
    !Array.isArray(current) ||
    !isPackedUniformArrayValue(next) ||
    !('length' in next) ||
    current.length !== next.length ||
    current.length > MAX_MATCH_LENGTH
  )
    return false;
  for (let index = 0; index < current.length; index++) {
    if (!Object.is(current[index], (next as ArrayLike<number>)[index])) return false;
  }
  return true;
}

/** Merges a value into the current one. Returns the current value when nothing changed. */
function mergeModuleUniformValue(
  currentValue: ShaderModuleUniformValue | undefined,
  nextValue: ShaderModuleUniformValue,
  uniformType: CompositeShaderType | undefined
): ShaderModuleUniformValue {
  if (Array.isArray(uniformType)) {
    if (!isPackedUniformArrayValue(nextValue) && Array.isArray(nextValue)) {
      const elementType = uniformType[0] as CompositeShaderType;
      const currentArray: Array<ShaderModuleUniformValue | undefined> =
        Array.isArray(currentValue) && !isPackedUniformArrayValue(currentValue) ? currentValue : [];
      let mergedArray = currentArray;
      for (let index = 0; index < nextValue.length; index++) {
        const elementValue = nextValue[index];
        if (elementValue !== undefined) {
          const element = mergeModuleUniformValue(currentArray[index], elementValue, elementType);
          if (!Object.is(element, currentArray[index])) {
            if (mergedArray === currentArray) mergedArray = [...currentArray];
            mergedArray[index] = element;
          }
        }
      }
      return mergedArray as ShaderModuleUniformValue;
    }
  } else if (
    uniformType &&
    typeof uniformType !== 'string' &&
    !Array.isArray(uniformType) &&
    isPlainUniformObject(nextValue)
  ) {
    const uniformStruct = uniformType as Record<string, CompositeShaderType>;
    const currentObject: Record<string, ShaderModuleUniformValue | undefined> =
      isPlainUniformObject(currentValue) ? currentValue : {};
    let mergedObject = currentObject;
    for (const key in nextValue) {
      // Like Object.entries(), skip inherited properties
      const value = Object.hasOwn(nextValue, key) ? nextValue[key] : undefined;
      if (value !== undefined) {
        const field = mergeModuleUniformValue(currentObject[key], value, uniformStruct[key]);
        if (!Object.is(field, currentObject[key])) {
          if (mergedObject === currentObject) mergedObject = {...currentObject};
          mergedObject[key] = field;
        }
      }
    }
    return mergedObject as ShaderModuleUniformValue;
  }
  return matchesModuleValue(currentValue, nextValue)
    ? (currentValue as ShaderModuleUniformValue)
    : cloneModuleUniformValue(nextValue);
}

function cloneModuleUniformValue(value: ShaderModuleUniformValue): ShaderModuleUniformValue {
  if (ArrayBuffer.isView(value)) {
    return Array.prototype.slice.call(value) as ShaderModuleUniformValue;
  }

  if (Array.isArray(value)) {
    if (isPackedUniformArrayValue(value)) {
      return value.slice() as ShaderModuleUniformValue;
    }

    const compositeArray = value as ReadonlyArray<ShaderModuleUniformValue | undefined>;
    return compositeArray.map(element =>
      element === undefined ? undefined : cloneModuleUniformValue(element)
    ) as ShaderModuleUniformValue;
  }

  if (isPlainUniformObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        nestedValue === undefined ? undefined : cloneModuleUniformValue(nestedValue)
      ])
    ) as ShaderModuleUniformValue;
  }

  return value;
}

function isPackedUniformArrayValue(
  value: unknown
): value is ReadonlyArray<number> | ArrayBufferView {
  return (
    ArrayBuffer.isView(value) ||
    (Array.isArray(value) && (value.length === 0 || typeof value[0] === 'number'))
  );
}

function isPlainUniformObject(
  value: unknown
): value is Record<string, ShaderModuleUniformValue | undefined> {
  return (
    Boolean(value) &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !ArrayBuffer.isView(value)
  );
}

function isShaderInputsModuleWithDependencies(
  module: ShaderInputsModule | undefined
): module is ShaderInputsModule & {dependencies: NonNullable<ShaderInputsModule['dependencies']>} {
  return Boolean(module?.dependencies);
}
