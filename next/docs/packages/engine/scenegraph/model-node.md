# ModelNode

[Workflow](https://luma.gl/next/docs/api-guide/engine/scenegraph.md)[Controllers](https://luma.gl/next/docs/api-guide/engine/scene-controllers.md)[Physics](https://luma.gl/next/docs/api-guide/engine/scenegraph-physics.md)[ScenegraphNode](https://luma.gl/next/docs/packages/engine/scenegraph/scenegraph-node.md)[GroupNode](https://luma.gl/next/docs/packages/engine/scenegraph/group-node.md)[ModelNode](https://luma.gl/next/docs/packages/engine/scenegraph/model-node.md)

`ModelNode` extends [`ScenegraphNode`](https://luma.gl/next/docs/packages/engine/scenegraph/scenegraph-node.md) with a [`Model`](https://luma.gl/next/docs/packages/engine/api/model.md) and optional local bounds. It adopts the model when the model has an undefined owner.

## Types[​](#types "Direct link to Types")

### `ModelNodeProps`[​](#modelnodeprops "Direct link to modelnodeprops")

```
export type ModelNodeProps = ScenegraphNodeProps & {

  model: Model;

  gpuAnimation?: ScenegraphGPUAnimationResources;

  bounds?: [[number, number, number], [number, number, number]];

  instanceMatrices?: readonly NumericArray[];

};
```

## Properties[​](#properties "Direct link to Properties")

### `model`[​](#model "Direct link to model")

The model drawn by this node.

### `bounds`[​](#bounds "Direct link to bounds")

Optional local bounds for one model instance. When `instanceMatrices` is provided, the constructor transforms all eight corners by every instance matrix and stores their aggregate bounding box.

### `instanceMatrices`[​](#instancematrices "Direct link to instancematrices")

Optional transforms corresponding to the model's instanced draw. Providing these matrices lets a single `ModelNode` participate in scenegraph bounds and depth sorting without splitting its draw into individual nodes. An empty instance list has no bounds.

### Ownership[​](#ownership "Direct link to Ownership")

The node adopts unowned animation resources supplied through `gpuAnimation`. Use `node.takeOwnershipOf(resource)` for additional resources that belong to the node. Models and animation resources with an existing owner or a null owner are borrowed.

## Methods[​](#methods "Direct link to Methods")

### `constructor(props: ModelNodeProps)`[​](#constructorprops-modelnodeprops "Direct link to constructorprops-modelnodeprops")

Creates a node around an existing `Model`.

### `destroy(): void`[​](#destroy-void "Direct link to destroy-void")

Destroys the resources owned by the node.

### `getBounds(): [number[], number[]] | null`[​](#getbounds-number-number--null "Direct link to getbounds-number-number--null")

Returns the configured local bounds, or aggregate local bounds across all configured instances.

### `draw(renderPass: RenderPass): boolean`[​](#drawrenderpass-renderpass-boolean "Direct link to drawrenderpass-renderpass-boolean")

Delegates drawing to the contained model.
