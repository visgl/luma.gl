# Resource

[Resource](https://luma.gl/next/docs/packages/core/api/resources/resource.md)[DeviceResource](https://luma.gl/next/docs/packages/core/api/resources/device-resource.md)[Buffer](https://luma.gl/next/docs/packages/core/api/resources/buffer.md)[CommandBuffer](https://luma.gl/next/docs/packages/core/api/resources/command-buffer.md)[QuerySet](https://luma.gl/next/docs/packages/core/api/resources/query-set.md)[Fence](https://luma.gl/next/docs/packages/core/api/resources/fence.md)[PipelineLayout](https://luma.gl/next/docs/packages/core/api/resources/pipeline-layout.md)

`Resource` is the abstract device-independent base for explicit ownership and deterministic cleanup. It has no device, handle, or GPU statistics. Extend it directly for application resource scopes, or extend [DeviceResource](https://luma.gl/next/docs/packages/core/api/resources/device-resource.md) for device-backed resources.

## Members[​](#members "Direct link to Members")

* `owner: Resource | null | undefined` — Exclusive owner, `null` for caller-managed lifetime, or `undefined` when available for adoption. Destruction clears the owner to `null`.
* `ownedResources: readonly Resource[]` — A detached snapshot of direct owned children.
* `destroyed: boolean` — Read-only; true once destruction finishes, including after cleanup errors.

## Methods[​](#methods "Direct link to Methods")

### `constructor(props?: ResourceProps)`[​](#constructorprops-resourceprops "Direct link to constructorprops-resourceprops")

* `owner?` specifies an owning `Resource`. The owner automatically destroys its owned resources when it is destroyed.

  <!-- -->

  * Omitting `owner` creates the resource without an owner and allows adoption.
  * Set `owner` to `null` to prevent [automatic adoption](https://luma.gl/next/docs/api-guide/gpu/resource-ownership.md#automatic-adoption).

### `adopt(child)`[​](#adoptchild "Direct link to adoptchild")

Returns the same child with its type preserved. When its owner is `undefined`, the receiver takes ownership. An existing owner or an explicit `null` leaves cleanup with the current owner or caller. A second adoption of the same child is harmless. The child must be live.

### `takeOwnershipOf(child)`[​](#takeownershipofchild "Direct link to takeownershipofchild")

Transfers the child to the receiver, including from another owner, and returns the child.

### `releaseOwnershipOf(child)`[​](#releaseownershipofchild "Direct link to releaseownershipofchild")

Releases a direct child to the caller and returns it with its owner set to `null`.

### `transferOwnershipTo(owner: Resource | null | undefined): this`[​](#transferownershiptoowner-resource--null--undefined-this "Direct link to transferownershiptoowner-resource--null--undefined-this")

Transfers exclusive ownership without destroying the resource. Removes it from the old owner and registers it with the new owner. Use `null` to return lifetime responsibility to the caller and opt out of adoption. Use `undefined` to make the resource available for adoption again. Rejects self-ownership, cycles, and changes involving destruction. Validation precedes mutation. Transferring to the same live owner is a no-op.

### `destroy(): void`[​](#destroy-void "Direct link to destroy-void")

Detaches from the owner, runs preparation, destroys owned descendants, and releases local state. Repeated and reentrant calls do nothing. Cleanup continues after failures and throws an `AggregateError` after finalization. Failed cleanup is not retried.

## Protected extension hooks[​](#protected-extension-hooks "Direct link to Protected extension hooks")

### `onBeforeDestroy(): void`[​](#onbeforedestroy-void "Direct link to onbeforedestroy-void")

Stop activity before children are destroyed.

### `onDestroy(): void`[​](#ondestroy-void "Direct link to ondestroy-void")

Release local state after children are destroyed.

Override hooks instead of `destroy()`. DeviceResource backend subclasses use `destroyHandle()`. Neither hook can veto destruction: an error is collected while remaining cleanup continues. APIs that reject destruction while work is active must retain their guarded lifecycle until an admission or deferred-release policy is designed; see the [ownership guide](https://luma.gl/next/docs/api-guide/gpu/resource-ownership.md#cleanup-cannot-veto-destruction).

## Deprecated compatibility methods[​](#deprecated-compatibility-methods "Direct link to Deprecated compatibility methods")

### `delete(): this`[​](#delete-this "Direct link to delete-this")

Calls `destroy()`.

### `attachResource(child)`[​](#attachresourcechild "Direct link to attachresourcechild")

Transfers the child to this owner.

### `detachResource(child)`[​](#detachresourcechild "Direct link to detachresourcechild")

Releases the child only if this resource owns it.

### `destroyAttachedResource(child)`[​](#destroyattachedresourcechild "Direct link to destroyattachedresourcechild")

Destroys the child only if this resource owns it.

See [Resource ownership](https://luma.gl/next/docs/api-guide/gpu/resource-ownership.md) for examples, borrowing, cleanup failures, native handle ownership, and GPU lifetime boundaries.
