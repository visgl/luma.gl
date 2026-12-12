# @luma.gl/graph/gpgpu

Use `@luma.gl/graph/gpgpu` for simple GPU calculations. Pass data to functions such as `add`, `multiply` and `gather`, then evaluate the result on your device. You can start with a typed array and a single import. You don't need to build a GPU graph, declare input ports, compile a program or write a shader.

## Run a calculation[​](#run-a-calculation "Direct link to Run a calculation")

Suppose a sensor reads two degrees too low. With an existing luma.gl `device` (WebGL 2 or WebGPU), add the correction to every reading.

```
import {GPUDataEvaluator, add} from '@luma.gl/graph/gpgpu';



const readings = GPUDataEvaluator.fromArray(new Float32Array([18, 20, 23]), {size: 1});

const corrected = add(readings, 2);



try {

  await corrected.evaluate(device);

  console.log(Array.from(await corrected.readValue())); // [20, 22, 25]

} finally {

  corrected.destroy();

  readings.destroy();

}
```

`size: 1` gives each row one number. For XYZ positions, use `size: 3`. The call to `add` describes a calculation. `evaluate(device)` runs it and returns a `GPUVector` you can pass directly to a renderer. Call `readValue()` only when JavaScript needs the numbers. Keep the evaluator alive while its output is in use.

## Combine operations[​](#combine-operations "Direct link to Combine operations")

Chain functions to express a calculation. For example, to convert Celsius to Fahrenheit, evaluate only the final expression.

```
import {GPUDataEvaluator, add, multiply, cleanEvaluate} from '@luma.gl/graph/gpgpu';



const celsius = GPUDataEvaluator.fromArray(new Float32Array([0, 10, 20]), {size: 1});

const fahrenheit = add(multiply(celsius, 1.8), 32);

try {

  await cleanEvaluate(device, fahrenheit);

  console.log(Array.from(await fahrenheit.readValue())); // [32, 50, 68]

} finally {

  fahrenheit.destroy();

  celsius.destroy();

}
```

`cleanEvaluate` releases intermediate results after their last use. If you need several outputs, request them together so shared inputs can be reused.

## Choose an input[​](#choose-an-input "Direct link to Choose an input")

| Starting data                    | Use                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------- |
| Typed array                      | `GPUDataEvaluator.fromArray(values, {size})`                                  |
| One GPU buffer chunk             | `GPUDataEvaluator.fromGPUData(data)`                                          |
| A field in an interleaved buffer | `GPUDataEvaluator.fromGPUDataView(view)`                                      |
| A column with multiple chunks    | `GPUVectorEvaluator.fromGPUVector(vector).mapGPUData(chunk => add(chunk, 2))` |

The vector evaluator preserves chunk boundaries. You can process a streaming column without copying it into one large buffer.

## Operations[​](#operations "Direct link to Operations")

| Task                       | Functions                                                                   |
| -------------------------- | --------------------------------------------------------------------------- |
| Arithmetic                 | `add`, `subtract`, `multiply`, `divide`, `pow`, `sqrt`, `abs`, `exp`, `log` |
| Trigonometry               | `sin`, `cos`, `tan`                                                         |
| Vector math and comparison | `dot`, `length`, `equalAll`                                                 |
| Arrange and select data    | `interleave`, `swizzle`, `gather`, `select`                                 |
| Generate rows and indices  | `sequence`, `segmentedMap`                                                  |
| Bounds and precision       | `extent`, `fround`                                                          |

Operation signatures, behavior and examples

* Each operation returns a new `GPUDataEvaluator`.
* Inputs can be `GPUDataEvaluator` instances, fixed-width `GPUData` chunks, or borrowed `GPUDataView` values, including strided attributes in interleaved buffers.
* Arithmetic operations can also use scalar literals or literal row values.
* Multi-input operations deduce output `type`, `length`, and constant-ness from their inputs.
* Output evaluation is backend-driven through `backendRegistry`.
* Operations can be chained to build larger compute graphs.
* Operation result evaluators own their materialized immutable output buffer.
* Strided inputs do not make outputs strided; operation results are packed unless an operation explicitly documents another layout.
* Use `GPUVectorEvaluator.fromGPUVector(vector).mapGPUData(...)` to apply the same leaf operation independently across preserved `GPUVector.data[]` chunks.
* The CPU backend is available by default. If no backend has been registered for a WebGL or WebGPU device, the matching backend is loaded automatically on first evaluation.
* Backend operation handlers can also be imported from `@luma.gl/graph/gpgpu/webgl`, `@luma.gl/graph/gpgpu/webgpu`, or `@luma.gl/graph/gpgpu/cpu` for eager loading or custom subset registration.

### Arithmetic[​](#arithmetic "Direct link to Arithmetic")

The arithmetic API is exported from `@luma.gl/graph/gpgpu` as:

* `add`
* `subtract`
* `multiply`
* `divide`
* `pow`
* `sqrt`
* `abs`
* `sin`
* `cos`
* `tan`
* `exp`
* `log`

#### Signatures[​](#signatures "Direct link to Signatures")

```
type ArithmeticArgument = GPUDataEvaluatorInput | number | number[];



add(...args: ArithmeticArgument[]): GPUDataEvaluator

subtract(...args: ArithmeticArgument[]): GPUDataEvaluator

multiply(...args: ArithmeticArgument[]): GPUDataEvaluator

divide(...args: ArithmeticArgument[]): GPUDataEvaluator



pow(base: ArithmeticArgument, exponent: ArithmeticArgument): GPUDataEvaluator

sqrt(arg: ArithmeticArgument): GPUDataEvaluator

abs(arg: ArithmeticArgument): GPUDataEvaluator

sin(arg: ArithmeticArgument): GPUDataEvaluator

cos(arg: ArithmeticArgument): GPUDataEvaluator

tan(arg: ArithmeticArgument): GPUDataEvaluator

exp(arg: ArithmeticArgument): GPUDataEvaluator

log(arg: ArithmeticArgument): GPUDataEvaluator
```

#### Behavior[​](#behavior "Direct link to Behavior")

* Arithmetic operations accept `GPUDataEvaluator` inputs, scalar literals, or literal row values such as `[1, 2, 3]`.
* `add`, `subtract`, `multiply`, and `divide` fold left to right across all arguments.
* The output row size is the largest row size among the table and literal inputs.
* Missing elements are treated as `0` for elementwise arithmetic when smaller rows are combined with larger rows.
* `pow`, `sqrt`, `sin`, `cos`, `tan`, `exp`, and `log` always produce `float32` output.

#### Example[​](#example "Direct link to Example")

```
const xyz = GPUDataEvaluator.fromArray(

  new Float32Array([

    1, 2, 3,

    4, 5, 6

  ]),

  {size: 3}

);



const result = add(xyz, [10, 20, 30], 1);
```

### `interleave`[​](#interleave "Direct link to interleave")

#### `interleave(...args: GPUDataEvaluatorInput[]): GPUDataEvaluator`[​](#interleaveargs-gpudataevaluatorinput-gpudataevaluator "Direct link to interleaveargs-gpudataevaluatorinput-gpudataevaluator")

Concatenates each input row in argument order.

For two inputs `x` and `y`, each output row is:

```
[...xRow, ...yRow]
```

The output:

* uses row size equal to the sum of the input row sizes
* uses the deduced output type from the inputs
* uses the deduced row count from the inputs

#### Example[​](#example-1 "Direct link to Example")

```
const xyz = GPUDataEvaluator.fromArray(

  new Float32Array([

    0, 0, 0,

    1, 0, 0

  ]),

  {size: 3}

);



const id = GPUDataEvaluator.fromArray(new Float32Array([5, 6]), {size: 1});



const result = interleave(xyz, id);
```

### `swizzle`[​](#swizzle "Direct link to swizzle")

#### `swizzle(table: GPUDataEvaluatorInput, columns: number[]): GPUDataEvaluator`[​](#swizzletable-gpudataevaluatorinput-columns-number-gpudataevaluator "Direct link to swizzletable-gpudataevaluatorinput-columns-number-gpudataevaluator")

Builds a new table by selecting specific columns from each input row.

For an input row `row`, the output row is:

```
[row[columns[0]], row[columns[1]], ...]
```

The output:

* uses `type = table.type`
* uses `size = columns.length`
* uses `length = table.length`
* preserves `normalized`

Behavior:

* `columns` must be a non-empty array of integer column indices.
* Each column index must be in the range `[0, table.size)`.
* Output columns preserve the exact order of `columns`.
* Duplicate column indices are allowed.
* Contiguous increasing column ranges such as `[1, 2, 3]` are optimized as a view into the same source table.
* Non-contiguous selections such as `[2, 0, 2]` materialize a new table through a backend operation.

#### Example[​](#example-2 "Direct link to Example")

```
const values = GPUDataEvaluator.fromArray(

  [10, 11, 12, 13, 20, 21, 22, 23],

  {size: 4}

);



const yz = swizzle(values, [1, 2]);

const reordered = swizzle(values, [2, 0, 2]);
```

### `gather`[​](#gather "Direct link to gather")

#### `gather(ids: GPUDataEvaluatorInput, sourceValues: GPUDataEvaluatorInput): GPUDataEvaluator`[​](#gatherids-gpudataevaluatorinput-sourcevalues-gpudataevaluatorinput-gpudataevaluator "Direct link to gatherids-gpudataevaluatorinput-sourcevalues-gpudataevaluatorinput-gpudataevaluator")

