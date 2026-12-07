# @luma.gl/engine/scenegraph

A scenegraph arranges objects in a hierarchy. A group applies its transform to its descendants. A model node places an Engine model in that hierarchy. Traverse the group to visit its leaves with their accumulated world transforms.

```
import {GroupNode, ModelNode} from '@luma.gl/engine/scenegraph';



const root = new GroupNode({children: [new ModelNode({model})]});
```

The subpath also provides node controllers for skins, material variants, billboards, lights, and audio. A scene can be built directly or populated by a loader. See the [scenegraph guide](https://luma.gl/next/docs/api-guide/engine/scenegraph.md) for traversal and the [glTF reference](https://luma.gl/next/docs/packages/engine/gltf.md) for loading scenes.

## Experimental instanced rendering[​](#experimental-instanced-rendering "Direct link to Experimental instanced rendering")

`new Scenegraph()` creates a runtime scene. `graph.instantiate(asset)` returns a movable `GroupNode`. `graph.draw(pass, view)` renders visible placements and returns the number of primitive draws. The view supplies a view-projection matrix and world-space camera position. `graph.destroy()` releases the graph's batches.

Prepare a single-scene glTF with `createScenegraphAssetFromGLTF(device, gltf, {capacity})` from `@luma.gl/engine/gltf`. See [placing copies of an asset](https://luma.gl/next/docs/api-guide/engine/scenegraph.md#placing-copies-of-an-asset) for a complete example and the ownership rules.

## orderDrawsByBlend[​](#orderdrawsbyblend "Direct link to orderDrawsByBlend")

`orderDrawsByBlend(draws, isBlended)` reorders a list of caller-defined draw records before submission. A record can describe one model and its transform, or one instanced batch. Supply a classifier that reads each record's material blend state. The returned array places opaque and masked records before blended records and preserves input order within each group.

```
import {orderDrawsByBlend} from '@luma.gl/engine/scenegraph';



const draws = [

  {model: firstModel, modelMatrix: firstMatrix},

  {model: secondModel, modelMatrix: secondMatrix}

];

const orderedDraws = orderDrawsByBlend(draws, draw => draw.model.parameters.blend);
```

Submit the ordered records with your renderer, using the stored model matrices. Any depth sorting within the blended group belongs to the renderer.
