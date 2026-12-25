# Spatial focus rack
This exhibit reuses the existing public metric camera GLB, with no geometry
or material changes. A second virtual camera renders the specimen through
a fixed 72 mm lens, horizontal 36 mm sensor and f/2.8 aperture. The three
focus markers are ray hits on visible lens-ring, grip and dial geometry;
distance is measured along the camera optical axis. Lighting, framing,
camera, film transform and all material settings remain fixed. A no-DOF
control disables the aperture ray origin offset; it is not a different lens.

For the actual fixed-FOV Cycles 4.3.2 perspective ray model:
  f_px = width_px * f_mm / sensor_mm
  D_mm = f_mm / f_number
  d_px = f_px D_mm |1/z_mm - 1/s_mm|
where z is axial depth and s is the focus plane. This is an equivalent
geometric diameter, not a real macro camera's calibration: no diffraction,
focal breathing, measured PSF, or camera exposure change. The independent
emissive-dot witness at three depths, near/far and held-out planes, uses
512 native samples, linear EXR moments, no denoising, and the nine-blade aperture
moment correction. Max absolute diameter error 0.095 px at the 640 px
calibration resolution. These dots are not part of the exhibited asset.

The browser switches between actually rendered discrete optical states.
It requests the chosen WebP only, waits for decode and ignores obsolete
results from a rapid selection. A static initial image works without JS.
No crossfade or new WebGL context. Separate native range and buttons are
keyboard-accessible; current label belongs to the displayed frame.

Original PNG images were rendered at fixed settings, then reduced to 960×660
with Lanczos and WebP quality 97. Public manifest binds image SHA256 and
geometry SHA256, records raw render parameters and coded-image comparison.
Neither the camera GLB nor any hero, City, Pip-Boy or independent engine is
modified. The prior material and lens exhibits remain intact.

Sources:
- MIT Vision Book, image formation and thin lenses: https://visionbook.mit.edu/lenses.html
- Blender tagged 4.3.2 Cycles: https://raw.githubusercontent.com/blender/blender/v4.3.2/intern/cycles/kernel/camera/camera.h
- Blender tagged 4.3.2 camera sync: https://raw.githubusercontent.com/blender/blender/v4.3.2/intern/cycles/blender/camera.cpp
- Edmund Optics DOF and depth of focus: https://www.edmundoptics.com/knowledge-center/application-notes/imaging/depth-of-field-and-depth-of-focus/

To reproduce the native render and independent aperture calibration with
Blender 4.3.2, run from the checkout (outputs remain outside the repository):

```sh
FOCUS_RACK_OUTPUT=/tmp/focus-rack-render blender -b --factory-startup --disable-autoexec -P scripts/render-focus-rack.py
FOCUS_RACK_OUTPUT=/tmp/focus-rack-render blender -b --factory-startup --disable-autoexec -P scripts/focus-rack-coc-calibration.py
```