Gathers rows from `sourceValues` using 0-based row indices from `ids`.

The output:

* uses `type = sourceValues.type`
* uses `size = sourceValues.size`
* uses `length = ids.length`
* is constant when `ids` is constant

Behavior:

* Each row in `ids` must contain one scalar index.
* Out-of-range indices return a zero row.
* Indices are interpreted as row indices into `sourceValues`.

#### Example[​](#example-3 "Direct link to Example")

```
const ids = GPUDataEvaluator.fromArray([2, 0, 1], {type: 'uint32', size: 1});

const values = GPUDataEvaluator.fromArray(

  [10, 11, 20, 21, 30, 31],

  {size: 2}

);



const result = gather(ids, values);
```

### `extent`[​](#extent "Direct link to extent")

#### `extent(sourceValues: GPUDataEvaluatorInput): GPUDataEvaluator`[​](#extentsourcevalues-gpudataevaluatorinput-gpudataevaluator "Direct link to extentsourcevalues-gpudataevaluatorinput-gpudataevaluator")

Computes per-channel extents across all rows in `sourceValues`.

The output:

* uses `type = sourceValues.type`
* uses `size = 2`
* uses `length = sourceValues.size`

Each output row stores `[min, max]` for one channel of the input table.

For an input table with `size = 2`, the output rows are:

```
row 0: [min(x), max(x)]

row 1: [min(y), max(y)]
```

#### Example[​](#example-4 "Direct link to Example")

```
const points = GPUDataEvaluator.fromArray(

  [4, 9, -1, 8, 7, 3, 2, 12],

  {size: 2}

);



const result = extent(points);
```

### `dot`[​](#dot "Direct link to dot")

#### `dot(x: GPUDataEvaluatorInput, y: GPUDataEvaluatorInput): GPUDataEvaluator`[​](#dotx-gpudataevaluatorinput-y-gpudataevaluatorinput-gpudataevaluator "Direct link to dotx-gpudataevaluatorinput-y-gpudataevaluatorinput-gpudataevaluator")

Computes the row-wise dot product of `x` and `y`.

The output:

* uses `type = 'float32'`
* uses `size = 1`
* uses `length = max(x.length, y.length)`

Behavior:

* `x` and `y` must have the same row size.
* Each output row is `sum(x_i * y_i)` over all lanes in the row.
* Constant inputs broadcast across non-constant inputs as usual.

#### Example[​](#example-5 "Direct link to Example")

```
const x = GPUDataEvaluator.fromArray(

  [1, 2, 3, 4, 5, 6],

  {size: 3}

);

const y = GPUDataEvaluator.fromArray(

  [7, 8, 9, -1, -2, -3],

  {size: 3}

);



const result = dot(x, y);
```

### `length`[​](#length "Direct link to length")

#### `length(x: GPUDataEvaluatorInput): GPUDataEvaluator`[​](#lengthx-gpudataevaluatorinput-gpudataevaluator "Direct link to lengthx-gpudataevaluatorinput-gpudataevaluator")

Computes the Euclidean row length of `x`.

The output:

* uses `type = 'float32'`
* uses `size = 1`
* uses `length = x.length`

Behavior:

* Each output row is `sqrt(sum(x_i * x_i))` over all lanes in the row.
* `length()` is a row-reduction operation: it converts each input row to one scalar output row.

#### Example[​](#example-6 "Direct link to Example")

```
const points = GPUDataEvaluator.fromArray(

  [3, 4, 5, 12],

  {size: 2}

);



const result = length(points);
```

### `equalAll`[​](#equalall "Direct link to equalall")

#### `equalAll(x: GPUDataEvaluatorInput, y: GPUDataEvaluatorInput): GPUDataEvaluator`[​](#equalallx-gpudataevaluatorinput-y-gpudataevaluatorinput-gpudataevaluator "Direct link to equalallx-gpudataevaluatorinput-y-gpudataevaluatorinput-gpudataevaluator")

Checks row-wise equality across all lanes of `x` and `y`.

The output:

* uses `type = 'uint32'`
* uses `size = 1`
* uses `length = max(x.length, y.length)`

Each output row is:

```
1 if all lanes are equal, else 0
```

Behavior:

* `x` and `y` must have the same row size.
* Constant inputs broadcast across non-constant inputs as usual.
* `equalAll()` reduces each row pair to a scalar loop/identity-style flag.

#### Example[​](#example-7 "Direct link to Example")

```
const a = GPUDataEvaluator.fromArray(

  [1, 2, 3, 4, 5, 6],

  {size: 3}

);

const b = GPUDataEvaluator.fromArray(

  [1, 2, 3, 4, 0, 6],

  {size: 3}

);



const result = equalAll(a, b);
```

### `sequence`[​](#sequence "Direct link to sequence")

#### `sequence(count: number, start?: number, step?: number): GPUDataEvaluator`[​](#sequencecount-number-start-number-step-number-gpudataevaluator "Direct link to sequencecount-number-start-number-step-number-gpudataevaluator")

Generates a lazy integer sequence.

The output:

* uses `type = 'sint32'`
* uses `size = 1`
* uses `length = count`

Behavior:

* `start` defaults to `0`
* `step` defaults to `1`
* `count`, `start`, and `step` must be integers
* `count` must be non-negative
* `step` must not be `0`

#### Example[​](#example-8 "Direct link to Example")

```
const a = sequence(5);        // 0, 1, 2, 3, 4

const b = sequence(4, 10, 2); // 10, 12, 14, 16
```

### `select`[​](#select "Direct link to select")

#### `select(condition: GPUDataEvaluatorInput, whenTrue: GPUDataEvaluatorInput, whenFalse: GPUDataEvaluatorInput): GPUDataEvaluator`[​](#selectcondition-gpudataevaluatorinput-whentrue-gpudataevaluatorinput-whenfalse-gpudataevaluatorinput-gpudataevaluator "Direct link to selectcondition-gpudataevaluatorinput-whentrue-gpudataevaluatorinput-whenfalse-gpudataevaluatorinput-gpudataevaluator")

Selects row or lane values from `whenTrue` or `whenFalse` using non-zero condition values.

The output:

* uses the deduced `type` from `whenTrue` and `whenFalse`
* uses the deduced `size` from `whenTrue` and `whenFalse`
* uses `length = max(condition.length, whenTrue.length, whenFalse.length)`

Behavior:

* `condition`, `whenTrue`, and `whenFalse` may each be size `1` or match the resolved output row size.
* Size `1` inputs broadcast across lanes.
* Each output lane uses `whenTrue` when the corresponding condition lane is non-zero, otherwise `whenFalse`.
* A scalar condition selects the entire row.

#### Example[​](#example-9 "Direct link to Example")

```
const condition = GPUDataEvaluator.fromArray([1, 0, 1], {type: 'uint32', size: 1});

const whenTrue = GPUDataEvaluator.fromArray([10, 11, 20, 21, 30, 31], {size: 2});

const whenFalse = GPUDataEvaluator.fromArray([100, 101, 200, 201, 300, 301], {size: 2});



const result = select(condition, whenTrue, whenFalse);
```

### `segmentedMap`[​](#segmentedmap "Direct link to segmentedmap")

#### `segmentedMap(segments: GPUDataEvaluatorInput, vertexCount: number): GPUDataEvaluator`[​](#segmentedmapsegments-gpudataevaluatorinput-vertexcount-number-gpudataevaluator "Direct link to segmentedmapsegments-gpudataevaluatorinput-vertexcount-number-gpudataevaluator")

Maps each vertex index to its containing segment and its offset within that segment.

The output:

* uses `type = 'uint32'`
* uses `size = 2`
* uses `length = vertexCount`

Each output row stores:

```
[segmentIndex, vertexIndexInSegment]
```

Behavior:

* `segments` must be a scalar `uint32` table of segment start indices.
* `vertexCount` defines the output row count and the exclusive end of the final segment.
* Segment starts must be non-decreasing.
* Duplicate starts are allowed and represent empty segments.
* `segments[0]` must be `0`.

For segment starts `[0, 3, 3, 6]`, the output rows begin:

```
row 0: [0, 0]

row 1: [0, 1]

row 2: [0, 2]

row 3: [2, 0]

row 4: [2, 1]

row 5: [2, 2]

row 6: [3, 0]
```

#### Example[​](#example-10 "Direct link to Example")

```
const segments = GPUDataEvaluator.fromArray([0, 3, 5], {type: 'uint32', size: 1});



const result = segmentedMap(segments, 7);
```

### `fround`[​](#fround "Direct link to fround")

#### `fround(x: GPUDataEvaluatorInput): GPUDataEvaluator`[​](#froundx-gpudataevaluatorinput-gpudataevaluator "Direct link to froundx-gpudataevaluatorinput-gpudataevaluator")

Splits float64 values into float32 high and low parts for fp64-style workflows.

`GPUDataEvaluator.fromArray()` represents `Float64Array` input as `uint32` pairs. `fround()` consumes that representation and returns a `float32` table whose row size is doubled:

* the first half of each row stores the high float32 parts
* the second half stores the low residual parts

#### Example[​](#example-11 "Direct link to Example")

```
const source = GPUDataEvaluator.fromArray(

  new Float64Array([Math.PI, Math.E]),

  {size: 1}

);



const result = fround(source);
```

### Remarks[​](#remarks "Direct link to Remarks")

