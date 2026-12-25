# Procedural research catamaran

This example builds 56 named parts from boxes, cylinders, surfaces of revolution, a sphere and a torus. It uses the proposed geometry asset factory with the existing scenegraph placement API. It needs no model download.

Build the engine with this patch before you start the example. From this example directory run `yarn start`. Select WebGL 2 or WebGPU in the header. Switching reloads the example with the same controls and camera. WebGPU requires a supported browser and a secure context such as localhost. Drag the canvas to rotate the fleet and scroll to change the zoom.

## Compare the strategies

1. Start with one orange vessel at medium detail. Individual parts assigns each part a distinct geometry object. This baseline uses 56 draws.
2. Select **Instance by shape**. The same 56 parts share five meshes and use 12 draws, one for each pair of mesh and material. Pick 128 vessels. The triangle count increases with each placement. The mesh data stays constant.
3. Select **Merge by material**. The orange parts and life rings share one finish. Change the paint to teal. The rings retain their orange finish and require a separate group.
4. Change hull detail and use the exploded view to inspect the hulls, deck, wheelhouse and radar. These inputs rebuild the asset. Camera changes and fleet size reuse it.

Mesh data includes positions, normals and indices. Each placement also uses 64 bytes per local slot per graph. Each graph reserves space for 128 placements. The display does not estimate total GPU memory or frame rate.

## Move one part of a shared assembly

Select **Instance by shape**, two vessels and **Separate placement**. Move **First scanner**.
Only the scanner on the first vessel turns. Each scanner uses the same mesh.
The example multiplies the vessel matrix by the local pivot translation and the scanner rotation.
Changing the angle updates placement matrices. It does not rebuild the assets.

With the scanner fixed, 56 parts use 12 draw calls. A separate scanner requires one more call for the fleet.
The number of triangles stays the same. Try the exploded view and both backends.
A separate scanner can also rotate when the hull uses **Merge by material**.
