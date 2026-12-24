# Spatial mesh budget comparison

Public source only: immutable original `public/observable/spatial.glb`, SHA-256 6320a555dc3da0b755335d19af9b3d3bf9095f3e52a58afca27d22b2bdef98b1. No private Spatial Asset Engine source or user files. This is a separate inspection bench under the existing live specimen. The master is still used unchanged by the shared 3D runtime; the comparison uses paired native renders rather than loading extra WebGL contexts or geometry into the website.

Source for surface simplification: Garland and Heckbert, SIGGRAPH 1997, [Surface Simplification Using Quadric Error Metrics](https://publications.ri.cmu.edu/surface-simplification-using-quadric-error-metrics). Blender's [Decimate modifier](https://docs.blender.org/manual/en/latest/modeling/modifiers/generate/decimate.html) is used as a practical collapse simplifier; no claim that its exact method is QEM.

Reproduce:
```sh
blender -b --factory-startup --disable-autoexec -t 3 -P scripts/observable/spatial/mesh_budget.py -- public/observable/spatial.glb /tmp/mesh-budget
python scripts/observable/spatial/validate.py /tmp/mesh-budget/balanced.glb /tmp/balanced-validation.json
python scripts/observable/spatial/validate.py /tmp/mesh-budget/compact.glb /tmp/compact-validation.json
```
Each derivative is generated independently from original, welding exact coincident corners within 1 nm inside each mesh, collapse modifier ratio .5 or .15 (minimum 24 triangles per mesh), smoothing by angle, export and re-import. No claim that normals or topology are preserved. Count and sizes of derivative GLBs and query distances are recorded in the public metrics JSON. 46,800 samples per tier, separately sampled both directions, stratified by source surface area plus minimum 128 per mesh; nearest BVH surface within matching mesh. p95 is a sample statistic, **not** Hausdorff bound; self-query numerical floor p95 0.0000262 mm and one outlier ~0.103 mm. Balanced p95 .02033 mm, compact .64098 mm, sampled maxima 1.69/5.73 mm respectively. Local observed artifacts remain: small corner defects in balanced, missing ridges and visible angular defects in compact. Do not claim equivalence or install these LODs as a default.

The before/after 560x470 views were rendered using Blender 4.3.2, Cycles CPU 40 samples, AgX, exact same two orthographic cameras/light rig, no denoiser. Topology mode is a real wire shader; floor edge is not a specimen edge. Browser interface only loads small static WebP witness images with a keyboard-accessible swipe control; no new GPU canvas, API calls, automatic animation or source asset mutation. Derivative GLBs kept local, not on public site. Internal validation passed for both, no external URI, degenerate triangle or invalid index; Khronos Validator not run. No hardware FPS claim. Public case is bilingual and works in reduced motion.