* `add()` and `interleave()` accept multiple arguments and fold from left to right.
* `GPUData` inputs are adapted into single-chunk evaluator views through their borrowed buffers; those buffers remain externally owned.
* Use `GPUVectorEvaluator.fromGPUVector(vector).mapGPUData(...)` to apply the same lazy transform to every preserved `GPUData` chunk in a streaming vector.
* `fround()` is specialized and only accepts one input.
* As new operations are added to `@luma.gl/graph/gpgpu`, this page should remain the top-level reference for them.
* Arithmetic operations can mix tables and literals in the same expression.
* `gather()` is currently a direct row-index gather, not a key-based lookup.
* `swizzle()` is a row-shaping operation: it preserves row count while reordering, duplicating, or slicing columns within each row.
* `dot()`, `length()`, and `equalAll()` are row-wise operations: they inspect all lanes in each input row and emit one scalar output row.
* `extent()` is a reduction operation: it collapses many input rows into one `[min, max]` row per channel.
* `select()` is lane-wise and size-preserving; it uses scalar or per-lane non-zero masks to choose between two inputs.
* `sequence()` produces data without any table inputs, but still returns a lazy `GPUDataEvaluator`.
* `segmentedMap()` is a per-vertex segment-annotation operation, not a segmented reduction.

## Evaluators[​](#evaluators "Direct link to Evaluators")

An evaluator holds the inputs, the calculation and any cached result. Use `invalidate()` when source data changes. Use `destroy()` to release owned resources. Buffers you lend to the evaluator remain yours.

GPUDataEvaluator and GPUVectorEvaluator reference

`@luma.gl/graph/gpgpu` has two evaluator layers:

* `GPUDataEvaluator` runs one lazy transform over one fixed-width `GPUData` chunk or `GPUDataView`.
* `GPUVectorEvaluator` applies one lazy `GPUDataEvaluator` transform independently to every ordered `GPUData` chunk in a `GPUVector`.

There is no `GPUTable` evaluator input path. Streaming code should pass an incoming `GPUData` chunk or borrowed `GPUDataView` directly to `GPUDataEvaluator` operations, or wrap a `GPUVector` with `GPUVectorEvaluator` when the same transform should preserve every existing chunk boundary.

