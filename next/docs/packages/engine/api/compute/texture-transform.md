# TextureTransform

[Workflow](https://luma.gl/next/docs/api-guide/engine/transforms.md)[Computation](https://luma.gl/next/docs/packages/engine/api/compute/computation.md)[BufferTransform](https://luma.gl/next/docs/packages/engine/api/compute/buffer-transform.md)[TextureTransform](https://luma.gl/next/docs/packages/engine/api/compute/texture-transform.md)[Swap](https://luma.gl/next/docs/packages/engine/api/compute/swap.md)

`TextureTransform` is the engine helper for texture-to-texture transform passes. It builds an internal [`GPUVectorModel`](https://luma.gl/next/docs/packages/engine/api/model.md), manages a framebuffer for the target texture, and renders into that texture.

`TextureTransform` is currently exported but marked deprecated in source.

## Usage[​](#usage "Direct link to Usage")

```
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

## GPU vector inputs[​](#gpu-vector-inputs "Direct link to GPU vector inputs")

Supply `inputVectors` at construction or in `run({inputVectors})` to bind borrowed, contiguous GPU vectors by buffer-layout name. Input row count sets vertex count and chunk byte offsets are preserved. Buffer layouts are explicit. Each input vector must have at most one chunk. For multi-chunk inputs, callers must bind and run each chunk separately. The output is `targetTexture`.

## Types[​](#types "Direct link to Types")

### `TextureTransformProps`[​](#texturetransformprops "Direct link to texturetransformprops")

```
export type TextureTransformProps = Omit<GPUVectorModelProps, 'fs'> & ResourceProps & {

  fs?: GPUVectorModelProps['fs'];

  inputVectors?: GPUVectorModelInputs;

  targetTexture: Texture;

  targetTextureChannels: 1 | 2 | 3 | 4;

  targetTextureVarying: string;

};
```

## Properties[​](#properties "Direct link to Properties")

### `device`, `model`[​](#device-model "Direct link to device-model")

Device used for the transform and the internal model owned by the transform.

## Methods[​](#methods "Direct link to Methods")

### `constructor(device: Device, props: TextureTransformProps)`[​](#constructordevice-device-props-texturetransformprops "Direct link to constructordevice-device-props-texturetransformprops")

Creates a model and framebuffer for the supplied target texture.

### `destroy(): void`[​](#destroy-void "Direct link to destroy-void")

Destroys the owned model and framebuffer. The caller manages the input and output textures.

### `run(options?: RenderPassProps & {inputVectors?: GPUVectorModelInputs}): void`[​](#runoptions-renderpassprops--inputvectors-gpuvectormodelinputs-void "Direct link to runoptions-renderpassprops--inputvectors-gpuvectormodelinputs-void")

Renders one pass into the current target texture framebuffer.

### `getTargetTexture(): Texture`[​](#gettargettexture-texture "Direct link to gettargettexture-texture")

Returns the current output texture.

### `getFramebuffer(): Framebuffer`[​](#getframebuffer-framebuffer "Direct link to getframebuffer-framebuffer")

Returns the framebuffer currently used as the render target.

## Remarks[​](#remarks "Direct link to Remarks")

* The default fragment shader is automatically synthesized from `targetTextureVarying` and `targetTextureChannels` when `fs` is omitted.
* For new work, prefer more explicit render-pass or compute abstractions when possible.
