# GPUDataView

[GPUConstant](https://luma.gl/next/docs/packages/graph/api/gpu-constant.md)[GPUVector](https://luma.gl/next/docs/packages/graph/api/gpu-vector.md)[GPUData](https://luma.gl/next/docs/packages/graph/api/gpu-data.md)[GPUDataView](https://luma.gl/next/docs/packages/graph/api/gpu-data-view.md)[GPUVectorFormat](https://luma.gl/next/docs/packages/graph/api/gpu-vector-format.md)

From v9.4Experimental API

`GPUDataView` describes borrowed fixed-width values over a GPU buffer-like resource. A view has one physical format, value count, byte offset, and byte stride. It does not own its buffer or carry logical list topology, validity, or adapter metadata.

[`GPUData.getChild()`](https://luma.gl/next/docs/packages/graph/api/gpu-data.md) returns a `GPUDataView` for one named field in an interleaved struct. Views can also be constructed directly or derived from an explicit `BufferLayout` attribute.

## Usage[​](#usage "Direct link to Usage")

```
import {GPUDataView, makeGPUDataViewFromAttribute} from '@luma.gl/graph/api';



const positions = new GPUDataView({

  buffer,

  format: 'float32x3',

  length: vertexCount,

  byteOffset: 4,

  byteStride: 16

});



const colors = makeGPUDataViewFromAttribute({

  buffer,

  bufferLayout,

  attributeName: 'colors',

  length: vertexCount

});
```

## Constructor[​](#constructor "Direct link to Constructor")

### `new GPUDataView(props)`[​](#new-gpudataviewprops "Direct link to new-gpudataviewprops")

| Prop         | Type                                           | Default            | Meaning                                     |
| ------------ | ---------------------------------------------- | ------------------ | ------------------------------------------- |
| `buffer`     | `Buffer \| DynamicBuffer \| GPUDataViewBuffer` | Required           | Buffer-like resource containing the values. |
| `format`     | `VertexFormat`                                 | Required           | Fixed-width physical format for one value.  |
| `length`     | `number`                                       | Required           | Number of values in the view.               |
| `byteOffset` | `number`                                       | `0`                | Byte offset of the first value.             |
| `byteStride` | `number`                                       | Format byte length | Byte distance between consecutive values.   |

Construction rejects negative or unsafe integer values, strides smaller than the physical format, and ranges that exceed the backing buffer.

## Properties[​](#properties "Direct link to Properties")

| Property            | Type                | Meaning                                                          |
| ------------------- | ------------------- | ---------------------------------------------------------------- |
| `buffer`            | `GPUDataViewBuffer` | Borrowed backing resource.                                       |
| `format`            | `VertexFormat`      | Fixed-width physical value format.                               |
| `length`            | `number`            | Number of values in the view.                                    |
| `byteOffset`        | `number`            | Byte offset of the first value.                                  |
| `byteStride`        | `number`            | Byte distance between consecutive values.                        |
| `elementByteLength` | `number`            | Byte length of one physical value.                               |
| `byteLength`        | `number`            | Byte range from the first value through the final value payload. |

## Attribute Views[​](#attribute-views "Direct link to Attribute Views")

### `makeGPUDataViewFromAttribute(props): GPUDataView`[​](#makegpudataviewfromattributeprops-gpudataview "Direct link to makegpudataviewfromattributeprops-gpudataview")

| Prop            | Type                                           | Default  | Meaning                                                |
| --------------- | ---------------------------------------------- | -------- | ------------------------------------------------------ |
| `buffer`        | `Buffer \| DynamicBuffer \| GPUDataViewBuffer` | Required | Buffer-like resource described by `bufferLayout`.      |
| `bufferLayout`  | `BufferLayout`                                 | Required | Interleaved layout containing the requested attribute. |
| `attributeName` | `string`                                       | Required | Attribute to expose as a view.                         |
| `length`        | `number`                                       | Required | Number of attribute values.                            |
| `byteOffset`    | `number`                                       | `0`      | Base byte offset added before the attribute offset.    |

The helper combines the base and attribute offsets and uses the layout's shared `byteStride`. It throws when the attribute, its format, or the layout stride is missing.

## Ownership[​](#ownership "Direct link to Ownership")

A `GPUDataView` never destroys its buffer. The object that owns the backing `GPUData`, `Buffer`, or `DynamicBuffer` remains responsible for its lifetime.

## Reading packed columns in a WebGPU kernel[​](#reading-packed-columns-in-a-webgpu-kernel "Direct link to Reading packed columns in a WebGPU kernel")

For an already packed buffer, a kernel can bind the whole allocation once and interpret different regions as different types. This is useful when column offsets are aligned for scalar loads but unsuitable for separate storage bindings. Check `device.wgslLanguageFeatures.has('buffer_view')` before choosing this WGSL variant. No optional device feature request is needed.

For example, store a row count followed by unsigned indices and then float values. Both columns have the same row count. The producer must validate the lengths and indices. The [WGSL view offset and size](https://gpuweb.github.io/gpuweb/wgsl/#bufferArrayView-builtin) are both measured in **bytes**.

```
requires buffer_view;

@group(0) @binding(0) var<storage, read> packed: buffer;



fn gather(row: u32) -> f32 {

  let count = *bufferView<u32>(&packed, 0u);

  if (row >= count) { return 0.0; }

  let columnBytes = count * 4u;

  let indices = bufferArrayView<array<u32>>(&packed, 4u, columnBytes);

  let values = bufferArrayView<array<f32>>(&packed, 4u + columnBytes, columnBytes);

  return (*values)[(*indices)[row]];

}
```

For a portable alternative, bind the same bytes as `array<u32>` and read `bitcast<f32>(packed[1u + count + packed[1u + row]])`. Both paths use one graph input and preserve the original allocation. Keep separate source buffers and streaming chunks separate unless packing is explicitly requested. The executable comparison lives in `modules/graph/test/api/graph/gpu-buffer-view.spec.ts`.