![GPU evaluator split](data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNDAwIDgyMCIgcm9sZT0iaW1nIiBhcmlhLWxhYmVsbGVkYnk9InRpdGxlIGRlc2NyaXB0aW9uIj4KICA8dGl0bGUgaWQ9InRpdGxlIj5HUFUgZXZhbHVhdG9yIHNwbGl0PC90aXRsZT4KICA8ZGVzYyBpZD0iZGVzY3JpcHRpb24iPgogICAgR1BVRGF0YUV2YWx1YXRvciB0cmFuc2Zvcm1zIG9uZSBHUFVEYXRhIGNodW5rLCB3aGlsZSBHUFVWZWN0b3JFdmFsdWF0b3IgbWFwcyBhIHRyYW5zZm9ybSBvdmVyIEdQVVZlY3RvciBjaHVua3Mgd2l0aG91dCBwYWNraW5nIHRoZW0uCiAgPC9kZXNjPgogIDxkZWZzPgogICAgPHN0eWxlPgogICAgICAuYmFja2dyb3VuZCB7IGZpbGw6ICNmZmZmZmY7IH0KICAgICAgLnRpdGxlIHsgZmlsbDogIzExMTgyNzsgZm9udDogNzAwIDU0cHggSW50ZXIsIEFyaWFsLCBzYW5zLXNlcmlmOyB9CiAgICAgIC5zZWN0aW9uIHsgZmlsbDogIzExMTgyNzsgZm9udDogNzAwIDI4cHggSW50ZXIsIEFyaWFsLCBzYW5zLXNlcmlmOyB9CiAgICAgIC5sYWJlbCB7IGZpbGw6ICMxMTE4Mjc7IGZvbnQ6IDcwMCAyM3B4ICJTRk1vbm8tUmVndWxhciIsIENvbnNvbGFzLCBtb25vc3BhY2U7IH0KICAgICAgLmNhcHRpb24geyBmaWxsOiAjNGI1NTYzOyBmb250OiA1MDAgMjFweCBJbnRlciwgQXJpYWwsIHNhbnMtc2VyaWY7IH0KICAgICAgLnNtYWxsIHsgZmlsbDogIzRiNTU2MzsgZm9udDogNjAwIDE4cHggSW50ZXIsIEFyaWFsLCBzYW5zLXNlcmlmOyB9CiAgICAgIC5hcnJvdyB7IGZpbGw6IG5vbmU7IHN0cm9rZTogIzZiNzI4MDsgc3Ryb2tlLXdpZHRoOiA4OyBzdHJva2UtbGluZWNhcDogcm91bmQ7IHN0cm9rZS1saW5lam9pbjogcm91bmQ7IH0KICAgICAgLmFycm93LWhlYWQgeyBmaWxsOiAjNmI3MjgwOyB9CiAgICAgIC5yZW1vdmVkIHsgZmlsbDogI2ZlZTJlMjsgc3Ryb2tlOiAjZWY0NDQ0OyBzdHJva2Utd2lkdGg6IDQ7IH0KICAgICAgLmRhdGEgeyBmaWxsOiAjZjNmNGY2OyBzdHJva2U6ICM5Y2EzYWY7IHN0cm9rZS13aWR0aDogMzsgfQogICAgICAuZGF0YS1ldmFsdWF0b3IgeyBmaWxsOiAjZGJlYWZlOyBzdHJva2U6ICMyNTYzZWI7IHN0cm9rZS13aWR0aDogNDsgfQogICAgICAudmVjdG9yLWV2YWx1YXRvciB7IGZpbGw6ICNkY2ZjZTc7IHN0cm9rZTogIzE2YTM0YTsgc3Ryb2tlLXdpZHRoOiA0OyB9CiAgICAgIC52ZWN0b3IgeyBmaWxsOiAjZjlmYWZiOyBzdHJva2U6ICM2YjcyODA7IHN0cm9rZS13aWR0aDogNDsgfQogICAgICAuY2h1bmsgeyBmaWxsOiAjZTVlN2ViOyBzdHJva2U6ICM5Y2EzYWY7IHN0cm9rZS13aWR0aDogMjsgfQogICAgICAudHJhbnNmb3JtIHsgZmlsbDogI2VjZmVmZjsgc3Ryb2tlOiAjMDg5MWIyOyBzdHJva2Utd2lkdGg6IDM7IH0KICAgICAgLmxlZ2VuZCB7IGZpbGw6ICNmOWZhZmI7IHN0cm9rZTogI2QxZDVkYjsgc3Ryb2tlLXdpZHRoOiAzOyB9CiAgICAgIC5zdHJpa2UgeyBzdHJva2U6ICNlZjQ0NDQ7IHN0cm9rZS13aWR0aDogMTA7IHN0cm9rZS1saW5lY2FwOiByb3VuZDsgfQogICAgICAuZ3JlZW4tYXJyb3cgeyBmaWxsOiBub25lOyBzdHJva2U6ICMxNmEzNGE7IHN0cm9rZS13aWR0aDogNzsgc3Ryb2tlLWxpbmVjYXA6IHJvdW5kOyBzdHJva2UtbGluZWpvaW46IHJvdW5kOyB9CiAgICA8L3N0eWxlPgogIDwvZGVmcz4KCiAgPHJlY3QgY2xhc3M9ImJhY2tncm91bmQiIHdpZHRoPSIxNDAwIiBoZWlnaHQ9IjgyMCIgLz4KICA8dGV4dCBjbGFzcz0idGl0bGUiIHg9IjcwIiB5PSI4MiI+R1BVIGV2YWx1YXRvciBzcGxpdDwvdGV4dD4KCiAgPHRleHQgY2xhc3M9InNlY3Rpb24iIHg9IjcwIiB5PSIxNTUiPlJlbW92ZWQgbWlzbGVhZGluZyBBUEk8L3RleHQ+CiAgPHJlY3QgY2xhc3M9InJlbW92ZWQiIHg9IjcwIiB5PSIxODUiIHdpZHRoPSIzNjAiIGhlaWdodD0iODIiIHJ4PSIyMiIgLz4KICA8dGV4dCBjbGFzcz0ibGFiZWwiIHg9IjExMiIgeT0iMjM3Ij5HUFVUYWJsZUV2YWx1YXRvcjwvdGV4dD4KICA8bGluZSBjbGFzcz0ic3RyaWtlIiB4MT0iOTYiIHkxPSIyNTMiIHgyPSI0MDIiIHkyPSIxOTgiIC8+CiAgPHRleHQgY2xhc3M9InNtYWxsIiB4PSI0NjAiIHk9IjIzMyI+Tm8gR1BVVGFibGUgaW5wdXQgcGF0aDwvdGV4dD4KCiAgPHRleHQgY2xhc3M9InNlY3Rpb24iIHg9IjcwIiB5PSIzNTIiPkdQVURhdGEgcGF0aDwvdGV4dD4KICA8cmVjdCBjbGFzcz0iZGF0YSIgeD0iNzAiIHk9IjM5MCIgd2lkdGg9IjIyMCIgaGVpZ2h0PSI5NiIgcng9IjI0IiAvPgogIDx0ZXh0IGNsYXNzPSJsYWJlbCIgeD0iMTE2IiB5PSI0NDciPkdQVURhdGE8L3RleHQ+CiAgPHBhdGggY2xhc3M9ImFycm93IiBkPSJNIDMxMiA0MzggSCA0MTAiIC8+CiAgPHBvbHlnb24gY2xhc3M9ImFycm93LWhlYWQiIHBvaW50cz0iNDEwLDQzOCAzODIsNDIwIDM4Miw0NTYiIC8+CiAgPHJlY3QgY2xhc3M9ImRhdGEtZXZhbHVhdG9yIiB4PSI0MzAiIHk9IjM3OCIgd2lkdGg9IjM2MCIgaGVpZ2h0PSIxMjAiIHJ4PSIyOCIgLz4KICA8dGV4dCBjbGFzcz0ibGFiZWwiIHg9IjQ5MCIgeT0iNDQ3Ij5HUFVEYXRhRXZhbHVhdG9yPC90ZXh0PgogIDxwYXRoIGNsYXNzPSJhcnJvdyIgZD0iTSA4MTIgNDM4IEggOTEwIiAvPgogIDxwb2x5Z29uIGNsYXNzPSJhcnJvdy1oZWFkIiBwb2ludHM9IjkxMCw0MzggODgyLDQyMCA4ODIsNDU2IiAvPgogIDxyZWN0IGNsYXNzPSJkYXRhIiB4PSI5MzAiIHk9IjM5MCIgd2lkdGg9IjIyMCIgaGVpZ2h0PSI5NiIgcng9IjI0IiAvPgogIDx0ZXh0IGNsYXNzPSJsYWJlbCIgeD0iOTc2IiB5PSI0NDciPkdQVURhdGE8L3RleHQ+CiAgPHJlY3QgY2xhc3M9InRyYW5zZm9ybSIgeD0iNTI1IiB5PSI1MTUiIHdpZHRoPSIxNzAiIGhlaWdodD0iNTQiIHJ4PSIxOCIgLz4KICA8dGV4dCBjbGFzcz0ic21hbGwiIHg9IjU2MCIgeT0iNTQ5Ij50cmFuc2Zvcm08L3RleHQ+CiAgPHRleHQgY2xhc3M9ImNhcHRpb24iIHg9IjcwIiB5PSI1NTciPlJ1bnMgZGlyZWN0bHkgb24gb25lIGluY29taW5nIEdQVURhdGEgY2h1bmsuPC90ZXh0PgoKICA8dGV4dCBjbGFzcz0ic2VjdGlvbiIgeD0iNzAiIHk9IjY1NSI+R1BVVmVjdG9yIHBhdGg8L3RleHQ+CiAgPHJlY3QgY2xhc3M9InZlY3RvciIgeD0iNzAiIHk9IjY4OCIgd2lkdGg9IjM0MCIgaGVpZ2h0PSI5OCIgcng9IjI0IiAvPgogIDx0ZXh0IGNsYXNzPSJsYWJlbCIgeD0iMTAwIiB5PSI3MjQiPkdQVVZlY3RvcjwvdGV4dD4KICA8cmVjdCBjbGFzcz0iY2h1bmsiIHg9IjEwMCIgeT0iNzM4IiB3aWR0aD0iODIiIGhlaWdodD0iMjgiIHJ4PSIxMiIgLz4KICA8cmVjdCBjbGFzcz0iY2h1bmsiIHg9IjE5NCIgeT0iNzM4IiB3aWR0aD0iODIiIGhlaWdodD0iMjgiIHJ4PSIxMiIgLz4KICA8cmVjdCBjbGFzcz0iY2h1bmsiIHg9IjI4OCIgeT0iNzM4IiB3aWR0aD0iODIiIGhlaWdodD0iMjgiIHJ4PSIxMiIgLz4KICA8cGF0aCBjbGFzcz0iYXJyb3ciIGQ9Ik0gNDMyIDczNyBIIDUyMCIgLz4KICA8cG9seWdvbiBjbGFzcz0iYXJyb3ctaGVhZCIgcG9pbnRzPSI1MjAsNzM3IDQ5Miw3MTkgNDkyLDc1NSIgLz4KICA8cmVjdCBjbGFzcz0idmVjdG9yLWV2YWx1YXRvciIgeD0iNTQwIiB5PSI2NzUiIHdpZHRoPSIzOTAiIGhlaWdodD0iMTI0IiByeD0iMjgiIC8+CiAgPHRleHQgY2xhc3M9ImxhYmVsIiB4PSI1OTAiIHk9Ijc0NCI+R1BVVmVjdG9yRXZhbHVhdG9yPC90ZXh0PgogIDxwYXRoIGNsYXNzPSJncmVlbi1hcnJvdyIgZD0iTSA5NTIgNzA3IEggMTA0MiIgLz4KICA8cGF0aCBjbGFzcz0iZ3JlZW4tYXJyb3ciIGQ9Ik0gOTUyIDczNyBIIDEwNDIiIC8+CiAgPHBhdGggY2xhc3M9ImdyZWVuLWFycm93IiBkPSJNIDk1MiA3NjcgSCAxMDQyIiAvPgogIDxwb2x5Z29uIGNsYXNzPSJhcnJvdy1oZWFkIiBwb2ludHM9IjEwNDIsNzA3IDEwMTgsNjkyIDEwMTgsNzIyIiAvPgogIDxwb2x5Z29uIGNsYXNzPSJhcnJvdy1oZWFkIiBwb2ludHM9IjEwNDIsNzM3IDEwMTgsNzIyIDEwMTgsNzUyIiAvPgogIDxwb2x5Z29uIGNsYXNzPSJhcnJvdy1oZWFkIiBwb2ludHM9IjEwNDIsNzY3IDEwMTgsNzUyIDEwMTgsNzgyIiAvPgogIDxyZWN0IGNsYXNzPSJ2ZWN0b3IiIHg9IjEwNjAiIHk9IjY4OCIgd2lkdGg9IjI3MCIgaGVpZ2h0PSI5OCIgcng9IjI0IiAvPgogIDx0ZXh0IGNsYXNzPSJsYWJlbCIgeD0iMTA5MCIgeT0iNzI0Ij5HUFVWZWN0b3I8L3RleHQ+CiAgPHJlY3QgY2xhc3M9ImNodW5rIiB4PSIxMDkwIiB5PSI3MzgiIHdpZHRoPSI2MiIgaGVpZ2h0PSIyOCIgcng9IjEyIiAvPgogIDxyZWN0IGNsYXNzPSJjaHVuayIgeD0iMTE2NCIgeT0iNzM4IiB3aWR0aD0iNjIiIGhlaWdodD0iMjgiIHJ4PSIxMiIgLz4KICA8cmVjdCBjbGFzcz0iY2h1bmsiIHg9IjEyMzgiIHk9IjczOCIgd2lkdGg9IjYyIiBoZWlnaHQ9IjI4IiByeD0iMTIiIC8+CgogIDxyZWN0IGNsYXNzPSJsZWdlbmQiIHg9IjEwMTAiIHk9IjE2NSIgd2lkdGg9IjMyMCIgaGVpZ2h0PSIxNjIiIHJ4PSIyNCIgLz4KICA8dGV4dCBjbGFzcz0ic21hbGwiIHg9IjEwNDQiIHk9IjIwNSI+T2ZmaWNpYWwgQVBJczwvdGV4dD4KICA8dGV4dCBjbGFzcz0ic21hbGwiIHg9IjEwNDQiIHk9IjI0NSI+R1BVRGF0YUV2YWx1YXRvciA9IG9uZSBHUFVEYXRhPC90ZXh0PgogIDx0ZXh0IGNsYXNzPSJzbWFsbCIgeD0iMTA0NCIgeT0iMjc5Ij5HUFVWZWN0b3JFdmFsdWF0b3IgPSBtYXAgY2h1bmtzPC90ZXh0PgogIDx0ZXh0IGNsYXNzPSJjYXB0aW9uIiB4PSI3MCIgeT0iODEyIj5HUFVWZWN0b3JFdmFsdWF0b3IgcHJlc2VydmVzIGNodW5rIGJvdW5kYXJpZXMgYW5kIGRvZXMgbm90IHBhY2sgc3RyZWFtaW5nIGRhdGEgaW1wbGljaXRseS48L3RleHQ+Cjwvc3ZnPgo=)

### Usage[​](#usage "Direct link to Usage")

#### One incoming `GPUData`[​](#one-incoming-gpudata "Direct link to one-incoming-gpudata")

```
import {GPUDataEvaluator, add} from '@luma.gl/graph/gpgpu';



const offset = GPUDataEvaluator.fromConstant([1, 2, 3]);

const translatedChunk = add(incomingGPUData, offset);



const translatedVector = await translatedChunk.evaluate(device);
```

#### One `GPUVector`[​](#one-gpuvector "Direct link to one-gpuvector")

```
import {GPUDataEvaluator, GPUVectorEvaluator, add} from '@luma.gl/graph/gpgpu';



const offset = GPUDataEvaluator.fromConstant([1, 2, 3]);

const translatedVector = GPUVectorEvaluator.fromGPUVector(vector).mapGPUData(data =>

  add(data, offset)

);



const outputVector = await translatedVector.evaluate(device);
```

`GPUVectorEvaluator` preserves `vector.data[]` order and chunk boundaries. It does not combine streaming batches or pack buffers implicitly.

#### Interleaved attribute input[​](#interleaved-attribute-input "Direct link to Interleaved attribute input")

