---
name: image-to-object
description: Turn a logo, icon, silhouette, or photographic reference into a genuine orbitable GLB. Use to decide between exact contour extrusion, manual single-image modeling, and multiview reconstruction, and to verify geometry and fallback artwork.
---

# Image to object

Select the method based on what the reference actually contains.

- **Vector logo, symbol, or flat diagram:** preserve the newest verified source artwork, including counters and color boundaries. Extrude the actual paths with a small bevel. A thick rectangle with the logo used as a texture is not a substitute. Trace only a high-resolution transparent silhouette if an official vector is unavailable, then compare it to the reference. Do not use a font approximation for a wordmark.
- **One photograph of a physical object:** inspect the silhouette, visible joins and known dimensions. Build clean geometry and materials against the front reference. Treat hidden surfaces as inferred, not reconstructed; prefer extra views before claiming likeness or accuracy. Do not upload personal photos to a third party without authorization.
- **Several views of a physical object:** prefer consistent exposure and focal length, overlapping angles and a scale reference. Solve cameras, reconstruct, compare on held-out views, then clean the mesh, bake and simplify. Capture glossy, transparent or moving subjects with a different approach when feature matching fails. No multiview importer or model is bundled here.

For the deterministic route, see [the local Blender workflow](../../../scripts/observable/marks/README.md). Receive graphics as data: sanitize vectors offline, avoid external references, handlers and foreign render scripts. For a brand installation, retain source URLs and revision evidence; do not imply endorsement or use restricted press downloads without confirming scope.

Before publishing, inspect the front against the source and check the profile at 70–90 degrees for real thickness. Look for reversed characters, lost counters, overlapping color regions, clipped edges and degenerate faces. Check the GLB size and external dependencies, and render its still fallback from the same asset. Exercise actual mouse, touch and keyboard interaction; make sure vertical phone scrolling, project links, no-WebGL and static preference still work.
