# Resource ownership

## Why destroy GPU objects?[​](#why-destroy-gpu-objects "Direct link to Why destroy GPU objects?")

GPU memory is limited and shared by applications on your device. JavaScript can garbage collect objects once they are no longer referenced, but the timing is unpredictable. luma.gl resources provide a `destroy()` method so your application can release GPU resources as soon as it finishes using them.

Managing every object individually gets tedious. A model can reference geometry, the geometry can reference several buffers, and a texture can reference a sampler. When these resources belong to the model, one call to `model.destroy()` cleans up the whole group.

## Resource sharing and ownership[​](#resource-sharing-and-ownership "Direct link to Resource sharing and ownership")

Two models may use the same geometry buffers or material textures. Either model can finish using a shared texture while the other still needs it. To know when to destroy the texture, give it an owner whose lifetime covers both models. Both models then borrow it.

luma.gl uses ownership, borrowing, and adoption to make inline creation convenient and give applications explicit control over shared resources.

* **Ownership** is responsibility for destruction. A resource has at most one owner, which destroys it during teardown.
* **Borrowing** is using a resource while its lifetime remains with its owner or caller.
* **Adoption** is taking ownership of a sub-resource whose `owner` is `undefined`. Setting its `owner` to `null` prevents automatic adoption and leaves lifetime management with the caller. *Currently, only APIs that document adoption do this automatically.*

The `Resource` ownership model avoids reference counting. If a borrower is garbage collected before it explicitly releases a counted reference, the count can stay above zero even after the last borrower is gone. With one owner, cleanup happens when the owner calls `destroy()`.