```
import {add} from '@luma.gl/graph/gpgpu';

import {makeGPUDataViewFromAttribute} from '@luma.gl/graph/api';



const positions = makeGPUDataViewFromAttribute({

  buffer: interleavedBuffer,

  bufferLayout,

  attributeName: 'positions',

  length: instanceCount

});



const translatedPositions = add(positions, [10, 0, 0]);

const packedOutput = await translatedPositions.evaluate(device);
```

Input views retain their offset and stride, so multiple attributes may borrow the same interleaved buffer. Operation results use newly materialized packed outputs by default. Call `setTargetBuffer()` before evaluation to direct an operation result into an existing buffer range.

#### Evaluate into an existing buffer[​](#evaluate-into-an-existing-buffer "Direct link to Evaluate into an existing buffer")

```
import {cleanEvaluate, fround, GPUDataEvaluator} from '@luma.gl/graph/gpgpu';



const source = GPUDataEvaluator.fromArray(new Float64Array(values), {size: 3});

const splitPositions = fround(source);



splitPositions.setTargetBuffer({

  buffer: attributeBuffer,

  byteOffset: destinationByteOffset

});



await cleanEvaluate(device, splitPositions);
```

The target is borrowed. Evaluation writes directly into `attributeBuffer` and does not allocate or copy through a separate output buffer. `cleanEvaluate()` recycles unreferenced owned dependency buffers, but preserves the borrowed root target. Calling `splitPositions.destroy()` is not required to release the target and never destroys `attributeBuffer`.

### `GPUDataEvaluator`[​](#gpudataevaluator "Direct link to gpudataevaluator")

`GPUDataEvaluator` describes a 2D row layout backed by CPU values, one borrowed `GPUData` chunk, borrowed `GPUDataView`, another `GPUDataEvaluator`, or a lazy `Operation` output. Each row contains `size` scalar elements of the same numeric type.

#### `GPUDataEvaluatorProps`[​](#gpudataevaluatorprops "Direct link to gpudataevaluatorprops")

| Property      | Type                                    | Description                                                                            |
| ------------- | --------------------------------------- | -------------------------------------------------------------------------------------- |
| `id?`         | `string`                                | Optional debug name used by `toString()`.                                              |
| `type`        | `SignedDataType`                        | Scalar element type, such as `'float32'` or `'uint32'`.                                |
| `size`        | `number`                                | Number of scalar elements in each row.                                                 |
| `offset?`     | `number`                                | Byte offset to the first element of the first row. Defaults to `0`.                    |
| `stride?`     | `number`                                | Byte distance between adjacent rows. Defaults to `ValueType.BYTES_PER_ELEMENT * size`. |
| `normalized?` | `boolean`                               | Whether integer values are normalized when exposed as vertex formats.                  |
| `value?`      | `TypedArray`                            | CPU-side data for the evaluator.                                                       |
| `buffer?`     | `Buffer \| DynamicBuffer`               | Borrowed GPU buffer backing this evaluator.                                            |
| `gpuData?`    | `GPUData`                               | Borrowed fixed-width GPUData chunk backing this evaluator.                             |
| `format?`     | `GPUVectorFormat`                       | Optional memory format preserved for GPUVector interop.                                |
| `source?`     | `Operation \| GPUDataEvaluator \| null` | Lazy source for this evaluator.                                                        |
| `isConstant?` | `boolean`                               | Whether every row shares the same value. Defaults to `false`.                          |
| `length?`     | `number`                                | Row count. Optional when `isConstant` is `true` or `value` is provided.                |

#### Static Methods[​](#static-methods "Direct link to Static Methods")

##### `GPUDataEvaluator.fromArray(value, props?): GPUDataEvaluator`[​](#gpudataevaluatorfromarrayvalue-props-gpudataevaluator "Direct link to gpudataevaluatorfromarrayvalue-props-gpudataevaluator")

Creates one evaluator from a typed array or numeric array. Plain JavaScript arrays use `props.type` or `'float32'` by default. `Float64Array` inputs are reinterpreted as `uint32` pairs for GPU-oriented operations such as `fround()`.

##### `GPUDataEvaluator.fromConstant(value, type?): GPUDataEvaluator`[​](#gpudataevaluatorfromconstantvalue-type-gpudataevaluator "Direct link to gpudataevaluatorfromconstantvalue-type-gpudataevaluator")

Creates one constant evaluator with a shared row value. A scalar becomes a one-element row, and an array becomes a row with `value.length` elements.

##### `GPUDataEvaluator.fromGPUData(data, options?): GPUDataEvaluator`[​](#gpudataevaluatorfromgpudatadata-options-gpudataevaluator "Direct link to gpudataevaluatorfromgpudatadata-options-gpudataevaluator")

Creates one evaluator view over a fixed-width `GPUData` chunk. The input must have a fixed-width `GPUData.format` and matching `rowByteLength`. Strided rows are preserved. The evaluator borrows `data.buffer` and does not destroy it.

##### `GPUDataEvaluator.fromGPUDataView(view, options?): GPUDataEvaluator`[​](#gpudataevaluatorfromgpudataviewview-options-gpudataevaluator "Direct link to gpudataevaluatorfromgpudataviewview-options-gpudataevaluator")

Creates an evaluator over a borrowed fixed-width `GPUDataView`, preserving its format, length, byte offset, and byte stride. Existing operations accept views directly through `GPUDataEvaluatorInput`.

CPU, WebGL, and WebGPU support strided 32-bit component formats. Other formats remain subject to backend capabilities; unsupported WebGPU storage types fail explicitly rather than being repacked. Offsets and strides must be aligned to the stored scalar component width.

#### Methods[​](#methods "Direct link to Methods")

##### `setTargetBuffer(target: GPUDataEvaluatorTargetBuffer): void`[​](#settargetbuffertarget-gpudataevaluatortargetbuffer-void "Direct link to settargetbuffertarget-gpudataevaluatortargetbuffer-void")

Assigns borrowed storage for the next evaluation of a deferred operation output. This method is only valid before evaluation and on an evaluator whose source is an `Operation`.

| Property      | Type     | Description                                                                                                                                    |
| ------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `buffer`      | `Buffer` | Borrowed buffer that receives the operation output.                                                                                            |
| `byteOffset?` | `number` | Byte offset of the first output row. Defaults to `0`.                                                                                          |
| `byteStride?` | `number` | Byte distance between adjacent output rows. Defaults to the operation output's current packed stride. Backend layout restrictions still apply. |

`setTargetBuffer()` records the target without changing the evaluator's logical layout. When evaluation begins, the target replaces the normal pooled output allocation and `offset`, `stride`, and `byteLength` are updated to describe the physical target layout. The target buffer must belong to the evaluation device and be large enough for the resulting range.

The evaluator borrows the assigned buffer. Evaluating or destroying the evaluator never transfers ownership of or destroys that buffer.

##### `evaluate(device: Device, options?): Promise<GPUVector>`[​](#evaluatedevice-device-options-promisegpuvector "Direct link to evaluatedevice-device-options-promisegpuvector")

Materializes one single-chunk `GPUVector` on the provided device. Lazy dependencies are evaluated before the operation handler writes the output.

##### `evaluateSync(device: Device, options?): GPUVector`[​](#evaluatesyncdevice-device-options-gpuvector "Direct link to evaluatesyncdevice-device-options-gpuvector")

Materializes one single-chunk `GPUVector` synchronously. This is useful for call sites that must stay synchronous, but it is stricter than `evaluate()`:

* backend lookup must already be resolved
* dependencies are evaluated recursively without awaiting
* any required CPU value must already be available

If those conditions are not met, `evaluateSync()` throws.

##### `readValue(startRow?: number, endRow?: number): Promise<TypedArray>`[​](#readvaluestartrow-number-endrow-number-promisetypedarray "Direct link to readvaluestartrow-number-endrow-number-promisetypedarray")

Reads evaluator contents back to the CPU. This is intended for debugging or inspection and may be slower than staying on the GPU.

##### `invalidate(): void`[​](#invalidate-void "Direct link to invalidate-void")

Clears cached computation/readback state without changing the evaluator's fixed layout. CPU-backed leaves retain their original array; GPU-backed leaves retain their borrowed source buffer. Deferred outputs retain explicit borrowed targets for the next evaluation. This method does not propagate to consumers; an owning graph must invalidate dependent results and collected vector views. Do not call during evaluation, readback, or a pending scope. Existing evaluation behavior is unchanged unless invalidation is requested.

##### `destroy(): void`[​](#destroy-void "Direct link to destroy-void")

Releases cached GPU storage owned by this evaluator and prevents future evaluation. Borrowed buffers supplied through the constructor, `fromGPUData()`, `fromGPUDataView()`, or `setTargetBuffer()` are not destroyed.

### `GPUVectorEvaluator`[​](#gpuvectorevaluator "Direct link to gpuvectorevaluator")

`GPUVectorEvaluator` is the official `GPUVector` path. It wraps ordered `GPUDataEvaluator` chunks and materializes one output `GPUVector` with the same chunk boundaries.

#### Static Methods[​](#static-methods-1 "Direct link to Static Methods")

##### `GPUVectorEvaluator.fromGPUVector(vector): GPUVectorEvaluator`[​](#gpuvectorevaluatorfromgpuvectorvector-gpuvectorevaluator "Direct link to gpuvectorevaluatorfromgpuvectorvector-gpuvectorevaluator")

Creates one chunk-preserving evaluator over a fixed-width `GPUVector`. The vector must have at least one `GPUData` chunk and must not be interleaved.

