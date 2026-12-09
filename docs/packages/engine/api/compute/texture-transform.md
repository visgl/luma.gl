import {EngineDocsTabs} from '@site/src/components/docs/engine-docs-tabs';

# TextureTransform

<EngineDocsTabs group="compute" active="texture-transform" />

`TextureTransform` is the engine helper for texture-to-texture transform passes.
It builds an internal [`GPUVectorModel`](/docs/packages/engine/api/model), manages a framebuffer for the target texture, and renders into that texture.

`TextureTransform` is currently exported but marked deprecated in source.

## Usage

```typescript
import {TextureTransform} from '@luma.gl/engine/api';

const transform = new TextureTransform(device, {
  vs: VERTEX_SHADER,
  targetTexture,
  targetTextureChannels: 4,
  targetTextureVarying: 'outColor',
  bindings: {
    sourceTexture
  }
});

transform.run();
```

## GPU vector inputs

Supply `inputVectors` at construction or in `run({inputVectors})` to bind borrowed,
contiguous GPU vectors by buffer-layout name. Input row count sets vertex count and
chunk byte offsets are preserved. Buffer layouts are explicit. Each input vector must have at most one chunk.
For multi-chunk inputs, callers must bind and run each chunk separately. The output is `targetTexture`.

## Types

### `TextureTransformProps`

```ts
export type TextureTransformProps = Omit<GPUVectorModelProps, 'fs'> & ResourceProps & {
  fs?: GPUVectorModelProps['fs'];
  inputVectors?: GPUVectorModelInputs;
  targetTexture: Texture;
  targetTextureChannels: 1 | 2 | 3 | 4;
  targetTextureVarying: string;
};
```

## Properties

### `device`, `model`

Device used for the transform and the internal model owned by the transform.

## Methods

### `constructor(device: Device, props: TextureTransformProps)`

Creates a model and framebuffer for the supplied target texture.

### `destroy(): void`

Destroys the owned model and framebuffer. The caller manages the input and output textures.

### `run(options?: RenderPassProps & {inputVectors?: GPUVectorModelInputs}): void`

Renders one pass into the current target texture framebuffer.

### `getTargetTexture(): Texture`

Returns the current output texture.

### `getFramebuffer(): Framebuffer`

Returns the framebuffer currently used as the render target.

## Remarks

- The default fragment shader is automatically synthesized from `targetTextureVarying` and `targetTextureChannels` when `fs` is omitted.
- For new work, prefer more explicit render-pass or compute abstractions when possible.
