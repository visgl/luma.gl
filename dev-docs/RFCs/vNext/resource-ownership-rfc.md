# Adopt supplied resources by owner state

## Goal

Let callers pass a GPU resource directly and determine its lifetime before it is bound.
Rendering and allocation APIs can use the same resource with independent lifetimes.

## Adoption

An adopting parent calls `parent.adopt(child)` and receives the same child. An undefined
owner makes the child eligible for adoption. A null owner leaves cleanup with the caller.
A resource already owned by another scope stays there. The first adopting parent of a
fresh resource therefore owns it until an explicit transfer or destruction.

`Model` applies this rule to GPU geometry. `GPUGeometry` applies it to vertex and index
buffers. Table geometry continues borrowing its table's attribute buffers. Direct model constructor texture bindings and ordinary texture samplers also use adoption. Framebuffers borrow supplied attachments.

## Sharing and transfer

Assign a shared allocation to the scope that outlives its consumers. To keep a buffer
caller-managed, call `buffer.transferOwnershipTo(null)` before constructing geometry.
Use `nextOwner.takeOwnershipOf(child)` for deliberate reparenting and
`currentOwner.releaseOwnershipOf(child)` to return cleanup to the caller.

## Construction and failure

A texture, sampler, or framebuffer can specify its owner at creation. A clone can specify
its own owner. A dynamic texture publishes ownership after asynchronous initialization.
If geometry construction fails after adopting buffers, it restores their adoptable state;
externally owned and caller-managed buffers keep their lifetimes.