[Buffers and memory](https://luma.gl/next/docs/api-guide/gpu/gpu-memory.md)[Ownership](https://luma.gl/next/docs/api-guide/gpu/resource-ownership.md)[Layouts and bindings](https://luma.gl/next/docs/api-guide/gpu/gpu-memory-layouts.md)[Data processing](https://luma.gl/next/docs/api-guide/gpu/gpu-data-processing.md)

## Usage[​](#usage "Direct link to Usage")

### Create a model and its private resources inline[​](#create-a-model-and-its-private-resources-inline "Direct link to Create a model and its private resources inline")

Supply a fresh texture in the model's bindings and a fresh sampler in the texture's creation props. The texture adopts the sampler, and the model adopts the texture. One `using` declaration manages the entire chain.

```
import {Model} from '@luma.gl/engine/api';



// modelProps supplies shaders that use a binding named texture.

using model = new Model(device, {

  ...modelProps,

  bindings: {

    texture: device.createTexture({

      width: 256,

      height: 256,

      sampler: device.createSampler({minFilter: 'linear', magFilter: 'linear'})

    })

  }

});

// At scope exit, destroying model also destroys the texture and sampler.
```

Later calls to `model.setBindings()` borrow their inputs. Replacing a binding leaves the original inline texture owned by the model.

### Create private geometry inline[​](#create-private-geometry-inline "Direct link to Create private geometry inline")

Give a model a freshly created GPU geometry and the geometry a freshly created vertex buffer. Both resources start with an undefined owner. The geometry adopts the buffer, and the model adopts the geometry. A single `using` declaration cleans up all three.

```
import {Buffer} from '@luma.gl/core/api';

import {GPUGeometry, Model} from '@luma.gl/engine/api';



// modelProps supplies shaders with a float32x2 attribute named position.

using model = new Model(device, {

  ...modelProps,

  geometry: new GPUGeometry({

    topology: 'triangle-list',

    vertexCount: 3,

    bufferLayout: [{name: 'position', format: 'float32x2'}],

    attributes: {

      position: device.createBuffer({

        usage: Buffer.VERTEX,

        data: new Float32Array([-1, -1, 1, -1, 0, 1])

      })

    }

  })

});
```

### Share a texture and sampler between models[​](#share-a-texture-and-sampler-between-models "Direct link to Share a texture and sampler between models")

Set `owner: null` when a resource's lifetime belongs to the calling scope. Both models can bind this texture, and either model can be destroyed first. The outer `using` declarations release the texture and sampler after their last use.

```
using sampler = device.createSampler({owner: null, minFilter: 'linear'});

using texture = device.createTexture({owner: null, width: 256, height: 256, sampler});

{

  using drawModel = new Model(device, {...drawProps, bindings: {texture}});

  using pickingModel = new Model(device, {...pickingProps, bindings: {texture}});

  // Draw with both models.

}

// texture and sampler can still be used here.
```

## Create a resource[​](#create-a-resource "Direct link to Create a resource")

1. **Choose the contract.** Decide format, byte size, dimensions, usage, and backend compatibility before allocation.
2. **Create.** Use the matching `Device` factory or pass-begin method.
3. **Initialize.** Upload data immediately or encode an ordered copy.
4. **Bind and use.** Connect the resource to compatible layouts, pipelines, and passes.
5. **Update or reuse.** Change contents without reallocating when the resource contract remains valid.
6. **Replace deliberately.** Recreate when size, format, usage, or another structural property changes.
7. **Destroy owned resources.** Stop work that may reference them, then release them once.

Create device resources through their device. Use the [Device reference](https://luma.gl/next/docs/packages/core/api/device.md) for the creation methods and the [Buffer reference](https://luma.gl/next/docs/packages/core/api/resources/buffer.md) for allocation options.

## Resource and DeviceResource[​](#resource-and-deviceresource "Direct link to Resource and DeviceResource")

[`Resource`](https://luma.gl/next/docs/packages/core/api/resources/resource.md) is a device-independent base class for deterministic cleanup. It provides ownership, transfer, and destruction without requiring a GPU device or allocating GPU resource statistics.

[`DeviceResource`](https://luma.gl/next/docs/packages/core/api/resources/device-resource.md) extends `Resource` with a device, native handle, properties, identifiers, and GPU statistics. Buffers, textures, framebuffers, and the other device-created resources extend this class. Ownership of these objects follows the same rules as ownership of a device-free resource.

Higher-level objects such as `Scenegraph`, `Model`, `Material`, and GPU geometry also use `Resource` lifetimes. Applications can group device resources under their own scope:

```
import {Resource, Buffer} from '@luma.gl/core/api';



class ResourceScope extends Resource {}



const scope = new ResourceScope();

const positions = device.createBuffer({

  byteLength: 1024,

  usage: Buffer.VERTEX

}).transferOwnershipTo(scope);

const texture = device.createTexture({width: 256, height: 256})

  .transferOwnershipTo(scope);



// Use positions and texture while scope is alive.

scope.destroy(); // Destroys positions, texture, and their owned descendants.
```

## Owned and borrowed references[​](#owned-and-borrowed-references "Direct link to Owned and borrowed references")

A resource has at most one owner. `resource.owner` is that owner, or `null` when the caller is responsible for destruction. `owner.ownedResources` returns a read-only snapshot of direct children. It is not a list of every resource the owner uses.

Ownership depends on the binding. A framebuffer borrows a texture passed through `colorAttachments`. A framebuffer created with attachment format strings owns the textures it creates. A texture owns its default view, while a separate view returned by `createView()` is caller-managed. Views reference their texture; owning a view does not imply ownership of its texture.

Ordinary texture factories adopt supplied samplers with an undefined owner. Passing an existing sampler to `setSampler()` later borrows it. External textures also borrow supplied sampler instances. Both own private samplers they create from properties by default. Replacing an owned sampler destroys it.

```
const texture = device.createTexture({width: 256, height: 256});

const framebuffer = device.createFramebuffer({colorAttachments: [texture]});



framebuffer.destroy(); // texture remains alive

texture.destroy();
```

Borrowing is an ordinary JavaScript reference, not reference counting. Borrowers must stop using a resource before its owner destroys it. Keeping a reference does not keep the underlying resource alive. A shared cache can own a resource while many consumers borrow it.

## Automatic adoption[​](#automatic-adoption "Direct link to Automatic adoption")

A resource's `owner` describes both cleanup responsibility and eligibility for adoption.

| Owner        | Lifetime policy                                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `undefined`  | Available for adoption by an API that documents automatic adoption. The caller is responsible until an API adopts it. |
| `null`       | The caller manages the lifetime and opts out of automatic adoption.                                                   |
| A `Resource` | That resource owns cleanup. Other consumers borrow it.                                                                |

Call `parent.adopt(child)` to apply this policy. `Model` adopts supplied GPU geometry, and `GPUGeometry` adopts supplied vertex and index buffers, when their owner is `undefined`. The model releases adopted geometry when replaced or destroyed. For caller-managed geometry, construct it with `{owner: null}` or call `geometry.transferOwnershipTo(null)` before binding it. To share geometry, give it a common owner before constructing the borrowing models.

```
import {Resource} from '@luma.gl/core/api';

import {makeGPUVectorGeometry, Model} from '@luma.gl/engine/api';

import {Scenegraph} from '@luma.gl/engine/scenegraph';



class ModelScope extends Resource {}



const scenegraph = new Scenegraph();

// Register the model scope first so scene teardown releases models before geometry.

const models = new ModelScope({owner: scenegraph});

const geometry = makeGPUVectorGeometry(device, cpuGeometry, {owner: scenegraph});

const first = new Model(device, {...shaderProps, geometry}).transferOwnershipTo(models);

const second = new Model(device, {...shaderProps, geometry}).transferOwnershipTo(models);



first.destroy();

second.draw(renderPass); // The scenegraph still owns the geometry.

scenegraph.destroy(); // Destroys the remaining model, then the geometry.
```

Texture, sampler, and framebuffer factories accept an initial `owner`. Pass a resource scope to group their lifetimes, or `null` to keep cleanup with the caller. Texture and framebuffer clones start adoptable unless given an owner. A `DynamicTexture` joins its owner at construction, even while its data is loading. Destroying its owner during loading rejects `ready` and skips the GPU allocation.

## Transferring ownership[​](#transferring-ownership "Direct link to Transferring ownership")

```
texture.transferOwnershipTo(firstScope);

texture.transferOwnershipTo(secondScope); // Removes it from firstScope atomically.

texture.transferOwnershipTo(null); // Caller manages it and opts out of adoption.

texture.transferOwnershipTo(undefined); // Make it adoptable again.
```

Transferring to the current owner is a no-op for live resources. Self-ownership and ownership cycles are rejected. Transfers involving a destroyed resource, a destroying resource, or an owner tearing down its children are rejected before changing ownership. Directly destroying a child automatically removes it from its owner.

Transfer changes cleanup responsibility only. It does not copy data, move a resource to another GPU device, rebind consumers, or extend native GPU submission lifetimes.

## Destruction and extension hooks[​](#destruction-and-extension-hooks "Direct link to Destruction and extension hooks")

Call `destroy()` explicitly; garbage collection is not the ownership mechanism. Repeated and reentrant calls are harmless. Destruction proceeds as follows:

1. Mark the resource as destroying and remove it from its owner.
2. Run `onBeforeDestroy()` to stop callbacks or other activity.
3. Recursively destroy owned children.
4. Run `onDestroy()` to release the resource's own state.
5. Mark the resource as destroyed.

Do not rely on sibling destruction order. Model cleanup dependencies through ownership or explicit preparation. All children and the parent's cleanup are attempted even if a hook throws. The resource is finalized and an `AggregateError` reports the failures; another `destroy()` call does not retry failed cleanup.

### Cleanup cannot veto destruction[​](#cleanup-cannot-veto-destruction "Direct link to Cleanup cannot veto destruction")

`onBeforeDestroy()` is a cleanup hook, not an admission check. Throwing from it does **not** leave the resource alive: owned children and local state are still cleaned up, then an `AggregateError` is thrown. Do not put an active-execution assertion in this hook.

For example, the independent graph-state API proposed in [PR #3639](https://github.com/visgl/luma.gl/pull/3639) retains state while prepared executions are active and rejects destruction until those executions release it. Moving that assertion into `onBeforeDestroy()` would destroy storage that those executions still need.

Such APIs should keep their existing guarded lifecycle for now. Adoption requires a separate destruction-admission or deferred-release design, including what happens when destruction cascades from an owner. This ownership foundation does not supply either policy.

Extend `Resource` by overriding the protected hooks, not `destroy()`:

```
class SubscriptionScope extends Resource {

  constructor(private unsubscribe: () => void) {

    super();

  }



  protected override onBeforeDestroy(): void {

    this.unsubscribe();

  }

}
```

Device backend subclasses override `destroyHandle()` for native cleanup instead of `onDestroy()`. `DeviceResource` runs that hook after owned children are destroyed and balances memory and resource statistics even if native cleanup throws. TypeScript cannot prevent overriding `destroy()`, so subclasses must honor this extension contract.

## Native handles and asynchronous GPU work[​](#native-handles-and-asynchronous-gpu-work "Direct link to Native handles and asynchronous GPU work")

Ownership of a luma.gl wrapper is separate from ownership of its native handle. An owner may destroy a wrapper around an externally supplied handle without destroying that handle. Wrapper-owned children and wrapper statistics are still cleaned up. Handle borrowing does not grant permission to mutate an opaque externally owned handle.

Ownership also does not synchronize GPU execution. Existing encoding, submission, readback, and completion rules still apply. Transfer responsibility to the appropriate lifetime owner, and only destroy resources when their API's GPU lifetime requirements permit it.

## Migrating attachment APIs[​](#migrating-attachment-apis "Direct link to Migrating attachment APIs")

`attachResource(child)` now transfers exclusive ownership to the receiver; it cannot register a child under multiple owners. Prefer `child.transferOwnershipTo(owner)`.

`detachResource(child)` releases a child only if the receiver owns it. Prefer checking `child.owner` and calling `child.transferOwnershipTo(null)`. `destroyAttachedResource(child)` similarly destroys only a child owned by the receiver. These attachment methods remain as deprecated compatibility helpers.

The bulk `destroyAttachedResources()` method has been removed. To release a group of resources while keeping the parent alive, put the group under its own child `ResourceScope` and destroy that scope. For a single resource, call its `destroy()` method directly.

See the [Resource reference](https://luma.gl/next/docs/packages/core/api/resources/resource.md), [DeviceResource reference](https://luma.gl/next/docs/packages/core/api/resources/device-resource.md), and [Upgrading](https://luma.gl/next/docs/upgrade-guide.md).
