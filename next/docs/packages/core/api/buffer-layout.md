# BufferLayout

[ShaderLayout](https://luma.gl/next/docs/packages/core/api/shader-layout.md)[Bindings](https://luma.gl/next/docs/packages/core/api/bindings.md)[Block layout](https://luma.gl/next/docs/packages/core/api/shader-block-layout.md)[BufferLayout](https://luma.gl/next/docs/packages/core/api/buffer-layout.md)[UniformStore](https://luma.gl/next/docs/packages/core/api/uniform-store.md)

The bufferLayout type provides information about how the application is planning to map the attributes in its pipelines to the memory in GPU buffers.

`BufferLayout` affects buffers bound with `RenderPipeline.setAttributes({[bufferName]: Buffer})` or `Model.setAttributes({[bufferName]: Buffer})`. The names of buffer bind points are determined by the `bufferLayout` mapping supplied to `createRenderPipeline()` or `new Model()`. This buffer name then becomes valid in `RenderPipeline.setAttributes()` and `Model.setAttributes()`.

## Usage[​](#usage "Direct link to Usage")

The simplest use case is to provide a non-default vertex type:

```
  bufferLayout: [

    {name: 'instancePositions', format: 'float32x3'}

    ...

    // RGBA colors can be efficiently encoded in 4 8bit bytes, instead of 4 32bit floats

    {name: 'instanceColors', format: 'uint8normx4'},

  ],
```

This is short hand for specifying an attribute with the same name as the buffer

```
  bufferLayout: [

    {name: 'instancePositions', attributes: [{attribute: 'instancePositions', format: 'float32x3'}]},

    {name: 'instanceColors', attributes: [{attribute: 'instanceColors', format: 'uint8normx4'}]},

  ]
```

A more advanced use case is interleaving: two attributes access the same buffer sin an interleaved way. Note that this introduces a buffer name that is different from attribute names. This buffer name can be specified in `setAttributes({[bufferName]: Buffer})` method on the `RenderPipeline` and `Model` classes.

```
  bufferLayout: [

    {

      name: 'particles', stepMode: 'instance', byteStride: 24, attributes: [

        // Note that strides are automatically calculated assuming a packed buffer.

        {attribute: 'instancePositions', format: 'float32x3', byteOffset: 0},

        {attribute: 'instanceVelocities', format: 'float32x3', byteOffset: 12}

      ]

    }

  ],
```

In the above case a new buffer name `particles` is defined and `setAttributes({particles: Buffer})` calls will recognize that name and bind the provided buffer to all the interleaved attributes.

## `BufferLayout` Fields[​](#bufferlayout-fields "Direct link to bufferlayout-fields")

Each `BufferLayout` describes how the memory content of one buffer is mapped to one or more shader attributes, via the following fields:

* `name: string` defines the name of this buffer for use in `setAttributes()` methods. THe application is free to select this name.
* `stepMode: 'vertex' | 'instance'` Whether attributes in this buffer will be treated as instanced.
* `byteStride?: number` the stride between elements in the buffer (default assumes a packed buffer)
* `attributes?: BufferAttributeLayout[]` - A list of attributes that will be bound to this buffer.
* `format?: VertexFormat` - Shorthand that allows specification of a single attribute with the same name as the buffer.

Remarks: Attributes whose name includes the string `instance` will default to `stepMode: 'instance'` and all other attributes will default to `stepMode: 'vertex'`.

caution

One of `attributes` and `format` must be supplied, but not both. The `format` field is equivalent to specifying `{name: _bufferName_, attributes: [{attribute: _layout_.name, format: _layout_.format, byteOffset: 0}]`

## `BufferAttributeLayout` Fields[​](#bufferattributelayout-fields "Direct link to bufferattributelayout-fields")

The attributes field must contain an array of `BufferAttributeLayout` objects.

* `attribute: string` the name of the attribute.
* `format: VertexFormat` the format of (the subset of) the buffer's memory being mapped to this attribute.
* `byteOffset?: number` the offset into the buffer (defaults to `0`). This should be a sum of any global offset into the buffer plus any small offset into the `byteStride` for interleaved attributes.

info

Unfortunately, interleaving attributes into the same buffer does not help avoid the limit on the number of attributes that can be used in a shader (16 on many systems).

## Preparing CPU vertex uploads for WebGPU[​](#preparing-cpu-vertex-uploads-for-webgpu "Direct link to Preparing CPU vertex uploads for WebGPU")

Use these helpers from `@luma.gl/core/webgpu/vertex-upload` when an application's logical CPU attribute layout may not be directly usable by WebGPU. They operate on one attribute at a time. The caller still owns buffer allocation, binding names, step mode, and shader input declarations.

### `getWebGPUVertexUploadLayout(source)`[​](#getwebgpuvertexuploadlayoutsource "Direct link to getwebgpuvertexuploadlayoutsource")

Plans a layout from `format`, `byteStride`, and `byteOffset`, without reading any data. Offsets are relative to the CPU source view. The plan widens 8- and 16-bit XYZ formats to XYZW, uses portable x2 formats for small scalars, and realigns strided or offset rows. Both helpers preserve packed 10-10-10-2 words without probing a device. Use `snorm10-10-10-2` on implementations that support it (Chrome 155–156 and later). For older browsers, supply a portable format such as `snorm16x4`. When `requiresRepack` is true, use the planned layout with newly packed bytes. An existing GPU buffer with that source layout needs repacking by its owner before it can be bound with the planned layout.

### `prepareWebGPUVertexUpload(data, source, vertexCount?)`[​](#preparewebgpuvertexuploaddata-source-vertexcount "Direct link to preparewebgpuvertexuploaddata-source-vertexcount")

Returns the upload bytes, matching layout, and vertex count. It retains the source's normalized or integer interpretation. The fourth component of a widened XYZ row represents one in that encoding, and other padding is zero. Already aligned data can be returned as a view of the original storage. Pass a subview for a row-aligned partial update and use the physical stride when computing its destination offset. Optional `vertexCount` limits the number of complete rows read.

```
import {prepareWebGPUVertexUpload} from '@luma.gl/core/webgpu/vertex-upload';



const {data, layout} = prepareWebGPUVertexUpload(colors, {

  format: 'unorm8x3-webgl',

  byteStride: 3,

  byteOffset: 0

});

// data now contains RGBA rows. Bind them as layout.format at layout.byteStride.
```
