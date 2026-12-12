// luma.gl
// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: Copyright (c) vis.gl contributors

import {assert} from '@luma.gl/core/api';
import type {GPUGraphStep, GPUGraphEntry} from './gpu-operation';
import type {GPUGraphOperationContract} from './gpu-operation-contract';
import {rebindable, type GPUGraphOperationLoweringContext} from './compiler/gpu-graph-lowering';
import type {GPUGraphScalarDescriptor, GPUGraphVectorDescriptor} from './gpu-graph-value';

type Port =
  | Pick<GPUGraphScalarDescriptor, 'type' | 'format'>
  | Pick<GPUGraphVectorDescriptor, 'type' | 'format'>;
type InputPort = Port & {readonly access?: 'read-write'};
type OutputPort =
  | Port
  | (Pick<GPUGraphVectorDescriptor, 'type' | 'format'> & {
      /** Input port name whose vector capacity constrains this output. */
      readonly capacityLike: string;
    });

/** A reusable graph operation with fixed ports or an operation-specific configuration. */
export interface GPUGraphOperation<Configuration extends unknown[] = never[]> {
  /** @internal Declarative port definitions must opt in to rebinding. */
  readonly [rebindable]?: boolean;
  /** Stable semantic discriminator used to identify this operation and select its lowering. */
  readonly type: string;
  /** Named scalar and vector input ports. Input ports are read-only unless marked `read-write`. */
  readonly inputs?: Readonly<Record<string, InputPort>>;
  /** Named result ports and their formats. */
  readonly outputs?: Readonly<Record<string, OutputPort>>;
  /** Emit WebGPU commands for named ports. */
  lowerWebGPU?<Parameters>(
    context: GPUGraphOperationLoweringContext<Parameters>,
    bindings: Readonly<Record<string, string>>,
    id: string
  ): void;
  /** Emit WebGL 2 commands when the operation supports the device. */
  lowerWebGL?<Parameters>(
    context: GPUGraphOperationLoweringContext<Parameters>,
    bindings: Readonly<Record<string, string>>,
    id: string
  ): void;
  /** Capture one semantic step when graph.add receives this definition and its configuration. */
  configure?(...configuration: Configuration): GPUGraphEntry;
  /** Describe resource access when the ports depend on the supplied configuration. */
  getContract?(...configuration: Configuration): GPUGraphOperationContract;
}

/** Fixed ports require named inputs, outputs and a WebGPU implementation. @internal */
export interface GPUGraphPortOperation extends GPUGraphOperation {
  readonly inputs: Readonly<Record<string, InputPort>>;
  readonly outputs: Readonly<Record<string, OutputPort>>;
  lowerWebGPU<Parameters>(
    context: GPUGraphOperationLoweringContext<Parameters>,
    bindings: Readonly<Record<string, string>>,
    id: string
  ): void;
}

/** A definition that captures its configuration when added to the graph. @internal */
export type GPUGraphConfiguredOperation = {
  readonly type: string;
  configure(...configuration: never[]): GPUGraphEntry;
};
/** @internal Link a definition to the configuration its hook accepts. */
export type GPUGraphOperationArguments<Definition extends GPUGraphConfiguredOperation> = Parameters<
  Definition['configure']
>;
/** @internal Valid authoring forms for graph.add. */
export type GPUGraphOperationDefinition = GPUGraphPortOperation | GPUGraphConfiguredOperation;

/** Names required by a single use of a declarative operation. */
export type GPUGraphOperationBindings<Definition extends GPUGraphPortOperation> = {
  readonly [Name in keyof Definition['inputs'] | keyof Definition['outputs']]: string;
};

/** @internal Resolve named values for one occurrence of a fixed-port operation. */
export function createPortOperation<Definition extends GPUGraphPortOperation>(
  definition: Definition,
  bindings: GPUGraphOperationBindings<NoInfer<Definition>>,
  id: string = definition.type
): GPUGraphStep {
  return new BoundGraphOperation(definition, bindings, id);
}

/** @internal One bound occurrence, including its planner contract. */
export class BoundGraphOperation implements GPUGraphStep {
  readonly type: string;
  readonly contract: GPUGraphOperationContract;
  readonly bindings: Readonly<Record<string, string>>;
  /** @internal */
  get [rebindable]() {
    return this.definition[rebindable] === true;
  }

  constructor(
    readonly definition: GPUGraphPortOperation,
    bindings: Readonly<Record<string, string>>,
    readonly id: string
  ) {
    this.type = definition.type;
    this.bindings = Object.freeze({...bindings});
    const inputs = Object.entries(definition.inputs);
    const outputs = Object.entries(definition.outputs);
    for (const [port] of [...inputs, ...outputs])
      assert(typeof this.bindings[port] === 'string' && Object.hasOwn(this.bindings, port));
    // Each output names one produced graph value.
    assert(new Set(outputs.map(([port]) => this.bindings[port])).size === outputs.length);
    this.contract = {
      outputs: ({getValue}) => {
        for (const [port, descriptor] of inputs) {
          const value = getValue(this.bindings[port]);
          assert(value.type === descriptor.type && value.format === descriptor.format);
        }
        return Object.fromEntries(
          outputs.map(([port, descriptor]) => [
            this.bindings[port],
            'capacityLike' in descriptor
              ? ({type: descriptor.type, format: descriptor.format} as const)
              : descriptor
          ])
        );
      },
      values: [
        ...inputs.map(
          ([port, descriptor]) =>
            ({value: this.bindings[port], access: descriptor.access ?? 'read'}) as const
        ),
        ...outputs.map(([port, descriptor]) => {
          if ('capacityLike' in descriptor) {
            assert(
              Object.hasOwn(definition.inputs, descriptor.capacityLike) &&
                definition.inputs[descriptor.capacityLike].type === 'vector'
            );
            return {
              value: this.bindings[port],
              access: 'write' as const,
              shape: {like: this.bindings[descriptor.capacityLike]}
            };
          }
          return {value: this.bindings[port], access: 'write' as const};
        })
      ]
    };
  }
}
