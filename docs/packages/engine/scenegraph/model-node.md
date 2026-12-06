import {EngineDocsTabs} from '@site/src/components/docs/engine-docs-tabs';

# ModelNode

<EngineDocsTabs group="scenegraph" active="model-node" />

`ModelNode` extends [`ScenegraphNode`](/docs/packages/engine/scenegraph/scenegraph-node) with a [`Model`](/docs/packages/engine/api/model) and optional local bounds. It adopts the model when the model has an undefined owner.

## Types

### `ModelNodeProps`

```ts
export type ModelNodeProps = ScenegraphNodeProps & {
  model: Model;
  gpuAnimation?: ScenegraphGPUAnimationResources;
  bounds?: [[number, number, number], [number, number, number]];
  instanceMatrices?: readonly NumericArray[];
};
```

## Properties

### `model`

The model drawn by this node.

### `bounds`

Optional local bounds for one model instance. When `instanceMatrices` is provided, the constructor
transforms all eight corners by every instance matrix and stores their aggregate bounding box.

### `instanceMatrices`

Optional transforms corresponding to the model's instanced draw. Providing these matrices lets a
single `ModelNode` participate in scenegraph bounds and depth sorting without splitting its draw
into individual nodes. An empty instance list has no bounds.

### Ownership

The node adopts unowned animation resources supplied through `gpuAnimation`. Use
`node.takeOwnershipOf(resource)` for additional resources that belong to the node.
Models and animation resources with an existing owner or a null owner are borrowed.

## Methods

### `constructor(props: ModelNodeProps)`

Creates a node around an existing `Model`.

### `destroy(): void`

Destroys the resources owned by the node.

### `getBounds(): [number[], number[]] | null`

Returns the configured local bounds, or aggregate local bounds across all configured instances.

### `draw(renderPass: RenderPass): boolean`

Delegates drawing to the contained model.
