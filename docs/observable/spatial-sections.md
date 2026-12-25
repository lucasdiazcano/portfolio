# Spatial Asset Engine — metric section scanner (portfolio exhibit)

The public 1,568,144-byte GLB is unchanged. SHA-256
6320a555dc3da0b755335d19af9b3d3bf9095f3e52a58afca27d22b2bdef98b1.
The source is the existing original parametric camera, 41,464 triangles,
seven named assemblies. No private engine data.

The generator decodes the embedded indexed triangles, applies each glTF
node's T*R*S or column-major matrix recursively, converts meters to mm,
and rejects a source hash mismatch. Each section uses 25 interior positions
from 2–98% of each axis extent. A deterministic 0.00001 mm offset avoids
vertex-coincident planes, and the actual plane coordinate is stored.
A crossing edge with distances d0,d1 gives p=p0+(p1-p0)d0/(d0-d1).
No smoothing or inventing interior structures. Endpoints are rounded to
0.01 mm for display and identical quantized edges are merged; path chaining
preserves each unique edge. Section lines are surface intersections, not
a cross-section of physical solid density or a tomographic measurement.

Sources: Khronos glTF 2.0 Specification (world transform and meter units),
https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html;
CGAL Polygon Mesh Processing (plane intersection semantics),
https://doc.cgal.org/latest/PMP_Boolean_operations/. No CGAL dependency.

Reproduce with NumPy, Blender 4.3.2 and Pillow:
```sh
blender -b --factory-startup --disable-autoexec -t 3 -P scripts/observable/spatial/section_views.py -- public/observable/spatial.glb /tmp/section
python scripts/observable/spatial/generate_sections.py public/observable/spatial.glb public/observable/spatial/validation.json /tmp/section/locators.json public/observable/spatial-sections
```
Encode the actual orthographic PNGs as WebP at quality 90, method 6.
Locator line maps the physical coordinate through the actual Blender
orthographic camera projection; the side view reverses the GLTF Z axis.
Lens materials remain illustrative; no photographic reference claim.

75 projected cuts, 48,286 triangle crossings and 47,480 distinct quantized
segments. Maximum plane residual 1.4211e-14 mm. Three central cuts independently
compared scalar per-triangle edge crossings versus vectorized NumPy;
971, 854, 136 segments, coordinates exactly equal. Single, non-warmup
observations were ~0.274 s scalar versus 0.00375 s vectorized per central
cut (~73× isolated); not end-user runtime/FPS or repeated benchmark.

Two new fixed Cycles locators (720×480, 60 samples) from same public model.
The default central section renders in HTML/SVG with no JS or WebGL. Axis
data fetched only on explicit activation and axis selection, cached per
session (181–226 KiB uncompressed per axis; no new texture or GPU context).
The displayed count is unique line segments after endpoint quantization,
not triangle count. The latter is shown separately. Original PBR exhibit,
all existing labs, hero, home, City, Pip-Boy unchanged.