##### `GPUVectorEvaluator.fromGPUDataEvaluators(evaluators, options?): GPUVectorEvaluator`[​](#gpuvectorevaluatorfromgpudataevaluatorsevaluators-options-gpuvectorevaluator "Direct link to gpuvectorevaluatorfromgpudataevaluatorsevaluators-options-gpuvectorevaluator")

Creates one vector evaluator from already-built ordered chunk evaluators.

#### Methods[​](#methods-1 "Direct link to Methods")

##### `mapGPUData(transform): GPUVectorEvaluator`[​](#mapgpudatatransform-gpuvectorevaluator "Direct link to mapgpudatatransform-gpuvectorevaluator")

Applies one lazy `GPUDataEvaluator` transform independently to each preserved chunk. Use this for row-local streaming transforms that should not repack source batches.

##### `evaluate(device: Device, options?): Promise<GPUVector>`[​](#evaluatedevice-device-options-promisegpuvector-1 "Direct link to evaluatedevice-device-options-promisegpuvector-1")

Materializes every chunk evaluator and returns one `GPUVector` with preserved chunk order and boundaries.

##### `evaluateSync(device: Device, options?): GPUVector`[​](#evaluatesyncdevice-device-options-gpuvector-1 "Direct link to evaluatesyncdevice-device-options-gpuvector-1")

Synchronously materializes every chunk evaluator and returns one `GPUVector` with preserved chunk order and boundaries. This has the same synchronous requirements as `GPUDataEvaluator.evaluateSync()`.

##### `invalidate(): void`[​](#invalidate-void-1 "Direct link to invalidate-void-1")

Clears the collected vector view only. Changed child evaluators must be invalidated separately by their owner. No child storage is destroyed or transferred.

##### `destroy(): void`[​](#destroy-void-1 "Direct link to destroy-void-1")

Releases cached GPU resources owned through child `GPUDataEvaluator` instances.

### Remarks[​](#remarks-1 "Direct link to Remarks")

* Leaf operations accept `GPUDataEvaluator`, `GPUData`, or `GPUDataView`, not `GPUVector`.
* Use `GPUVectorEvaluator.fromGPUVector(vector).mapGPUData(...)` for vector-wide transforms that should preserve streaming chunks.
* `GPUDataEvaluator` operation outputs own their automatically allocated backing resource. Outputs configured with `setTargetBuffer()` borrow their backing resource instead.
* Borrowed `GPUData` chunks are not destroyed by `GPUDataEvaluator.destroy()`.
* Borrowed `GPUDataView` buffers are not destroyed by `GPUDataEvaluator.destroy()`.
* Target buffers assigned with `GPUDataEvaluator.setTargetBuffer()` are not destroyed or recycled by the evaluator.
* Synchronous evaluation is intended for already-prepared graphs where backend registration and any required CPU values are available up front.

### Experimental explicit-submission POC[​](#experimental-explicit-submission-poc "Direct link to Experimental explicit-submission POC")

#### Why this is needed[​](#why-this-is-needed "Direct link to Why this is needed")

The portable evaluator is a suitable replacement for backend-specific attribute transforms, but its WebGPU handlers currently own submission. Separate attribute outputs and chains of different operation types can therefore call `device.submit()` repeatedly during one deck.gl update. A host renderer cannot record those operations and its consumers together on an explicit command encoder or choose a single submission point.

This is a scheduling and integration gap, not an existing GPU ordering bug: sequential queue submissions already preserve producer/consumer order. Nor does every nested arithmetic call cause a submission: the evaluator already fuses arithmetic expressions. The useful cases are multiple outputs and chains crossing operation boundaries, such as arithmetic followed by a non-contiguous swizzle and another arithmetic expression. GPU aggregation is another prospective consumer, but reduction support is outside this initial POC.

`GPUEvaluationScope` demonstrates recording those existing row operations without submitting, then letting the caller submit once. Tests verify submission count and results; a frame-time improvement has not been measured. This draft API is intended to establish the execution and resource-lifetime contract before extending every backend handler or integrating deck.gl.

#### Example[​](#example-12 "Direct link to Example")

```
import {GPUDataEvaluator, GPUEvaluationScope, add, multiply, swizzle} from '@luma.gl/graph/gpgpu';



const source = GPUDataEvaluator.fromArray(new Float32Array([1, 2, 3, 4]), {size: 2});

const scaled = multiply(source, 2);

const reordered = swizzle(scaled, [1, 0]);

const positions = add(reordered, 1);

const colors = add(source, 10);



const scope = new GPUEvaluationScope(device);

try {

  const positionVector = await scope.evaluate(positions);

  const colorVector = await scope.evaluate(colors);

  // No evaluator submission has occurred. Additional commands consuming these

  // buffers may be appended to scope.commandEncoder before submission.

  scope.submit();

} catch (error) {

  // Evaluation errors already cancel the scope; cancel() also handles errors

  // in caller-appended commands and is harmless after an earlier cancellation.

  scope.cancel();

  throw error;

}
```

The existing `evaluator.evaluate(device)` API retains its current behavior. This POC does not change its submission policy, fuse additional shaders, or replace the command-graph API.

#### Submission and lifetime contract[​](#submission-and-lifetime-contract "Direct link to Submission and lifetime contract")

* A scope is WebGPU-only and owns its encoder. Append commands through `commandEncoder`, but call `scope.submit()` to finish and submit it. Do not finish or submit the encoder separately.
* Explicit scopes select opted-in WebGPU handlers even for single-row attributes and constants. The ordinary `evaluate(device)` API retains its CPU fast path. GPU-computed constants stay GPU-resident and broadcast from row zero when consumed by later row operations.
* Await each `scope.evaluate()` before starting another evaluation, submitting, or cancelling. Evaluation finishes CPU encoding; it does not wait for GPU completion.
* The scope retains participating evaluators and computation resources. Evaluator destruction, readback, and evaluation outside the scope are rejected while the scope is pending. Existing output buffers remain available for binding to later commands on the same encoder.
* Successful submission releases these evaluator leases. Queue ordering allows subsequent GPU consumers without a CPU wait. Explicit readback still waits for the GPU in the usual way.
* `cancel()` is harmless after submission or an earlier cancellation. Otherwise it discards commands and invalidates newly materialized evaluator views, allowing a fresh evaluation. Existing materializations are preserved. Assigned output targets and layouts are restored so a cancelled operation can be retried.
* Evaluation failure cancels the entire scope, including earlier successful evaluations. Submitted and cancelled scopes cannot be reused. Batch submission must not race evaluation.
* The scope borrows external buffers. The application must keep raw buffers alive and unchanged until submission and must not read pending returned vectors directly. These raw resource operations cannot be intercepted by evaluator leases. CPU input uploads may occur immediately; cancellation discards encoded computation, not queue writes or external application changes.

#### Deliberate POC limits[​](#deliberate-poc-limits "Direct link to Deliberate POC limits")

`GPUDataEvaluator`, chunk-preserving `GPUVectorEvaluator`, and opt-in WebGPU row handlers are supported: arithmetic, dot, equalAll, fround, interleave, length, select, and swizzle. CPU fallback, multi-pass extent, gather, segmentedMap, sequence, color conversion, and raw-byte casts are not included. Unsupported handlers fail explicitly rather than internally submitting. The existing immediate-submission API remains available for those operations.

Before promoting this API, extend supported handlers, measure representative deck.gl frame workloads, and decide whether this execution scope should instead lower into the existing GPU command graph. Caller-owned encoders and a coordinated submission receipt would also need an explicit lifetime design; a bare `submit: false` flag is insufficient.

### Inspection metadata[​](#inspection-metadata "Direct link to Inspection metadata")

`GPUDataEvaluator.getInspection()` and `GPUVectorEvaluator.getInspection()` return an immutable snapshot of the lazy dependency graph without allocating GPU resources, resolving backend handlers, executing work, or reading back data. `outputs` contains ordered node references (one per vector chunk); `nodes` describes operation names, dependencies, layout, canonical format when representable, and current evaluation state. Shared evaluators appear once, even when several chunks reference them. IDs are local to each snapshot. Nodes describe execution dependencies after expression fusion, so an authored arithmetic chain may appear as one operation. Snapshots contain no buffer handles or CPU payloads. Request another snapshot to observe later evaluation state.

```
const inspection = vectorEvaluator.getInspection();

for (const node of inspection.nodes) {

  console.log(node.id, node.operation, node.dependencies, node.format);

}
```

### Vector evaluation scopes[​](#vector-evaluation-scopes "Direct link to Vector evaluation scopes")

`GPUEvaluationScope.evaluate()` accepts both data and vector evaluators. On WebGPU, vector chunks are recorded sequentially into the scope's encoder, preserving their order and boundaries and reusing shared dependencies. Supported backend handlers must explicitly support deferred submission.

```
const scope = new GPUEvaluationScope(device);

try {

  const vector = await scope.evaluate(vectorEvaluator);

  // Bind vector chunks in further commands on scope.commandEncoder here.

  scope.submit();

} finally {

  scope.cancel(); // Harmless after submission; discards work on failure.

}
```

Await each evaluation before starting another or submitting. Pending outputs must not be read or consumed outside this encoder until submission. Evaluators and their chunks, including cached outputs, remain retained until submission or cancellation. Cancellation discards newly cached outputs and preserves previously evaluated ones; a failing chunk cancels the whole scope. Borrowed buffers must remain alive and unchanged until submission. Ordinary `evaluate()` retains its existing caching and parallel chunk evaluation behavior. These APIs belong to `@luma.gl/graph/gpgpu` and do not depend on `@luma.gl/graph`.

