# GPU Graph Studio

From the repository root, run `yarn install` and `yarn vite examples/v10/gpu-graph-studio`. Open the local URL printed by Vite. The example uses the graph source in this checkout.

## Persistent particle simulation

Open [Particle orbits](./orbits.html) on the same Vite server. Change Speed, pause, and resume.
The graph updates one scalar per frame and records the simulation and draw into a single
submission. The frame counter increases while the command graph compilation count stays at one.
See [the source](./src/orbits.ts) for resource ownership and cleanup.

## Try a graph

Use a WebGPU browser on localhost or HTTPS. Studio runs the selected graph on your device. The default grid contains 16,384 rows, one for each point. Height and color both encode the selected value. Each edited expression must return one float32 per row. Integer masks and multi-component results cannot be displayed.

1. Start with **Interference**. Change `14` to `6` in `wave` and press **Run**. The rings spread apart. Select **wave** and open **WGSL** to see the compute shader behind that expression.
2. Enable **Keep intermediates** and run again. Select **wave**, **field** and **result** below the preview. Keeping these outputs alive can change memory reuse. Without this option, the preview stays on the final result.
3. Choose **Run ×10** with the same grid and inspect **Timing**. The counters describe the last invocation. **Step** advances phase by 0.2 and runs once. Changing a formula, grid, chunk count or output selection rebuilds the program and resets the timing history. **Reset** restores the current preset and its initial state.
4. Enable **CPU result** and run. Check **Plan** for the terminal readback. The renderer uploads that result separately for display. Switch to **CPU quantization** to see a callback split the graph into two GPU stages.
5. Open **Values** and choose **Read 16 values** for a materialized result. This requests a separate sample from the first chunk or four RGBA pixels from an image. A CPU result is sampled from existing host memory.

## Compare separate and fused execution

Reset **Interference**, then open **Memory**. The timeline shows one row per resource.
Blue bars mark imports. Green bars show transient storage. The numbers on the right
are inclusive command numbers starting at one. Hover over a row for the first and last
command names. Matching slot labels identify storage shared over time.

Enable **Fuse expressions** and run again. The two private intermediate bars disappear.
In **Commands**, follow the decisions from `wave` through `field` to the final shader.
Selecting any fused operation opens the same shader in **WGSL**. Enable **Keep
intermediates** and run to see why those boundaries now remain. Compare **Run ×10**
with the same output settings when evaluating the effect on timing.

## Reading the inspector

- **Plan** shows the scheduled stages and observed transfers. **Commands** maps lowered commands back to operation paths. Multiple chunks may generate several commands for one expression.
- **Memory** compares logical and physical transient storage for each GPU stage. These are planner estimates. They exclude the canvas, preview models and driver allocations.
- **Timing** separates host preparation and encoding from optional device timestamps. Wall time can end before GPU completion. Enabling timestamps can introduce synchronization overhead. Compare runs with the same settings.
- **WGSL** displays shader source recorded by expression and fullscreen lowerings. A CPU callback or copy has no shader to show.

**Particle simulation** and **Iterative relaxation** reuse the previous field across runs. The solver applies six updates per invocation. These stateful presets and **Image processing** require GPU results. Change gain to adjust the image. **Instanced columns** uses the same vector data path with a different vertex shader.
