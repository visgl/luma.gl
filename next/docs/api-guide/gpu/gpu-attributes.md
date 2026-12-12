# Attributes

[Bindings](https://luma.gl/next/docs/api-guide/gpu/gpu-bindings.md)[Attributes](https://luma.gl/next/docs/api-guide/gpu/gpu-attributes.md)[Uniforms](https://luma.gl/next/docs/api-guide/gpu/gpu-uniforms.md)[Textures](https://luma.gl/next/docs/api-guide/gpu/gpu-textures.md)[Tabular data](https://luma.gl/next/docs/api-guide/gpu/tabular-data-in-wgsl.md)

Select a numbered vertex to see which two floats supply its position. The stride sets the distance between successive reads. The offset selects a pair within each record. Try doubling the stride to skip every other row.

012

**Byte****+<!-- -->0****+<!-- -->4****+<!-- -->8****+<!-- -->12****0**-0.75-0.5-0.50.75**16**00.750-0.75**32**0.75-0.50.750.5**48**-0.500.50**64**0.250.75-0.75-0.5

Stride

<!-- -->

16 bytes (16)Offset

<!-- -->

0 bytes (0)

Vertex

<!-- -->

1

<!-- -->

reads bytes

<!-- -->

16

<!-- -->

–

<!-- -->

23

<!-- -->

. Its first byte is

<!-- -->

`1 × 16 + 0 = 16`.

info

Note that while **attributes** is a structured and performant mechanism to provide columnar data to shaders that works on both WebGPU and WebGL, they are rather rigid and have a number of limitations. In WebGPU a more significantly more flexible approach is to use [storage buffers](https://luma.gl/next/docs/api-guide/gpu/gpu-memory-layouts.md#bind-shader-inputs).

For a WGSL-focused comparison of attribute columns, interleaved rows, storage arrays, and storage structs, see [Tabular Data in WGSL](https://luma.gl/next/docs/api-guide/gpu/tabular-data-in-wgsl.md).

The traditional 3D GPU execution model is that shaders work on vertexes, each vertex having a number of unique values such as position, normal, texture coordinates etc.

In this model, the purpose of GPU vertex **attributes** is to let the application provide arrays of vertex data describing the 3D models that are to be rendered. Each attribute would be an array containing values for each vertex such as positions, normals, texture coordinates).

More generally, in this model a GPU can be thought of as operating on "binary columnar tables", where:

* Attributes are "columnar binary arrays" with the same number of elements that each contain one value for each row.
* Each column is an array of either floating point values, or signed or unsigned integers.
* A row can use up either a single value, or represent a vector of 2, 3 or 4 elements.
* All rows in a column must be of the same format (single value or vector)

## Structure[​](#structure "Direct link to Structure")

In luma.gl attribute structure is described by two complementary concepts:

A `ShaderLayout` describes the static structure of attributes declared in the shader source code. This includes:

* the "location" (the index of the attribute in the GPU's attribute bank)
* the type of the attribute declared in the shader (f32, i32, u32), and number of components.
* a step mode ('vertex' or 'instance').
* whether calculations will be performed in integer or floating point arithmetic.

A `BufferLayout` describes the dynamic structure of one buffer (the actual GPU memory) that is expected be bound to the pipeline before `draw()` or `run()` is called. Specifically it

## VertexFormats[​](#vertexformats "Direct link to VertexFormats")

The format of a vertex attribute indicates how data from a vertex buffer will be interpreted and exposed to the shader. Each format has a name that encodes the order of components, bits per component, and vertex data type for the component. The `VertexFormat` type is a string union of all the defined vertex formats.

See the [VertexFormat reference](https://luma.gl/next/docs/packages/core/shadertypes/vertex-formats.md) for information about which formats are available..

Note that [WebGPU](https://www.w3.org/TR/webgpu/#vertex-state) is more restrictive than WebGL in terms of supported data formats for vertex attributes.

## Buffer Memory Layout[​](#buffer-memory-layout "Direct link to Buffer Memory Layout")

A `BufferLayout` enumerates the attributes that will be read from the memory in each bound buffer.

* the data format of the memory in the buffer, i.e: the primitive data type (float, int, short, byte etc)
* and the number of components per "row" or "vertex"
* the data format also describes if the memory represents normalized integers.

Note that data formats are allowed to differ between attributes even when they are stored in the same GPU buffer.

## Interleaved Data[​](#interleaved-data "Direct link to Interleaved Data")

While buffers supplied by applications to define attribute values often contain only a contiguous block of memory for a single attribute, a buffer can also be set up to contain the memory for multiple attributes, either in sequence, or interleaved.

When one logical row exposes several named fields from the same buffer, describe their formats and byte offsets in `BufferLayout.attributes` with the shared row stride in `BufferLayout.byteStride`.

## Binding Buffers[​](#binding-buffers "Direct link to Binding Buffers")

Attributes define binding points for memory arrays in the form of `Buffer`s.

The structure (memory layout and format) of these memory contained in these buffers. must match the constraints imposed by the shader source code, and the structure of the data in the buffers must also be communicated to the GPU.

## Index Buffers[​](#index-buffers "Direct link to Index Buffers")

An index buffer can be provided to provide a list of indices into the vertex array attributes. This allows vertexes to be reordered, filtered out, or duplicated without copying / modifying any memory other than the index array.

For indexed `line-strip` and `triangle-strip` draws, a **primitive restart index** ends the current strip. The next index starts a new strip in the same draw call. The restart index is `0xffff` for 16-bit indices and `0xffffffff` for 32-bit indices.

For example, this `line-strip` draws two paths, `0 → 1 → 2` and `3 → 4`, with no line between vertices 2 and 3.

```
const indices = new Uint16Array([0, 1, 2, 0xffff, 3, 4]);
```

WebGPU requires an indexed strip pipeline’s `stripIndexFormat` to match the bound index buffer’s format, even when the data contains no restart index. See the [WebGPU definition of `stripIndexFormat`](https://www.w3.org/TR/webgpu/#dom-gpuprimitivestate-stripindexformat).
