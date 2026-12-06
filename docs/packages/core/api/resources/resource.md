import {CoreDocsTabs} from '@site/src/components/docs/core-docs-tabs';

# Resource

<CoreDocsTabs group="resources" active="resource" />

`Resource` is the abstract device-independent base for explicit ownership and deterministic
cleanup. It has no device, handle, or GPU statistics. Extend it directly
for application resource scopes, or extend [DeviceResource](/docs/packages/core/api/resources/device-resource)
for device-backed resources.

## Members

- `owner: Resource | null | undefined` — Exclusive owner, `null` for caller-managed lifetime, or
  `undefined` when available for adoption. Destruction clears the owner to `null`.
- `ownedResources: readonly Resource[]` — A detached snapshot of direct owned children.
- `destroyed: boolean` — Read-only; true once destruction finishes, including after cleanup errors.

## Methods

### `constructor(props?: ResourceProps)`

- `owner?` specifies an owning `Resource`. The owner automatically destroys its owned resources
  when it is destroyed.
  - Omitting `owner` creates the resource without an owner and allows adoption.
  - Set `owner` to `null` to prevent [automatic adoption](/docs/api-guide/gpu/resource-ownership#automatic-adoption).

### `adopt(child)`

Returns the same child with its type preserved. When its owner is `undefined`, the receiver
takes ownership. An existing owner or an explicit `null` leaves cleanup with the current owner
or caller. A second adoption of the same child is harmless. The child must be live.

### `takeOwnershipOf(child)`

Transfers the child to the receiver, including from another owner, and returns the child.

### `releaseOwnershipOf(child)`

Releases a direct child to the caller and returns it with its owner set to `null`.

### `transferOwnershipTo(owner: Resource | null | undefined): this`

Transfers exclusive ownership without destroying the resource. Removes it from the old owner
and registers it with the new owner. Use `null` to return lifetime responsibility to the caller
and opt out of adoption. Use `undefined` to make the resource available for adoption again.
Rejects self-ownership, cycles, and changes involving destruction. Validation precedes mutation.
Transferring to the same live owner is a no-op.

### `destroy(): void`

Detaches from the owner, runs preparation, destroys owned descendants, and releases local state.
Repeated and reentrant calls do nothing. Cleanup continues after failures and throws an
`AggregateError` after finalization. Failed cleanup is not retried.

## Protected extension hooks

### `onBeforeDestroy(): void`

Stop activity before children are destroyed.

### `onDestroy(): void`

Release local state after children are destroyed.

Override hooks instead of `destroy()`. DeviceResource backend subclasses use `destroyHandle()`.
Neither hook can veto destruction: an error is collected while remaining cleanup continues.
APIs that reject destruction while work is active must retain their guarded lifecycle until an
admission or deferred-release policy is designed; see the
[ownership guide](/docs/api-guide/gpu/resource-ownership#cleanup-cannot-veto-destruction).

## Deprecated compatibility methods

### `delete(): this`

Calls `destroy()`.

### `attachResource(child)`

Transfers the child to this owner.

### `detachResource(child)`

Releases the child only if this resource owns it.

### `destroyAttachedResource(child)`

Destroys the child only if this resource owns it.

See [Resource ownership](/docs/api-guide/gpu/resource-ownership) for examples, borrowing,
cleanup failures, native handle ownership, and GPU lifetime boundaries.
