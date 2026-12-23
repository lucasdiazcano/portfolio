# Spatial optical specimen / SAE 01

The portfolio used a 548-triangle primitive camera. The new **original** procedural Blender specimen presents a metric housing, machined lens rings, 112 individual focus ridges, grip detail, raised engraving, optical coating, and physically based material finishes. The seven mechanical assemblies remain separate, with 29 material-batched primitives. The UI exposes actual values from the local validation record.

## Reproduce

```sh
blender -b --factory-startup --disable-autoexec -t 3 -P scripts/observable/spatial/build_camera.py -- public/observable/spatial.glb
python scripts/observable/spatial/validate.py public/observable/spatial.glb public/observable/spatial/validation.json
cp public/observable/spatial/validation.json src/features/observable/generated/spatialValidation.json
blender -b --factory-startup --disable-autoexec -t 3 -P scripts/observable/spatial/posters.py -- public/observable/spatial.glb /tmp/spatial-posters
```

The independent validator requires NumPy, parses GLB buffer and index ranges and transforms each vertex to world coordinates before computing actual metric dimensions and degenerate triangles. It rejects out-of-range indices, nonfinite positions, external URIs or zero-area triangles. It does not replace Khronos validation, which was not installed/run. The optical material is an illustrative PBR coated convex surface, not a ray-traced real camera lens or a photographic reconstruction. It contains no private or external input.

The exploded inspection translates entire logical assemblies along their assembly axes. The master is unchanged. The topology mode uses true mesh indices. Bounds derive from geometry, not a preselected size. The gallery and detail case share the existing renderer and scene handoff, so no extra WebGL context is created. Static posters are a separate render of the same exact GLB and same assembly ordering, rather than arbitrary illustrations.