## Cleanup[​](#cleanup "Direct link to Cleanup")

`cleanEvaluate(device, result)` evaluates the requested outputs and releases temporary results. The synchronous variant requires the relevant backend handlers to be available already.

cleanEvaluate and cleanEvaluateSync reference

`cleanEvaluate()` evaluates one or more result evaluators while cleaning up intermediate `GPUDataEvaluator` dependencies that are no longer needed. `GPUVectorEvaluator` roots are also supported.

`cleanEvaluateSync()` is the synchronous counterpart for call sites that must stay synchronous.

This is most useful when you build a lazy operation graph inline and only want to keep the final output evaluators alive.

### Usage[​](#usage-1 "Direct link to Usage")

```
import {GPUDataEvaluator, add, cleanEvaluate} from '@luma.gl/graph/gpgpu';



const positions = GPUDataEvaluator.fromArray(

  new Float32Array([

    0, 0, 0,

    1, 0, 0

  ]),

  {size: 3}

);



const offset = GPUDataEvaluator.fromConstant([1, 2, 3]);

const translated = add(positions, offset);



await cleanEvaluate(device, {translated});



const values = await translated.readValue();

translated.destroy();
```

#### Sync usage[​](#sync-usage "Direct link to Sync usage")

```
import {GPUDataEvaluator, add, cleanEvaluateSync} from '@luma.gl/graph/gpgpu';



const positions = GPUDataEvaluator.fromArray(

  new Float32Array([

    0, 0, 0,

    1, 0, 0

  ]),

  {size: 3}

);



const offset = GPUDataEvaluator.fromConstant([1, 2, 3]);

const translated = add(positions, offset);



cleanEvaluateSync(device, {translated});



translated.destroy();
```

### Signature[​](#signature "Direct link to Signature")

#### `cleanEvaluate(device, result): Promise<ResultT>`[​](#cleanevaluatedevice-result-promiseresultt "Direct link to cleanevaluatedevice-result-promiseresultt")

```
function cleanEvaluate<

  ResultT extends GPUDataEvaluator | GPUVectorEvaluator | Array<GPUDataEvaluator | GPUVectorEvaluator> | Record<string, unknown>

>(device: Device, result: ResultT): Promise<ResultT>;
```

#### `cleanEvaluateSync(device, result): ResultT`[​](#cleanevaluatesyncdevice-result-resultt "Direct link to cleanevaluatesyncdevice-result-resultt")

```
function cleanEvaluateSync<

  ResultT extends GPUDataEvaluator | GPUVectorEvaluator | Array<GPUDataEvaluator | GPUVectorEvaluator> | Record<string, unknown>

>(device: Device, result: ResultT): ResultT;
```

### Parameters[​](#parameters "Direct link to Parameters")

| Parameter | Type                                                                                                                 | Description                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `device`  | `Device`                                                                                                             | The device used to evaluate the returned tables.                             |
| `result`  | `GPUDataEvaluator \| GPUVectorEvaluator \| Array<GPUDataEvaluator \| GPUVectorEvaluator> \| Record<string, unknown>` | The final evaluator or evaluators that should remain alive after evaluation. |

### Behavior[​](#behavior-1 "Direct link to Behavior")

`cleanEvaluate()` and `cleanEvaluateSync()`:

* finds all `GPUDataEvaluator` and `GPUVectorEvaluator` instances directly referenced by `result`
* evaluates those root evaluators
* walks their dependency graph through `source`
* destroys dependency evaluators whose GPU buffers are not also used by the root evaluators
* returns the original `result` object

This lets you keep a compact final result shape while avoiding manual cleanup of intermediate dependency evaluators.

### Remarks[​](#remarks-2 "Direct link to Remarks")

* `cleanEvaluate()` only looks at evaluators directly contained in the provided result value. If you pass a record, non-evaluator properties are ignored.
* `cleanEvaluateSync()` evaluates the same root shapes, but throws immediately if backend lookup or dependency materialization would require async work.
* Returned root evaluators are not destroyed automatically. Call `destroy()` on them when you are done.

## Backends[​](#backends "Direct link to Backends")

Asynchronous evaluation loads the backend for your device on demand. Most applications only import `@luma.gl/graph/gpgpu`.

| Import                        | When to use it                                                            |
| ----------------------------- | ------------------------------------------------------------------------- |
| `@luma.gl/graph/gpgpu/cpu`    | Access individual CPU handlers. The CPU backend is registered by default. |
| `@luma.gl/graph/gpgpu/webgl`  | Register WebGL 2 handlers ahead of synchronous evaluation.                |
| `@luma.gl/graph/gpgpu/webgpu` | Register WebGPU handlers ahead of synchronous evaluation.                 |

Backend registration and synchronous evaluation

The `backendRegistry` dispatches lazy operations to the backend module for the evaluation device. The CPU backend is available by default. When a requested handler has not been registered for a `webgl` or `webgpu` device, asynchronous lookup loads the matching built-in backend with a dynamic import. Registered handlers take precedence over these defaults, so registering a subset does not disable other built-in operations. A handler registered as `undefined` does not hide the built-in one. Concurrent lookups share a single built-in import for each device type. Once it succeeds, synchronous evaluation can use those handlers too. A later lookup can retry a failed import.

```
const outputVector = await output.evaluate(device);
```

Backend modules are also available from dedicated endpoints. Use these imports when you want to eagerly load a backend or register a custom subset of operation handlers:

```
import {backendRegistry} from '@luma.gl/graph/gpgpu';

import * as webglBackend from '@luma.gl/graph/gpgpu/webgl';

import * as webgpuBackend from '@luma.gl/graph/gpgpu/webgpu';



backendRegistry.add('webgl', webglBackend);

backendRegistry.add('webgpu', webgpuBackend);
```

If you plan to use synchronous evaluation on a `webgl` or `webgpu` device, eager registration is recommended so backend lookup is already resolved:

```
import {backendRegistry, cleanEvaluateSync, interleave} from '@luma.gl/graph/gpgpu';

import * as webgpuBackend from '@luma.gl/graph/gpgpu/webgpu';



backendRegistry.add('webgpu', webgpuBackend);



const packed = interleave(inputA, inputB);

cleanEvaluateSync(device, packed);
```

The same endpoints export individual backend operation handlers. Applications can combine those handlers with their own custom operation handlers, or register only the handlers they need. Synchronous evaluation requires the requested handler to be registered or already loaded; asynchronous evaluation can load missing built-in handlers:

```
import {backendRegistry} from '@luma.gl/graph/gpgpu';

import {interleave, swizzle} from '@luma.gl/graph/gpgpu/webgl';

import {customOpWebGL} from './custom-operation';



backendRegistry.add('webgl', {

  // Built-in operation handlers selected from the WebGL backend.

  interleave,

  swizzle,



  // Custom operation handler. The key must match the custom operation name.

  customOp: customOpWebGL

});
```

