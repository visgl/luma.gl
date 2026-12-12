---
title: GPU Graph module
description: Build GPU computations with named inputs and outputs, compose operations, and reuse the compiled graph.
---

# GPU Graph module

`@luma.gl/graph` lets you describe a GPU computation as a graph of operations. One operation can produce a value that another consumes directly on the GPU. For example, you can filter rows, aggregate the selected values, and pass the result to a rendering step without reading the intermediate data back to JavaScript.

Start with [Getting started with graphs](/docs/packages/graph/api/getting-started) to declare an input vector, add two operations, and run the graph. You can compile the graph once and supply new inputs on each run.

## Choose an entry point

| Entry point | What it provides |
| --- | --- |
| [`/api`](/docs/packages/graph/api) | Buffer-backed vectors and tables, graph operations, compilation, and execution. |
| [`/api/simple-graph`](/docs/packages/graph/api/simple-graph) | Portable expression graphs. |
| [`/gpgpu`](/docs/packages/graph/gpgpu) | [Lazy data and vector evaluators](/docs/packages/graph/gpgpu). |
| [`/arrow`](/docs/packages/graph/arrow) | Adapters for moving Apache Arrow data into and out of GPU storage. |

[GPU Graph Modules](/docs/packages/graph/compute-libraries) provide operations for tasks such as reductions, SQL queries, raster processing, and physics simulation. The [GPU Graph Cookbook](/docs/packages/graph/api/gpu-graph-cookbook) shows how to combine operations in an application.
