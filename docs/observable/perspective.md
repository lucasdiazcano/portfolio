# Perspective and focal distance

The public Spatial Asset Engine exhibit
`/projects/spatial-asset-engine#perspective-lab` uses the exact existing
public `spatial.glb`, SHA256
6320a555dc3da0b755335d19af9b3d3bf9095f3e52a58afca27d22b2bdef98b1,
29 imported meshes. The camera asset, three 12 mm calibration disks,
floor, light rig, exposure, materials and camera orientation are fixed.
Only virtual pinhole focal length and axial camera distance change.
No depth of field, camera blur, crops or simulated distortion. Three
independently rendered Cycles CPU 960×640 images, 96-sample cap, AgX,
fixed seed 1729, not a processed-image blend or a physical camera
measurement. The three published WebP images use Pillow RGB quality90
method6 without supplied metadata. Exact image hashes, native projection
values and separate face-mask measurements are in
`public/observable/perspective/metrics.json` (byte-identical to the
application-generated JSON).

For sensor width S=36 mm and intended width W=260 mm at a fixed subject
reference plane, camera distance is D=f W/S. At f=24,50,85 mm this gives
173.333,361.111,613.889 mm. Horizontal field of view is
2 atan(S/(2f)): 73.74°,39.60°,23.91°. The physical disk diameter
a=12 mm and signed depth z relative to the plane (positive toward the
camera) give projected diameter

    w = (f/S) X a/(D−z),
    w/w_plane = D/(D−z),

where X=960 px. The near disk sits +18 mm toward the camera;
the far disk is 90 mm behind; the reference disk sits in the plane.
The reference diameter stays 44.3077 px. The exact native projection
records near/reference/far widths in pixels:
24 mm 49.4421 / 44.3077 / 29.1645;
50 mm 46.6321 / 44.3077 / 35.4680;
85 mm 45.6461 / 44.3077 / 38.6425.
The farther camera therefore makes relative sizes more similar even
while the central plane keeps its projected size. The actual 3D model
has depth, so the camera body/lens proportions change. The mesh bounds
table reports projected extrema of all vertices, **not segmentation of
the visible silhouette**.

The separate focal-only mathematical control keeps D at the 24mm
camera state. Changing f multiplies every ideal projected width by
f/24, but their ratios stay the same. It is an analytic numerical
control only: no reprojected, stretched or synthetic blended picture.
The stage compares native image states with identical scale,
computed optional projection annotations, and a fixed-scale axial
schematic. The selected image and readouts change only after actual
successful image decode; failed or stale requests retain the last
valid render. No new WebGL context, animated camera, hero change,
or private engine data. No-JavaScript preserves the default 24/85
pair and numerical reference; controls are hidden.

## Reproduction and acceptance

```sh
SPATIAL_LIGHT_SAMPLES=96 SPATIAL_LIGHT_DENOISE=0 blender -b \
  --factory-startup --disable-autoexec -t 4 --python-exit-code 1 \
  --python scripts/observable/spatial/render_perspective.py -- \
  public/observable/spatial.glb /new/output
SPATIAL_LIGHT_SAMPLES=96 PERSPECTIVE_MASK_ONLY=1 blender -b \
  --factory-startup --disable-autoexec -t 4 --python-exit-code 1 \
  --python scripts/observable/spatial/render_perspective.py -- \
  public/observable/spatial.glb /new/output
python scripts/observable/spatial/verify_perspective.py /new/output
```

The separate native emission-ID pass uses exactly the same geometry
and camera positions; only the visible front faces of the three
calibration disks emit distinct RGB channels. The Python verifier
inverts sRGB display transfer, measures area-equivalent face diameter
and centroid, checks frame containment and compares the known
pinhole projection. Nine actual faces: maximum absolute diameter
difference .696px, centroid component .573px, all below 1 pixel.
The independent agent reference using raw 3D coordinates and pinhole
projection matched the native reported projected marker centers and
widths within 8.96e−5px. These are controlled projection checks; no
claim of perfect pixel coverage for facet geometry or AA.

`node scripts/test-perspective.mjs` verifies independent projection
formula, fixed camera control, marker monotonicity/containment,
GLB SHA256, byte-identical metadata, exact WebP hashes and all nine
face-mask records. Actual local production Chromium browser witness
`node scripts/test-perspective-browser.cjs` checks both locales,
desktop and mobile, image decode, 24/50/85 state selection,
projection annotations, fixed-camera numerical readouts, keyboard,
44px controls, no overflow, lazy 50mm image, failed fetch/retry,
stale request cancellation and no JavaScript.
The 43rd experiment index entry reuses an actual captured 50mm render,
while all existing 42 entries remain unchanged.

Reference: [Cooper, Piazza & Banks, camera focal length and perceived
depth](https://pmc.ncbi.nlm.nih.gov/articles/PMC3440305/);
[Blender 4.3 camera documentation](https://docs.blender.org/manual/en/4.3/render/cameras.html);
[MIT pinhole projection](https://people.csail.mit.edu/fredo/comp-photo-book/02-fundamentals-02-pinhole-image-formation-and-linear-perspective.html).

Native artifact packing is also reproducible without re-rendering:

```sh
python scripts/observable/spatial/pack_perspective.py /new/output /new/output /new/target
```

The packer verifies matching projection records and all face-mask checks,
encodes the three RGB WebPs and writes both identical manifests. Actual
repack of the native render and separate face-mask directories into an
isolated target reproduced all three image bytes and the entire metadata
file byte-for-byte. The 50mm preview is a real 549×367 browser screenshot
of the published render frame without annotations (PNG SHA256
042fe8cba1722e699ce05f2cc32fadbda12ca4d1492d7d609c15f9171a56368e).
Lanczos aspect-preserving resize, dark letterbox to 320×180, WebP
quality82 method6, 4204 bytes. All 43 previews total 193488 bytes,
within the existing average budget.