See [`Custom Operations`](https://luma.gl/next/docs/packages/graph/gpgpu.md#custom-operations) for a full operation and backend handler example.

The CPU backend can be imported from `@luma.gl/graph/gpgpu/cpu` when explicitly registering CPU handlers for another device type.

## Custom operations[​](#custom-operations "Direct link to Custom operations")

Define an `Operation` and register a handler for each device you support. The [GPUGraph operation API](https://luma.gl/next/docs/packages/graph/api/gpu-operation.md) has a separate compilation interface.

Implement and register an evaluator operation

Add lazy `GPUDataEvaluator` operations that are dispatched through `backendRegistry`, just like the built-in operations.

A custom operation has two parts:

* an `Operation` subclass that describes the lazy output table
* one or more `OperationHandler` functions registered for the device types that will evaluate the operation

This example implements a [Natural Earth projection](https://en.wikipedia.org/wiki/Natural_Earth_projection) operation named `projectNaturalEarth`. The input must be `vec2<f32>` rows storing longitude and latitude in degrees. The output is `vec2<f32>` rows storing projected `x` and `y` coordinates.

### Define the Operation[​](#define-the-operation "Direct link to Define the Operation")

The operation `name` is the backend lookup key. It must match the handler key registered with `backendRegistry.add()`.

```
import {getGPUDataEvaluator, GPUDataEvaluator, Operation, type GPUDataEvaluatorInput} from '@luma.gl/graph/gpgpu';



type ProjectNaturalEarthInputs = {

  coordinates: GPUDataEvaluator;

};



class ProjectNaturalEarthOperation extends Operation<ProjectNaturalEarthInputs> {

  name = 'projectNaturalEarth';



  output: GPUDataEvaluator;



  constructor(coordinates: GPUDataEvaluator) {

    super({coordinates});



    this.output = new GPUDataEvaluator({

      isConstant: coordinates.isConstant,

      type: 'float32',

      size: 2,

      length: coordinates.length,

      source: this

    });

  }



  toString(): string {

    return `projectNaturalEarth(${this.inputs.coordinates})`;

  }

}



export function projectNaturalEarth(coordinates: GPUDataEvaluatorInput): GPUDataEvaluator {

  const coordinatesTable = getGPUDataEvaluator(coordinates);

  if (coordinatesTable.type !== 'float32' || coordinatesTable.size !== 2) {

    throw new Error('projectNaturalEarth() requires vec2<f32> longitude/latitude input');

  }



  return new ProjectNaturalEarthOperation(coordinatesTable).output;

}
```

### Implement Operation Handlers[​](#implement-operation-handlers "Direct link to Implement Operation Handlers")

#### CPU Backend[​](#cpu-backend "Direct link to CPU Backend")

An `OperationHandler` receives the selected device, operation inputs, logical output table, and target GPU buffer. It must write the operation result into `target` and return `{success: true}`. Returning `value` is optional, but it caches the CPU copy on the output table.

Handlers may be synchronous or async. Synchronous handlers are compatible with `executeSync()` / `evaluateSync()` as long as backend registration and all required dependencies are already resolved.

```
import {type OperationHandler} from '@luma.gl/graph/gpgpu';



const RADIANS_PER_DEGREE = Math.PI / 180;



// https://en.wikipedia.org/wiki/Natural_Earth_projection

function naturalEarth(lon: number, lat: number): [number, number] {

  const lambda = lon * RADIANS_PER_DEGREE;

  const phi = lat * RADIANS_PER_DEGREE;

  const phi2 = phi * phi;

  const phi4 = phi2 * phi2;

  return [

    lambda *

      (0.8707 -

        0.131979 * phi2 +

        phi4 * (-0.013791 + phi4 * (0.003971 * phi2 - 0.001529 * phi4))),

    phi *

      (1.007226 +

        phi2 * (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4)))

  ];

}



export const projectNaturalEarthCPU: OperationHandler<ProjectNaturalEarthInputs> = async ({

  inputs,

  output,

  target

}) => {

  const {coordinates} = inputs;

  const source = await coordinates.readValue();

  const value = new Float32Array(output.length * output.size);



  for (let rowIndex = 0; rowIndex < output.length; rowIndex++) {

    const [x, y] = naturalEarth(source[rowIndex * 2], source[rowIndex * 2 + 1]);

    value[rowIndex * 2] = x;

    value[rowIndex * 2 + 1] = y;

  }



  target.write(value);

  return {success: true, value};

};
```

#### WebGL Backend[​](#webgl-backend "Direct link to WebGL Backend")

The WebGL handler uses transform feedback through `BufferTransform`.

```
import {BufferTransform} from '@luma.gl/engine/api';

import {type OperationHandler} from '@luma.gl/graph/gpgpu';



const naturalEarth1WebGL = /* glsl */ `\

#version 300 es



in vec2 coordinates;

out vec2 projected;



const float RADIANS_PER_DEGREE = 0.017453292519943295;



vec2 naturalEarth(float lon, float lat) {

  float lambda = lon * RADIANS_PER_DEGREE;

  float phi = lat * RADIANS_PER_DEGREE;

  float phi2 = phi * phi;

  float phi4 = phi2 * phi2;

  return vec2(

    lambda * (

      0.8707 -

      0.131979 * phi2 +

      phi4 * (-0.013791 + phi4 * (0.003971 * phi2 - 0.001529 * phi4))

    ),

    phi * (

      1.007226 +

      phi2 * (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4))

    )

  );

}



void main() {

  projected = naturalEarth(coordinates.x, coordinates.y);

}

`;



export const projectNaturalEarthWebGL: OperationHandler<ProjectNaturalEarthInputs> = async ({

  inputs,

  output,

  target

}) => {

  const {coordinates} = inputs;



  const transform = new BufferTransform(target.device, {

    vs: naturalEarth1WebGL,

    bufferLayout: [

      {

        name: 'coordinates',

        stepMode: 'vertex',

        byteStride: coordinates.stride,

        attributes: [

          {

            attribute: 'coordinates',

            format: 'float32x2',

            byteOffset: coordinates.offset

          }

        ]

      }

    ],

    vertexCount: output.length,

    outputs: ['projected']

  });



  transform.run({

    inputBuffers: {coordinates: coordinates.buffer},

    outputBuffers: {projected: target}

  });

  transform.destroy();

  return {success: true};

};
```

#### WebGPU Backend[​](#webgpu-backend "Direct link to WebGPU Backend")

The WebGPU handler runs the same projection in a compute shader.

```
import {Computation} from '@luma.gl/engine/api';

import {type OperationHandler} from '@luma.gl/graph/gpgpu';



const WORKGROUP_SIZE = 64;



export const projectNaturalEarthWebGPU: OperationHandler<ProjectNaturalEarthInputs> = async ({

  inputs,

  output,

  target

}) => {

  const {coordinates} = inputs;

  const sourceStride = coordinates.stride / Float32Array.BYTES_PER_ELEMENT;

  const sourceOffset = coordinates.offset / Float32Array.BYTES_PER_ELEMENT;



  const source = /* wgsl */ `

@group(0) @binding(0) var<storage, read> coordinates: array<f32>;

@group(0) @binding(1) var<storage, read_write> projected: array<f32>;



const RADIANS_PER_DEGREE: f32 = 0.017453292519943295;



fn naturalEarth(lon: f32, lat: f32) -> vec2<f32> {

  let lambda = lon * RADIANS_PER_DEGREE;

  let phi = lat * RADIANS_PER_DEGREE;

  let phi2 = phi * phi;

  let phi4 = phi2 * phi2;

  return vec2<f32>(

    lambda * (

      0.8707 -

      0.131979 * phi2 +

      phi4 * (-0.013791 + phi4 * (0.003971 * phi2 - 0.001529 * phi4))

    ),

    phi * (

      1.007226 +

      phi2 * (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4))

    )

  );

}



@compute @workgroup_size(${WORKGROUP_SIZE}) fn main(

  @builtin(global_invocation_id) globalId: vec3<u32>

) {

  let rowIndex = globalId.x;

  if (rowIndex >= ${output.length}u) {

    return;

  }



  let inputIndex = ${sourceOffset}u + rowIndex * ${sourceStride}u;

  let xy = naturalEarth(coordinates[inputIndex], coordinates[inputIndex + 1u]);

  projected[rowIndex * 2u] = xy.x;

  projected[rowIndex * 2u + 1u] = xy.y;

}

`;



  const computation = new Computation(target.device, {

    source,

    shaderLayout: {

      bindings: [

        {name: 'coordinates', type: 'storage', group: 0, location: 0},

        {name: 'projected', type: 'storage', group: 0, location: 1}

      ]

    }

  });



  computation.setBindings({

    coordinates: coordinates.buffer,

    projected: target

  });



  const computePass = target.device.beginComputePass({});

  computation.dispatch(computePass, Math.ceil(output.length / WORKGROUP_SIZE));

  computePass.end();

  target.device.submit();

  computation.destroy();

  return {success: true};

};
```

### Register the Backends[​](#register-the-backends "Direct link to Register the Backends")

Register the handler for each device type that should evaluate the operation. `backendRegistry.add()` merges the provided handlers into the backend module for that device type. Spreading the built-in backend module is still a useful way to show the full effective handler set explicitly.

```
import {backendRegistry, type BackendModule} from '@luma.gl/graph/gpgpu';

import * as cpuBackend from '@luma.gl/graph/gpgpu/cpu';

import * as webglBackend from '@luma.gl/graph/gpgpu/webgl';

import * as webgpuBackend from '@luma.gl/graph/gpgpu/webgpu';



backendRegistry.add('cpu', {

  ...cpuBackend,

  projectNaturalEarth: projectNaturalEarthCPU

} satisfies BackendModule);



backendRegistry.add('webgl', {

  ...webglBackend,

  projectNaturalEarth: projectNaturalEarthWebGL

} satisfies BackendModule);



backendRegistry.add('webgpu', {

  ...webgpuBackend,

  projectNaturalEarth: projectNaturalEarthWebGPU

} satisfies BackendModule);
```

### Use the Operation[​](#use-the-operation "Direct link to Use the Operation")

Custom operations return `GPUDataEvaluator` instances, so they can be evaluated or chained with other GPGPU operations.

```
const coordinates = GPUDataEvaluator.fromArray(

  new Float32Array([

    -122.4194, 37.7749,

    -74.006, 40.7128

  ]),

  {size: 2}

);



const projected = projectNaturalEarth(coordinates);

await projected.evaluate(device);



const result = await projected.readValue();
```

### Notes[​](#notes "Direct link to Notes")

* `Operation.name` and the backend module key must be identical.
* Dependencies are evaluated before the handler is called.
* WebGPU compute handlers bind input evaluators as storage buffers. Buffers materialized by `GPUDataEvaluator.evaluate()` are storage-bindable; externally supplied `GPUData` buffers must also be created with storage usage.
* Use `GPUVectorEvaluator.fromGPUVector(vector).mapGPUData(...)` when the same custom leaf operation should run independently across preserved vector chunks.
* Register a handler for every device type that may evaluate the operation.
* Registering additional handlers for `cpu`, `webgl`, or `webgpu` augments the previously registered module for that device type. Incoming handler keys win on conflicts.

## When to use GPU Graph[​](#when-to-use-gpu-graph "Direct link to When to use GPU Graph")

Stay with evaluator functions for calculations on arrays and columns. Choose [GPUGraph](https://luma.gl/next/docs/packages/graph/api/getting-started.md) when you want to compile a reusable program with named bindings, combine CPU callbacks and GPU passes, or inspect execution and resource use. Applications that already have evaluator recipes can also use [SimpleGraph adapters](https://luma.gl/next/docs/packages/graph/api/simple-graph.md).
